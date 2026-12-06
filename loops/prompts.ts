import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const SEPARATOR = '=== INPUT ==='

export interface Prompt {
  version: string
  render(values: Record<string, string>): { system: string; user: string }
}

const cache = new Map<string, Prompt>()
const bundled = new Map<string, string>()

// For a bundled build (the Electron app), where the prompt files are not on disk next to the code.
export function setPromptText(name: 'extract' | 'triage', text: string): void {
  bundled.set(name, text)
  cache.delete(name)
}

export function loadPrompt(name: 'extract' | 'triage'): Prompt {
  const cached = cache.get(name)
  if (cached) return cached
  const text =
    bundled.get(name) ??
    fs.readFileSync(path.join(import.meta.dirname, 'prompts', `${name}.md`), 'utf8')
  const [system, user] = text.split(SEPARATOR)
  if (!system || !user) throw new Error(`Prompt ${name}.md is missing the "${SEPARATOR}" line`)
  const fill = (template: string, values: Record<string, string>): string =>
    template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
      const value = values[key]
      if (value === undefined) throw new Error(`Prompt ${name}.md needs a value for {{${key}}}`)
      return value
    })
  const prompt: Prompt = {
    version: `${name}-${crypto.createHash('sha256').update(text).digest('hex').slice(0, 8)}`,
    render: (values) => ({ system: fill(system, values).trim(), user: fill(user, values).trim() })
  }
  cache.set(name, prompt)
  return prompt
}
