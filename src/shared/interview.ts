import type { AnswerMode, CopilotContexts, ProjectDetail, ResponseLength, ResumeProfile } from './types'
import { languageDirective, NO_REASONING_DIRECTIVE } from './language'

// ---------------------------------------------------------------------------
// Question understanding (pure, testable)
// ---------------------------------------------------------------------------

export type QuestionCategory =
  | 'introduction'
  | 'project'
  | 'role'
  | 'technologies'
  | 'why-tech'
  | 'challenges'
  | 'solutions'
  | 'skills'
  | 'internship'
  | 'strengths-weaknesses'
  | 'why-hire'
  | 'why-role'
  | 'technical'
  | 'hr'
  | 'follow-up'
  | 'general'

export interface QuestionAnalysis {
  category: QuestionCategory
  intent: string
  isComplete: boolean
  /** A project name / technology keyword detected in the question, if any. */
  projectHint?: string
}

const QUESTION_WORDS = /\b(what|why|how|when|where|who|which|whose|whom)\b/
const IMPERATIVES = /\b(tell|explain|describe|walk me through|give me|talk about|introduce|elaborate|share)\b/
const FOLLOWUP_MARKERS = /^(and|so|but|then|what about|how about|why|how|can you|could you|ok|okay|also|what else|any other)\b/

/**
 * A question is "complete" enough to answer when it has a few words AND reads as
 * a question or an imperative. Guards against partial/noisy transcripts.
 */
export function isCompleteQuestion(text: string): boolean {
  const t = text.trim().toLowerCase()
  const words = t.split(/\s+/).filter(Boolean)
  if (words.length < 3) return false
  return t.endsWith('?') || QUESTION_WORDS.test(t) || IMPERATIVES.test(t)
}

const RULES: { category: QuestionCategory; intent: string; re: RegExp }[] = [
  { category: 'introduction', intent: 'Self introduction', re: /\b(tell me about yourself|introduce yourself|about yourself|who are you|your background|walk me through your (resume|cv)|your profile)/ },
  { category: 'why-hire', intent: 'Why should we hire you', re: /\b(why should we hire you|why should i hire you|why you|what makes you|why are you the best)/ },
  { category: 'why-role', intent: 'Interest in the role/company', re: /\b(why (are you interested|do you want)|why this (role|company|position|job)|interested in this)/ },
  { category: 'strengths-weaknesses', intent: 'Strengths and weaknesses', re: /\b(strength|weakness|areas? (of|for) improvement)/ },
  { category: 'internship', intent: 'Internship / work experience', re: /\b(internship|intern experience|work experience|previous (job|company|role)|professional experience)/ },
  { category: 'role', intent: 'Role/contribution in a project', re: /\b(your role|role in (the|this|that) project|what did you (do|contribute)|your contribution|responsib)/ },
  { category: 'why-tech', intent: 'Why a technology was chosen', re: /\b(why did you (choose|use|pick|select)|why (this|that) (tech|technology|stack|language|framework|tool))/ },
  { category: 'technologies', intent: 'Technologies used', re: /\b(which (tech|technolog|tool|language|framework|stack)|what (tech|technolog|tools|languages|frameworks|stack)|tech stack|technologies (did|you) use)/ },
  { category: 'solutions', intent: 'How challenges were solved', re: /\b(how did you (solve|fix|overcome|resolve|handle)|solution|approach to solving)/ },
  { category: 'challenges', intent: 'Challenges faced', re: /\b(challenge|difficult|obstacle|problem you faced|hardest part|struggle)/ },
  { category: 'project', intent: 'Explain a project', re: /\b(project|final[- ]year|capstone|your app|your application|your system|you built|you developed|you created)/ },
  { category: 'skills', intent: 'Technical skills', re: /\b(technical skills|your skills|skill set|what are you good at|proficient|expertise|competenc)/ },
  { category: 'technical', intent: 'Technical knowledge question', re: /\b(what is|what are|difference between|how does|explain (the )?(concept|algorithm|data structure)|time complexity|space complexity|how would you implement|sql|api|database|rest|oop)/ }
]

/**
 * Classify a (transcribed) interview question into a category + intent.
 * `prevCategory` lets short questions be treated as follow-ups that reuse the
 * prior context.
 */
export function classifyQuestion(text: string, prevCategory?: QuestionCategory): QuestionAnalysis {
  const raw = text.trim()
  const t = raw.toLowerCase()
  const complete = isCompleteQuestion(raw)
  const words = t.split(/\s+/).filter(Boolean)

  // Follow-up: short, starts with a follow-up marker, and we have prior context.
  if (prevCategory && words.length <= 7 && FOLLOWUP_MARKERS.test(t)) {
    return { category: 'follow-up', intent: `Follow-up to ${prevCategory}`, isComplete: complete }
  }

  for (const rule of RULES) {
    if (rule.re.test(t)) {
      return { category: rule.category, intent: rule.intent, isComplete: complete, projectHint: extractProjectHint(t) }
    }
  }
  return { category: 'general', intent: 'General interview question', isComplete: complete, projectHint: extractProjectHint(t) }
}

function extractProjectHint(t: string): string | undefined {
  // crude: words after "project" or quoted-like tokens
  const m = t.match(/project (?:called |named |on |about )?([a-z0-9 .+#-]{2,40})/)
  return m ? m[1].trim() : undefined
}

/** Normalize a question for duplicate detection. */
export function normalizeQuestion(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
}

// ---------------------------------------------------------------------------
// Answer modes
// ---------------------------------------------------------------------------

export const ANSWER_MODES: Record<
  AnswerMode,
  { label: string; seconds: string; responseLength: ResponseLength; instruction: string }
> = {
  quick: { label: 'Quick', seconds: '15–30s', responseLength: 'short', instruction: 'Answer in about 15–30 seconds of speaking (roughly 40–70 words). Be crisp.' },
  standard: { label: 'Standard', seconds: '30–60s', responseLength: 'balanced', instruction: 'Answer in about 30–60 seconds of speaking (roughly 80–140 words).' },
  detailed: { label: 'Detailed', seconds: '1–2 min', responseLength: 'detailed', instruction: 'Answer in about 1–2 minutes of speaking (roughly 160–280 words), with structure.' },
  technical: { label: 'Technical', seconds: 'as needed', responseLength: 'detailed', instruction: 'Give a technically precise answer. Include concrete technical explanation, and complexity or trade-offs where relevant, but keep it speakable.' },
  project: { label: 'Project', seconds: 'as needed', responseLength: 'detailed', instruction: 'Explain the actual project from the provided project details: what it does, your contribution, the tech, and the outcome.' },
  introduction: { label: 'Introduction', seconds: '45–60s', responseLength: 'balanced', instruction: 'Generate a personalized self-introduction that flows naturally: who I am, key skills, a highlight project, and what I am looking for.' },
  star: { label: 'STAR', seconds: '60–90s', responseLength: 'detailed', instruction: 'Structure the behavioral answer using STAR: Situation, Task, Action, Result — but speak it naturally without labeling the sections out loud.' }
}

/** Pick a sensible default mode for a detected category. */
export function defaultModeForCategory(category: QuestionCategory): AnswerMode {
  switch (category) {
    case 'introduction':
      return 'introduction'
    case 'project':
    case 'role':
      return 'project'
    case 'technical':
    case 'technologies':
    case 'why-tech':
    case 'skills':
      return 'technical'
    case 'challenges':
    case 'solutions':
    case 'internship':
      return 'star'
    default:
      return 'standard'
  }
}

// ---------------------------------------------------------------------------
// Context retrieval + prompt building
// ---------------------------------------------------------------------------

function projectToText(p: ProjectDetail): string {
  const fields: [string, string][] = [
    ['Project', p.name],
    ['Introduction', p.introduction],
    ['Problem', p.problemStatement],
    ['Objectives', p.objectives],
    ['Technologies', p.technologies],
    ['Architecture', p.architecture],
    ['Implementation', p.implementation],
    ['My contribution', p.contribution],
    ['Challenges', p.challenges],
    ['Solutions', p.solutions],
    ['Results', p.results],
    ['Advantages', p.advantages],
    ['Limitations', p.limitations],
    ['Future enhancements', p.futureEnhancements],
    ['GitHub', p.github],
    ['Documentation', p.documentation]
  ]
  return fields
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => `${k}: ${v.trim()}`)
    .join('\n')
}

/** Score a project's relevance to a question (name + technologies match). */
export function scoreProject(p: ProjectDetail, question: string): number {
  const q = normalizeQuestion(question)
  let score = 0
  const name = normalizeQuestion(p.name)
  if (name && q.includes(name)) score += 10
  for (const tech of p.technologies.split(/[,;/]/).map((s) => normalizeQuestion(s)).filter(Boolean)) {
    if (tech.length > 1 && q.includes(tech)) score += 3
  }
  return score
}

export interface ContextInput {
  resume: ResumeProfile | null
  projects: ProjectDetail[]
  jobDescription: string
  contexts: CopilotContexts
}

/**
 * Assemble only the relevant context for a question, to keep token usage low.
 * Returns the context block and a list of missing-info notes.
 */
export function assembleContext(
  analysis: QuestionAnalysis,
  question: string,
  input: ContextInput
): { context: string; missing: string[] } {
  const parts: string[] = []
  const missing: string[] = []
  const { resume, projects, jobDescription, contexts } = input

  if (contexts.resume) {
    if (!resume) {
      missing.push('No resume is selected.')
    } else {
      const resumeBits: string[] = []
      if (resume.fullName) resumeBits.push(`Name: ${resume.fullName}`)
      if (resume.headline) resumeBits.push(`Headline: ${resume.headline}`)
      if (resume.summary) resumeBits.push(`Summary: ${resume.summary}`)
      if (resume.skills) resumeBits.push(`Skills: ${resume.skills}`)
      // Include experience/education only for relevant categories to save tokens.
      if (['introduction', 'internship', 'why-hire', 'why-role', 'general', 'hr'].includes(analysis.category)) {
        if (resume.experience) resumeBits.push(`Experience: ${resume.experience}`)
        if (resume.education) resumeBits.push(`Education: ${resume.education}`)
      }
      if (resumeBits.length === 0 && resume.rawText) resumeBits.push(resume.rawText.slice(0, 1500))
      parts.push('## Resume\n' + resumeBits.join('\n'))
    }
  }

  if (contexts.projects) {
    const relevantCats: QuestionCategory[] = ['project', 'role', 'technologies', 'why-tech', 'challenges', 'solutions', 'introduction', 'follow-up', 'skills', 'general']
    if (relevantCats.includes(analysis.category)) {
      if (projects.length === 0) {
        if (['project', 'role', 'challenges', 'solutions'].includes(analysis.category)) {
          missing.push('No project details have been added yet.')
        }
      } else {
        const ranked = [...projects].sort((a, b) => scoreProject(b, question) - scoreProject(a, question))
        const top = scoreProject(ranked[0], question) > 0 ? ranked.slice(0, 1) : ranked.slice(0, 2)
        parts.push('## Relevant project(s)\n' + top.map(projectToText).join('\n\n'))
      }
    }
  }

  if (contexts.jobDescription && jobDescription.trim()) {
    parts.push('## Target job description\n' + jobDescription.trim().slice(0, 1500))
  }

  return { context: parts.join('\n\n'), missing }
}

export interface AnswerPrompt {
  system: string
  responseLength: ResponseLength
}

/**
 * Build the system prompt for a resume-based interview answer. The user message
 * passed to the model is the question itself (plus recent Q/A history for
 * follow-ups, handled by the caller).
 */
export function buildAnswerPrompt(args: {
  analysis: QuestionAnalysis
  mode: AnswerMode
  language: string
  context: string
  missing: string[]
}): AnswerPrompt {
  const modeCfg = ANSWER_MODES[args.mode]
  const lines: string[] = [
    'You are PrashtechXAI Interview Copilot, helping a candidate answer interview questions in real time.',
    'Write the answer in FIRST PERSON, as the candidate speaking aloud.',
    'Use simple, professional, natural spoken English that is easy to say out loud. Avoid heavy jargon unless the question is explicitly technical.',
    modeCfg.instruction,
    'Base the answer strictly on the provided resume and project context.',
    'CRITICAL: Never invent experience, qualifications, employers, metrics or project contributions that are not in the context.',
    'If the needed information is missing from the context, briefly say that detail is not in the resume yet and answer with what is available, or ask the candidate to add it — do not fabricate.',
    'Do not repeat an answer you already gave earlier in this conversation; if the question is similar, add something new or go deeper.',
    NO_REASONING_DIRECTIVE
  ]
  // Always pin the answer language (including English) and keep it speakable.
  lines.push(`${languageDirective(args.language)} Keep it natural and easy to say aloud.`)
  if (args.missing.length) {
    lines.push(`Known missing information: ${args.missing.join(' ')}`)
  }
  lines.push(
    args.context
      ? `\nCandidate context:\n${args.context}`
      : '\nNo candidate context was provided for this question.'
  )
  return { system: lines.join('\n'), responseLength: modeCfg.responseLength }
}

export const EMPTY_PROJECT: Omit<ProjectDetail, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '',
  introduction: '',
  problemStatement: '',
  objectives: '',
  technologies: '',
  architecture: '',
  implementation: '',
  contribution: '',
  challenges: '',
  solutions: '',
  results: '',
  advantages: '',
  limitations: '',
  futureEnhancements: '',
  github: '',
  documentation: ''
}
