// Pure helpers for turning fragmented speech-recognition segments into complete
// spoken "utterances" (questions). Kept pure so they are unit-testable.

/** Silence (ms) after the last final segment before an utterance is considered done. */
export const UTTERANCE_SILENCE_MS = 1000

/**
 * Should the accumulated utterance be flushed immediately (without waiting for the
 * silence timer)? True when the speaker clearly finished a question.
 */
export function shouldFlushImmediately(text: string): boolean {
  const t = text.trim()
  if (!t) return false
  if (t.endsWith('?')) return true
  // Long enough and ends a sentence.
  const words = t.split(/\s+/).filter(Boolean)
  return words.length >= 12 && /[.!?]$/.test(t)
}

/** Append a new final segment to the running utterance buffer. */
export function appendSegment(buffer: string, segment: string): string {
  const seg = segment.trim()
  if (!seg) return buffer
  return buffer ? `${buffer} ${seg}` : seg
}

/** Normalize a finished utterance before emitting. */
export function finalizeUtterance(buffer: string): string {
  return buffer.replace(/\s+/g, ' ').trim()
}
