import type { LlmProvider, LlmRequest } from './provider.ts'

export interface OpenAiCompatibleOptions {
  baseUrl: string
  apiKey: string
  model: string
}

export function createOpenAiCompatibleProvider(options: OpenAiCompatibleOptions): LlmProvider {
  const url = `${options.baseUrl.replace(/\/+$/, '')}/chat/completions`
  return {
    model: options.model,
    async complete(request: LlmRequest): Promise<string> {
      for (let attempt = 0; ; attempt++) {
        let retryable = true
        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {})
            },
            body: JSON.stringify({
              model: options.model,
              temperature: 0,
              // Some gateways reserve the model's full output budget when this is unset.
              max_tokens: 4000,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: request.system },
                { role: 'user', content: request.user }
              ]
            }),
            signal: AbortSignal.timeout(120_000)
          })
          if (!response.ok) {
            retryable = response.status === 429 || response.status >= 500
            const detail = (await response.text()).slice(0, 300)
            throw new Error(`LLM request failed (${response.status}): ${detail}`)
          }
          const data = (await response.json()) as {
            choices?: { message?: { content?: string | null } }[]
            error?: { message?: string }
          }
          const content = data.choices?.[0]?.message?.content
          if (!content) throw new Error(`LLM returned no content: ${data.error?.message ?? ''}`)
          return content
        } catch (error) {
          if (!retryable || attempt >= 3) throw error
          await new Promise((resolve) => setTimeout(resolve, 1500 * 2 ** attempt))
        }
      }
    }
  }
}
