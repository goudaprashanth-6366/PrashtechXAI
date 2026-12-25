// Defensive removal of leaked model "reasoning" from visible answer text.
//
// Groq's default reasoning_format for GPT-OSS is `raw`, which embeds
// chain-of-thought as <think>...</think> inside the content. Even with
// reasoning_format=parsed/hidden it can occasionally leak. These helpers strip
// such blocks from the final answer, including across streamed chunk boundaries.

const OPEN_TAGS = ['<think>', '<reasoning>', '<analysis>']
const CLOSE_TAGS = ['</think>', '</reasoning>', '</analysis>']

/** Longest suffix of `data` that is a proper prefix of any `tag` (a split tag). */
function partialTagTail(data: string, tags: string[]): string {
  let best = ''
  for (const tag of tags) {
    const max = Math.min(data.length, tag.length - 1)
    for (let n = max; n > 0; n--) {
      const suffix = data.slice(data.length - n)
      if (tag.startsWith(suffix) && suffix.length > best.length) best = suffix
    }
  }
  return best
}

function firstIndexOfAny(data: string, tags: string[]): { idx: number; tag: string } {
  let idx = -1
  let found = ''
  for (const tag of tags) {
    const i = data.indexOf(tag)
    if (i !== -1 && (idx === -1 || i < idx)) {
      idx = i
      found = tag
    }
  }
  return { idx, tag: found }
}

/**
 * Stateful streaming filter. Feed it streamed content chunks; it calls `emit`
 * only with text that is OUTSIDE any reasoning block. Call `finalize()` once the
 * stream ends to flush any trailing buffered (non-reasoning) text.
 */
export function createReasoningFilter(emit: (text: string) => void) {
  let inReasoning = false
  let pending = '' // buffered text that may be the start of a tag

  const push = (chunk: string) => {
    let data = pending + chunk
    pending = ''
    for (;;) {
      if (data.length === 0) return
      if (!inReasoning) {
        const { idx } = firstIndexOfAny(data, OPEN_TAGS)
        if (idx === -1) {
          const tail = partialTagTail(data, OPEN_TAGS)
          const visible = data.slice(0, data.length - tail.length)
          if (visible) emit(visible)
          pending = tail
          return
        }
        const { tag } = firstIndexOfAny(data, OPEN_TAGS)
        if (idx > 0) emit(data.slice(0, idx))
        data = data.slice(idx + tag.length)
        inReasoning = true
      } else {
        const { idx, tag } = firstIndexOfAny(data, CLOSE_TAGS)
        if (idx === -1) {
          // Discard reasoning content; keep only a possible partial close tag.
          pending = partialTagTail(data, CLOSE_TAGS)
          return
        }
        data = data.slice(idx + tag.length)
        inReasoning = false
      }
    }
  }

  const finalize = () => {
    // Any leftover buffered text was outside a reasoning block → it is real.
    if (!inReasoning && pending) emit(pending)
    pending = ''
  }

  return { push, finalize }
}

/** One-shot strip for a complete string (non-streaming callers / tests). */
export function stripReasoning(text: string): string {
  let out = ''
  const filter = createReasoningFilter((t) => (out += t))
  filter.push(text)
  filter.finalize()
  return out
}
