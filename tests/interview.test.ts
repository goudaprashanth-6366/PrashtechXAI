import { describe, it, expect } from 'vitest'
import {
  ANSWER_MODES,
  assembleContext,
  buildAnswerPrompt,
  classifyQuestion,
  defaultModeForCategory,
  isCompleteQuestion,
  normalizeQuestion,
  scoreProject,
  EMPTY_PROJECT
} from '@shared/interview'
import type { ProjectDetail, ResumeProfile } from '@shared/types'

const resume: ResumeProfile = {
  id: 'r1',
  name: 'My Resume',
  fullName: 'Asha Rao',
  headline: 'Data Engineer',
  summary: 'Data engineer with 2 years experience.',
  skills: 'Python, SQL, Spark, Airflow',
  experience: 'Intern at Acme building ETL pipelines.',
  education: 'B.E. in CS',
  links: 'github.com/asha',
  rawText: 'full resume text',
  createdAt: 0,
  updatedAt: 0
}

const project: ProjectDetail = {
  ...EMPTY_PROJECT,
  id: 'p1',
  name: 'Fraud Detection Pipeline',
  technologies: 'Python, Spark, Kafka',
  contribution: 'Built the streaming ingestion and the model serving layer.',
  challenges: 'Late-arriving data',
  solutions: 'Watermarking with Spark structured streaming',
  createdAt: 0,
  updatedAt: 0
}

describe('question completeness', () => {
  it('rejects short/partial transcripts', () => {
    expect(isCompleteQuestion('uh')).toBe(false)
    expect(isCompleteQuestion('the the')).toBe(false)
  })
  it('accepts real questions', () => {
    expect(isCompleteQuestion('Tell me about yourself')).toBe(true)
    expect(isCompleteQuestion('What technologies did you use?')).toBe(true)
    expect(isCompleteQuestion('Why did you choose Spark')).toBe(true)
  })
})

describe('question classification', () => {
  const cases: [string, string][] = [
    ['Tell me about yourself', 'introduction'],
    ['Introduce yourself please', 'introduction'],
    ['Explain your final-year project', 'project'],
    ['What was your role in the project?', 'role'],
    ['Which technologies did you use?', 'technologies'],
    ['Why did you choose this technology?', 'why-tech'],
    ['What challenges did you face?', 'challenges'],
    ['How did you solve those challenges?', 'solutions'],
    ['What are your technical skills?', 'skills'],
    ['Explain your internship experience', 'internship'],
    ['What are your strengths and weaknesses?', 'strengths-weaknesses'],
    ['Why should we hire you?', 'why-hire'],
    ['Why are you interested in this role?', 'why-role'],
    ['What is the difference between a list and a tuple?', 'technical']
  ]
  for (const [q, cat] of cases) {
    it(`classifies "${q}" as ${cat}`, () => {
      expect(classifyQuestion(q).category).toBe(cat)
    })
  }

  it('detects follow-up questions when prior context exists', () => {
    const a = classifyQuestion('And why did that matter?', 'project')
    expect(a.category).toBe('follow-up')
  })
})

describe('answer modes', () => {
  it('maps categories to sensible default modes', () => {
    expect(defaultModeForCategory('introduction')).toBe('introduction')
    expect(defaultModeForCategory('project')).toBe('project')
    expect(defaultModeForCategory('technical')).toBe('technical')
    expect(defaultModeForCategory('challenges')).toBe('star')
  })
  it('each mode has a response length and instruction', () => {
    for (const m of Object.values(ANSWER_MODES)) {
      expect(m.instruction.length).toBeGreaterThan(5)
      expect(['short', 'balanced', 'detailed']).toContain(m.responseLength)
    }
  })
})

describe('project relevance', () => {
  it('scores a project higher when its name/tech appears in the question', () => {
    expect(scoreProject(project, 'Tell me about your Fraud Detection Pipeline')).toBeGreaterThan(0)
    expect(scoreProject(project, 'what did you use spark for')).toBeGreaterThan(0)
    expect(scoreProject(project, 'what is your favorite color')).toBe(0)
  })
})

describe('context assembly', () => {
  const contexts = { resume: true, projects: true, jobDescription: false }

  it('includes resume skills for a skills question', () => {
    const a = classifyQuestion('What are your technical skills?')
    const { context } = assembleContext(a, 'What are your technical skills?', { resume, projects: [project], jobDescription: '', contexts })
    expect(context).toContain('Python')
  })

  it('includes relevant project for a project question', () => {
    const a = classifyQuestion('Explain your fraud detection project')
    const { context } = assembleContext(a, 'Explain your fraud detection project', { resume, projects: [project], jobDescription: '', contexts })
    expect(context).toContain('Fraud Detection Pipeline')
    expect(context).toContain('My contribution')
  })

  it('flags missing resume when none selected', () => {
    const a = classifyQuestion('Tell me about yourself')
    const { missing } = assembleContext(a, 'Tell me about yourself', { resume: null, projects: [], jobDescription: '', contexts })
    expect(missing.join(' ')).toMatch(/no resume/i)
  })

  it('flags missing projects for a project question', () => {
    const a = classifyQuestion('Explain your project')
    const { missing } = assembleContext(a, 'Explain your project', { resume, projects: [], jobDescription: '', contexts })
    expect(missing.join(' ')).toMatch(/no project/i)
  })

  it('omits resume entirely when resume context is off', () => {
    const a = classifyQuestion('What are your skills?')
    const { context } = assembleContext(a, 'What are your skills?', { resume, projects: [project], jobDescription: '', contexts: { resume: false, projects: false, jobDescription: false } })
    expect(context).not.toContain('Python, SQL')
  })
})

describe('prompt building', () => {
  it('enforces no-invention and first-person, and includes context', () => {
    const a = classifyQuestion('Tell me about yourself')
    const { context, missing } = assembleContext(a, 'Tell me about yourself', { resume, projects: [project], jobDescription: '', contexts: { resume: true, projects: true, jobDescription: false } })
    const { system, responseLength } = buildAnswerPrompt({ analysis: a, mode: 'introduction', language: 'English', context, missing })
    expect(system).toMatch(/first person/i)
    expect(system).toMatch(/never invent/i)
    expect(system).toContain('Asha Rao')
    expect(responseLength).toBe(ANSWER_MODES.introduction.responseLength)
  })

  it('adds a language instruction for non-English', () => {
    const a = classifyQuestion('Tell me about yourself')
    const { system } = buildAnswerPrompt({ analysis: a, mode: 'standard', language: 'Kannada', context: '', missing: [] })
    expect(system).toMatch(/Kannada/)
  })
})

describe('normalization / de-dup', () => {
  it('normalizes punctuation and case for duplicate detection', () => {
    expect(normalizeQuestion('Why, Spark?!')).toBe(normalizeQuestion('why spark'))
  })
})
