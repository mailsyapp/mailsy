export interface LlmRequest {
  system: string
  user: string
}

export interface LlmProvider {
  readonly model: string
  complete(request: LlmRequest): Promise<string>
}

export function parseJsonObject(text: string): Record<string, unknown> {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error('Model returned no JSON object')
  const parsed: unknown = JSON.parse(text.slice(start, end + 1))
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Model returned JSON that is not an object')
  }
  return parsed as Record<string, unknown>
}
