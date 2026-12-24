import { useState } from 'react'
import { GraduationCap, Play, Headphones } from 'lucide-react'
import { ChatWorkspace } from './Chat'
import { Card, PageHeader, Notice } from '../components/ui'
import { usePageNav } from '../App'

type InterviewType = 'technical' | 'hr' | 'coding'

export function InterviewPage() {
  const nav = usePageNav()
  const [started, setStarted] = useState(false)
  const [type, setType] = useState<InterviewType>('technical')
  const [role, setRole] = useState('Software Engineer')
  const [jd, setJd] = useState('')
  const [resume, setResume] = useState('')
  const [mock, setMock] = useState(false)

  const system = [
    `You are PrashtechXAI Interview Coach running a ${type} interview for a ${role} role.`,
    mock
      ? 'Conduct a realistic MOCK INTERVIEW: ask ONE question at a time, wait for the answer, then give brief feedback and the next question.'
      : 'Act as a practice partner: for each question the user gives, provide a strong suggested answer, then communication feedback and how to improve.',
    'Evaluate answers on correctness, structure (e.g. STAR for behavioral), and clarity. Be encouraging but honest.',
    'Support software engineering, data engineering and other technology roles.',
    'Never help bypass interview monitoring, proctoring, or assessment restrictions — this is practice preparation only.',
    jd ? `Target job description: ${jd.slice(0, 2000)}` : '',
    resume ? `Candidate resume highlights: ${resume.slice(0, 2000)}` : ''
  ]
    .filter(Boolean)
    .join(' ')

  if (started) {
    return (
      <div>
        <PageHeader
          icon={GraduationCap}
          title={`Interview Practice — ${type}`}
          subtitle={`${role}${mock ? ' · Mock interview' : ' · Guided practice'}`}
          actions={
            <button className="px-btn-ghost" onClick={() => setStarted(false)}>
              Reconfigure
            </button>
          }
        />
        <ChatWorkspace kind="interview" title="Interview Session" systemPrompt={system} />
      </div>
    )
  }

  return (
    <div>
      <PageHeader icon={GraduationCap} title="Interview Practice" subtitle="Prepare for technical, HR and coding interviews with suggested answers and feedback." />
      <div className="mb-4">
        <Notice tone="neutral">
          <Headphones size={14} className="mr-1 inline" />
          Want real-time, resume-based answers from your spoken questions? Open the{' '}
          <button className="underline" onClick={() => nav('copilot')}>
            Interview Copilot
          </button>{' '}
          and set up your{' '}
          <button className="underline" onClick={() => nav('resume')}>
            Resume &amp; Projects
          </button>
          .
        </Notice>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <label className="px-label">Interview type</label>
          <div className="mt-2 flex gap-2">
            {(['technical', 'hr', 'coding'] as InterviewType[]).map((t) => (
              <button key={t} className={`px-btn ${type === t ? 'px-btn-primary' : 'px-btn-ghost'}`} onClick={() => setType(t)}>
                {t === 'hr' ? 'HR' : t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          <label className="px-label mt-4 block">Target role</label>
          <input className="px-input mt-2" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Data Engineer" />

          <label className="mt-4 flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={mock} onChange={(e) => setMock(e.target.checked)} />
            Run as a mock interview (one question at a time)
          </label>

          <button className="px-btn-primary mt-5 w-full" onClick={() => setStarted(true)}>
            <Play size={16} /> Start practice
          </button>
        </Card>

        <Card>
          <label className="px-label">Job description (optional)</label>
          <textarea className="px-input mt-2 h-28 resize-none" value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the JD to get tailored questions…" />
          <label className="px-label mt-4 block">Resume highlights (optional)</label>
          <textarea className="px-input mt-2 h-28 resize-none" value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste key resume points for resume-based questions…" />
        </Card>
      </div>
    </div>
  )
}
