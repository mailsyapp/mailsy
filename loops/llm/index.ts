import type { Config } from '../config.ts'
import { createOpenAiCompatibleProvider } from './openaiCompatible.ts'
import type { LlmProvider } from './provider.ts'

export type { LlmProvider, LlmRequest } from './provider.ts'

export function createProvider(config: Config, model = config.llmModel): LlmProvider {
  const local = /\/\/(localhost|127\.0\.0\.1)[:/]/.test(config.llmBaseUrl)
  if (!config.llmApiKey && !local) {
    throw new Error(
      'No LLM API key. Set OPENROUTER_API_KEY (or MAILSY_LLM_API_KEY with MAILSY_LLM_BASE_URL) in the repo .env or your shell.'
    )
  }
  return createOpenAiCompatibleProvider({
    baseUrl: config.llmBaseUrl,
    apiKey: config.llmApiKey,
    model
  })
}
