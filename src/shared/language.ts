// Single, shared response-language policy used by every AI feature and provider.
// Centralizing it guarantees the selected language is applied consistently and
// that English is always explicitly requested (never left to the model to guess).

export const DEFAULT_LANGUAGE = 'English'
export const AUTO_DETECT = 'Auto Detect'

/** Languages offered in the global Response Language setting. */
export const RESPONSE_LANGUAGES = [
  'English',
  'Auto Detect',
  'Kannada',
  'Hindi',
  'Tamil',
  'Telugu',
  'Spanish',
  'French',
  'German',
  'Japanese'
]

function isAuto(language?: string): boolean {
  // Only an explicit Auto-Detect choice enables detection. Empty/undefined falls
  // through to the default language (English), never to auto-detect.
  const l = (language ?? '').trim().toLowerCase()
  return l === AUTO_DETECT.toLowerCase() || l === 'auto' || l === 'auto-detect' || l === 'autodetect'
}

/**
 * Build a firm response-language instruction.
 *
 * - Always produced (including for English) so a multilingual model like
 *   GPT-OSS cannot drift into another language.
 * - Explicitly overrides the language of earlier conversation messages/examples.
 * - "Auto Detect" mirrors the language of the user's latest message.
 */
export function languageDirective(language?: string): string {
  if (isAuto(language)) {
    return [
      'RESPONSE LANGUAGE: Detect the language of the user\'s most recent message and write your ENTIRE response in that same language.',
      'If the language is unclear, respond in clear, simple, professional English.',
      'Do not mix languages. Ignore the language of earlier messages when choosing the language of this reply.'
    ].join(' ')
  }
  const lang = (language ?? DEFAULT_LANGUAGE).trim() || DEFAULT_LANGUAGE
  return [
    `RESPONSE LANGUAGE: Write your ENTIRE response in ${lang}, using clear, simple, professional ${lang}.`,
    `This is required regardless of the language used in earlier messages, examples, or context.`,
    `Do not switch to any other language unless the user explicitly asks for a different language in their latest message.`
  ].join(' ')
}

/**
 * Instruction to keep internal model reasoning out of the visible answer.
 * GPT-OSS and other reasoning models can otherwise emit chain-of-thought
 * (often in other languages) into the response body.
 */
export const NO_REASONING_DIRECTIVE =
  'Output only the final answer. Do not include your internal reasoning, analysis, planning, or chain-of-thought, and do not wrap the answer in any thinking tags.'
