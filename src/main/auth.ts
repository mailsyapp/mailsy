import { app, safeStorage, shell } from 'electron'
import { OAuth2Client, CodeChallengeMethod } from 'google-auth-library'
import { google } from 'googleapis'
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import type { OAuthCredentials, OAuthCredentialsStatus } from '../shared/types'
import { startQuotaLog } from './quotaLog'
import { withQuotaRetry } from './mail/resilience'
const CLIENT_ID = import.meta.env.MAIN_VITE_GOOGLE_CLIENT_ID as string
const CLIENT_SECRET = import.meta.env.MAIN_VITE_GOOGLE_CLIENT_SECRET as string
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/contacts.other.readonly'
]
function makeClient(redirectUri?: string): OAuth2Client {
  const credentials = resolveOAuthCredentials()
  if (!credentials) {
    throw new Error('Google OAuth credentials are missing. Add a client ID and secret to sign in.')
  }
  return new OAuth2Client({
    ...credentials,
    redirectUri
  })
}
const credentialsPath = (): string => path.join(app.getPath('userData'), 'oauth-credentials.bin')
function validateOAuthCredentials(input: unknown): OAuthCredentials {
  if (typeof input !== 'object' || input === null) {
    throw new Error('Client ID and client secret must be non-empty strings.')
  }
  const { clientId, clientSecret } = input as Partial<OAuthCredentials>
  if (typeof clientId !== 'string' || !clientId.trim()) {
    throw new Error('Client ID must be a non-empty string.')
  }
  if (typeof clientSecret !== 'string' || !clientSecret.trim()) {
    throw new Error('Client secret must be a non-empty string.')
  }
  return { clientId: clientId.trim(), clientSecret: clientSecret.trim() }
}
function resolveOAuthCredentials(): OAuthCredentials | null {
  if (CLIENT_ID && CLIENT_SECRET) return { clientId: CLIENT_ID, clientSecret: CLIENT_SECRET }
  try {
    return validateOAuthCredentials(
      JSON.parse(safeStorage.decryptString(fs.readFileSync(credentialsPath())))
    )
  } catch {
    return null
  }
}
export function saveOAuthCredentials(input: unknown): void {
  const credentials = validateOAuthCredentials(input)
  fs.writeFileSync(credentialsPath(), safeStorage.encryptString(JSON.stringify(credentials)))
}
export function getOAuthCredentialsStatus(): OAuthCredentialsStatus {
  if (CLIENT_ID && CLIENT_SECRET) return { configured: true, source: 'built-in' }
  const configured = resolveOAuthCredentials() !== null
  return { configured, source: configured ? 'stored' : null }
}
const tokenPath = (): string => path.join(app.getPath('userData'), 'refresh-token.bin')
function saveRefreshToken(token: string): void {
  fs.writeFileSync(tokenPath(), safeStorage.encryptString(token))
}
function loadRefreshToken(): string | null {
  if (!fs.existsSync(tokenPath())) return null
  return safeStorage.decryptString(fs.readFileSync(tokenPath()))
}
export function signIn(): Promise<void> {
  return new Promise((resolve, reject) => {
    const state = crypto.randomBytes(16).toString('hex')
    const server = http.createServer()
    server.listen(0, '127.0.0.1', async () => {
      try {
        const port = (server.address() as AddressInfo).port
        const client = makeClient(`http://127.0.0.1:${port}`)
        const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync()
        server.on('request', async (req, res) => {
          const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
          const code = url.searchParams.get('code')
          if (!code || url.searchParams.get('state') !== state) {
            res.end('Waiting for Google...')
            return
          }
          try {
            const { tokens } = await client.getToken({ code, codeVerifier })
            if (!tokens.refresh_token) throw new Error('Google sent no refresh token')
            saveRefreshToken(tokens.refresh_token)
            startQuotaLog()
            res.end('Signed in! You can close this tab and go back to the app.')
            resolve()
          } catch (err) {
            res.end('Sign-in failed. Check the app for details.')
            reject(err)
          } finally {
            server.close()
            server.closeAllConnections()
          }
        })
        const authUrl = client.generateAuthUrl({
          access_type: 'offline',
          prompt: 'consent',
          scope: SCOPES,
          state,
          code_challenge: codeChallenge,
          code_challenge_method: CodeChallengeMethod.S256
        })
        await shell.openExternal(authUrl)
      } catch (err) {
        server.close()
        reject(err)
      }
    })
  })
}
function authenticatedClient(): OAuth2Client {
  const refreshToken = loadRefreshToken()
  if (!refreshToken) throw new Error('Not signed in yet')
  const client = makeClient()
  client.setCredentials({ refresh_token: refreshToken })
  return client
}
export type GmailClient = ReturnType<typeof google.gmail>
export function getGmailClient(): GmailClient {
  return google.gmail({ version: 'v1', auth: authenticatedClient() })
}
export type PeopleClient = ReturnType<typeof google.people>
export function getPeopleClient(): PeopleClient {
  return google.people({ version: 'v1', auth: authenticatedClient() })
}
export function signOut(): void {
  const refreshToken = loadRefreshToken()
  accountEmailPromise = null
  invalidateStoredGrant()
  if (refreshToken) {
    new OAuth2Client()
      .revokeToken(refreshToken)
      .catch((e) => console.warn('Gmail token revoke failed:', e))
  }
}
type SessionEndedListener = () => void
const sessionEndedListeners: SessionEndedListener[] = []
let mailSession = Symbol()
export function getMailSession(): symbol {
  return mailSession
}
export function onSessionEnded(listener: SessionEndedListener): void {
  sessionEndedListeners.push(listener)
}
export function invalidateStoredGrant(): void {
  if (fs.existsSync(tokenPath())) fs.unlinkSync(tokenPath())
  mailSession = Symbol()
  for (const listener of sessionEndedListeners) listener()
}
export function isSignedIn(): boolean {
  return loadRefreshToken() !== null
}
let accountEmailPromise: Promise<string> | null = null
export function getAccountEmail(): Promise<string> {
  if (!accountEmailPromise) {
    accountEmailPromise = (async () => {
      try {
        const gmail = getGmailClient()
        const profile = await withQuotaRetry(
          () => gmail.users.getProfile({ userId: 'me' }),
          undefined,
          { method: 'users.getProfile', cost: 1, site: 'getAccountEmail' }
        )
        const email = profile.data.emailAddress
        if (!email) throw new Error('Could not determine the signed-in Gmail address')
        return email
      } catch (e) {
        accountEmailPromise = null
        throw e
      }
    })()
  }
  return accountEmailPromise
}
