export interface RecipientSegment {
  start: number
  end: number
  query: string
}

export interface RecipientReplacement {
  value: string
  caret: number
}

export function recipientSegmentAt(value: string, caret: number): RecipientSegment {
  const position = Math.max(0, Math.min(caret, value.length))
  let start = 0
  let end = value.length
  let quoted = false
  let escaped = false
  let angleDepth = 0
  for (let index = 0; index < value.length; index++) {
    const char = value[index]
    if (!quoted && !escaped && angleDepth === 0 && char === ',') {
      if (index < position) start = index + 1
      else {
        end = index
        break
      }
    }
    if (escaped) {
      escaped = false
    } else if (quoted && char === '\\') {
      escaped = true
    } else if (char === '"') {
      quoted = !quoted
    } else if (!quoted && char === '<') {
      angleDepth++
    } else if (!quoted && char === '>') {
      angleDepth = Math.max(0, angleDepth - 1)
    }
  }
  while (start < position && (value[start] === ' ' || value[start] === '\t')) start++
  return { start, end, query: value.slice(start, position).trim() }
}

export function replaceRecipientSegment(
  value: string,
  segment: RecipientSegment,
  replacement: string
): RecipientReplacement {
  const before = value.slice(0, segment.start)
  const after = value.slice(segment.end)
  const suffix = after.trimStart().startsWith(',') ? '' : ', '
  const replaced = `${before}${replacement}${suffix}${after}`
  return { value: replaced, caret: before.length + replacement.length + suffix.length }
}
