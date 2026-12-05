import { OAuth2Client, CodeChallengeMethod } from 'google-auth-library'
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { ensureDataDir } from './config.ts'
import type { Config } from './config.ts'

export const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly']

function makeClient(config: Config, redirectUri?: string): OAuth2Client {
  if (!config.googleClientId || !config.googleClientSecret) {
    throw new Error(
      'Google OAuth credentials are missing. Set MAIN_VITE_GOOGLE_CLIENT_ID and MAIN_VITE_GOOGLE_CLIENT_SECRET in the repo .env (see loops/README.md).'
    )
  }
  return new OAuth2Client({
    clientId: config.googleClientId,
    clientSecret: config.googleClientSecret,
    redirectUri
  })
}

function assertReadonlyScope(granted: string | undefined | null): void {
  const scopes = (granted ?? '').split(/\s+/).filter(Boolean)
  const extra = scopes.filter((scope) => !SCOPES.includes(scope))
  if (scopes.length === 0 || extra.length > 0) {
    throw new Error(
      `Refusing this grant: expected only gmail.readonly but Google returned "${granted ?? ''}".`
    )
  }
}

function openInBrowser(url: string): void {
  const [command, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '""', url.replace(/&/g, '^&')]]
        : ['xdg-open', [url]]
  try {
    spawn(command as string, args as string[], { stdio: 'ignore', detached: true })
      .on('error', () => {})
      .unref()
  } catch {
    return
  }
}

export function signIn(config: Config, log: (line: string) => void): Promise<void> {
  ensureDataDir(config)
  return new Promise((resolve, reject) => {
    const state = crypto.randomBytes(16).toString('hex')
    const server = http.createServer()
    server.listen(0, '127.0.0.1', async () => {
      try {
        const port = (server.address() as AddressInfo).port
        const client = makeClient(config, `http://127.0.0.1:${port}`)
        const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync()
        server.on('request', async (req, res) => {
          const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
          const code = url.searchParams.get('code')
          const denied = url.searchParams.get('error')
          if (denied && url.searchParams.get('state') === state) {
            res.end('Sign-in was cancelled. You can close this tab.')
            server.close()
            server.closeAllConnections()
            reject(new Error(`Google sign-in was not completed (${denied}).`))
            return
          }
          if (!code || url.searchParams.get('state') !== state) {
            res.end('Waiting for Google...')
            return
          }
          try {
            const { tokens } = await client.getToken({ code, codeVerifier })
            assertReadonlyScope(tokens.scope)
            if (!tokens.refresh_token) throw new Error('Google sent no refresh token')
            fs.writeFileSync(
              config.tokenPath,
              JSON.stringify({ refresh_token: tokens.refresh_token, scope: tokens.scope }),
              { mode: 0o600 }
            )
            fs.chmodSync(config.tokenPath, 0o600)
            res.end('Signed in (read-only). You can close this tab and go back to the terminal.')
            resolve()
          } catch (error) {
            res.end('Sign-in failed. Check the terminal for details.')
            reject(error)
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
        log(`Open this URL to grant read-only Gmail access:\n\n${authUrl}\n`)
        openInBrowser(authUrl)
      } catch (error) {
        server.close()
        reject(error)
      }
    })
  })
}

export function isSignedIn(config: Config): boolean {
  return fs.existsSync(config.tokenPath)
}

export function getAuthClient(config: Config): OAuth2Client {
  if (!isSignedIn(config)) throw new Error('Not signed in. Run `mailsy sync` to sign in.')
  const stored = JSON.parse(fs.readFileSync(config.tokenPath, 'utf8')) as {
    refresh_token: string
    scope?: string
  }
  assertReadonlyScope(stored.scope)
  const client = makeClient(config)
  client.setCredentials({ refresh_token: stored.refresh_token })
  return client
}

export function signOut(config: Config): void {
  if (fs.existsSync(config.tokenPath)) fs.unlinkSync(config.tokenPath)
}
