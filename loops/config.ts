import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// import.meta.dirname is absent in the bundled Electron main process.
export const REPO_ROOT = import.meta.dirname
  ? path.resolve(import.meta.dirname, '..')
  : process.cwd()

function parseEnvFile(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {}
  const values: Record<string, string> = {}
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line)
    if (!match) continue
    values[match[1]!] = match[2]!.trim().replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

export interface Config {
  dataDir: string
  dbPath: string
  tokenPath: string
  googleClientId: string
  googleClientSecret: string
  llmBaseUrl: string
  llmApiKey: string
  llmModel: string
  backfillDays: number
}

export const DEFAULT_MODEL = 'deepseek/deepseek-v4.1-flash'

export function loadConfig(env: NodeJS.ProcessEnv = process.env, envFiles: string[] = []): Config {
  const dataDir = env.MAILSY_LOOPS_DIR || path.join(os.homedir(), '.mailsy-loops')
  const file = {
    ...parseEnvFile(path.join(REPO_ROOT, '.env')),
    ...Object.assign({}, ...envFiles.map(parseEnvFile)),
    ...parseEnvFile(path.join(dataDir, '.env'))
  }
  const get = (...names: string[]): string => {
    for (const name of names) {
      const value = env[name] || file[name]
      if (value) return value
    }
    return ''
  }
  return {
    dataDir,
    dbPath: path.join(dataDir, 'loops.db'),
    tokenPath: path.join(dataDir, 'token.json'),
    googleClientId: get('MAILSY_GOOGLE_CLIENT_ID', 'MAIN_VITE_GOOGLE_CLIENT_ID'),
    googleClientSecret: get('MAILSY_GOOGLE_CLIENT_SECRET', 'MAIN_VITE_GOOGLE_CLIENT_SECRET'),
    llmBaseUrl: get('MAILSY_LLM_BASE_URL') || 'https://openrouter.ai/api/v1',
    llmApiKey: get('MAILSY_LLM_API_KEY', 'OPENROUTER_API_KEY'),
    llmModel: get('MAILSY_LLM_MODEL') || DEFAULT_MODEL,
    backfillDays: Number(get('MAILSY_BACKFILL_DAYS')) || 30
  }
}

export function ensureDataDir(config: Config): void {
  fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 })
}

const SETTING_NAMES = {
  newApiKey: 'MAILSY_LLM_API_KEY',
  baseUrl: 'MAILSY_LLM_BASE_URL',
  model: 'MAILSY_LLM_MODEL'
} as const

// Writes model settings to <dataDir>/.env (0600), where both the CLI and the app read them.
export function saveModelSettings(
  config: Config,
  settings: { newApiKey: string; baseUrl: string; model: string }
): void {
  ensureDataDir(config)
  const file = path.join(config.dataDir, '.env')
  const values = parseEnvFile(file)
  for (const [key, name] of Object.entries(SETTING_NAMES)) {
    const value = settings[key as keyof typeof SETTING_NAMES].trim()
    if (/[\r\n]/.test(value)) throw new Error('Settings cannot contain line breaks.')
    if (value) values[name] = value
    else if (key !== 'newApiKey') delete values[name]
  }
  const text = Object.entries(values)
    .map(([name, value]) => `${name}=${value}\n`)
    .join('')
  fs.writeFileSync(file, text, { mode: 0o600 })
  fs.chmodSync(file, 0o600)
}
