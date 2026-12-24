import { useEffect, useRef, useState } from 'react'
import {
  FileUser,
  Upload,
  Plus,
  Trash2,
  Star,
  Save,
  FolderGit2,
  CheckCircle2
} from 'lucide-react'
import { api } from '../lib/api'
import { Card, EmptyState, Notice, PageHeader, Pill } from '../components/ui'
import { EMPTY_PROJECT } from '@shared/interview'
import type { ProjectDetail, ResumeProfile } from '@shared/types'

const TEXT_EXT = ['txt', 'md', 'markdown', 'json', 'csv', 'log', 'text']

export function ResumePage() {
  const [tab, setTab] = useState<'resume' | 'projects'>('resume')
  return (
    <div>
      <PageHeader
        icon={FileUser}
        title="Resume & Projects"
        subtitle="Build the knowledge the Interview Copilot uses to generate personalized, truthful answers."
        actions={
          <div className="flex gap-1 rounded-xl bg-surface-2 p-1">
            <button className={`px-btn ${tab === 'resume' ? 'px-btn-primary' : 'px-btn-ghost'}`} onClick={() => setTab('resume')}>
              Resume & Profile
            </button>
            <button className={`px-btn ${tab === 'projects' ? 'px-btn-primary' : 'px-btn-ghost'}`} onClick={() => setTab('projects')}>
              Project Details
            </button>
          </div>
        }
      />
      {tab === 'resume' ? <ResumeManager /> : <ProjectManager />}
    </div>
  )
}

const BLANK_RESUME: Omit<ResumeProfile, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '',
  fullName: '',
  headline: '',
  summary: '',
  skills: '',
  experience: '',
  education: '',
  links: '',
  rawText: ''
}

function ResumeManager() {
  const [resumes, setResumes] = useState<ResumeProfile[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [editing, setEditing] = useState<(Partial<ResumeProfile> & { name: string }) | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = async () => {
    setResumes(await api.resume.list())
    const active = await api.resume.getActive()
    setActiveId(active?.id ?? null)
  }
  useEffect(() => {
    load()
  }, [])

  const onUpload = async (files: FileList | null) => {
    if (!files?.[0]) return
    const f = files[0]
    const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
    if (!TEXT_EXT.includes(ext)) {
      setNote(`${ext.toUpperCase()} extraction isn't bundled. Export your resume to .txt/.md or paste the text below.`)
      return
    }
    const text = await f.text()
    setNote(null)
    setEditing({ ...BLANK_RESUME, name: f.name.replace(/\.[^.]+$/, ''), rawText: text, summary: text.slice(0, 600) })
  }

  const save = async () => {
    if (!editing?.name.trim()) return
    const saved = await api.resume.save(editing)
    await api.resume.setActive(saved.id)
    setEditing(null)
    await load()
  }

  const setField = (k: keyof ResumeProfile, v: string) => setEditing((e) => (e ? { ...e, [k]: v } : e))

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <div className="mb-3 flex gap-2">
          <button className="px-btn-primary flex-1" onClick={() => setEditing({ ...BLANK_RESUME, name: 'My Resume' })}>
            <Plus size={16} /> New
          </button>
          <button className="px-btn-ghost" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Upload
          </button>
          <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.json,.csv,.log,.pdf,.docx" className="hidden" onChange={(e) => onUpload(e.target.files)} />
        </div>
        {note && <div className="mb-3"><Notice tone="warn">{note}</Notice></div>}
        {resumes.length === 0 ? (
          <EmptyState icon={FileUser} title="No resume yet" hint="Upload or create one, then select it for the Copilot." />
        ) : (
          <ul className="space-y-2">
            {resumes.map((r) => (
              <li key={r.id} className={`group flex items-center justify-between rounded-xl border p-3 ${activeId === r.id ? 'border-coral bg-coral/10' : 'border-line'}`}>
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(r)}>
                  <p className="truncate font-medium text-ink">{r.name}</p>
                  <p className="truncate text-xs text-ink-muted">{r.headline || r.fullName || 'Tap to edit'}</p>
                </button>
                <div className="ml-2 flex shrink-0 items-center gap-1">
                  <button
                    title={activeId === r.id ? 'Active resume' : 'Set active'}
                    onClick={async () => {
                      await api.resume.setActive(r.id)
                      load()
                    }}
                    className={activeId === r.id ? 'text-coral' : 'text-ink-muted hover:text-coral'}
                  >
                    <Star size={16} fill={activeId === r.id ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    onClick={async () => {
                      await api.resume.remove(r.id)
                      if (editing && 'id' in editing && editing.id === r.id) setEditing(null)
                      load()
                    }}
                    className="text-ink-muted hover:text-red-500"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {activeId && (
          <p className="mt-3 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={13} /> Active resume is loaded into the Copilot.
          </p>
        )}
      </Card>

      <Card className="lg:col-span-2">
        {!editing ? (
          <EmptyState icon={FileUser} title="Select or create a resume" hint="Fields here are what the Copilot uses to answer resume questions." />
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <Text label="Label" value={editing.name} onChange={(v) => setField('name', v)} placeholder="My Resume 2026" />
              <Text label="Full name" value={editing.fullName ?? ''} onChange={(v) => setField('fullName', v)} />
              <Text label="Headline / target role" value={editing.headline ?? ''} onChange={(v) => setField('headline', v)} placeholder="Data Engineer" />
              <Text label="Links (GitHub, LinkedIn)" value={editing.links ?? ''} onChange={(v) => setField('links', v)} />
            </div>
            <Area label="Professional summary" value={editing.summary ?? ''} onChange={(v) => setField('summary', v)} rows={3} />
            <Area label="Skills (comma separated)" value={editing.skills ?? ''} onChange={(v) => setField('skills', v)} rows={2} />
            <Area label="Experience" value={editing.experience ?? ''} onChange={(v) => setField('experience', v)} rows={3} />
            <Area label="Education" value={editing.education ?? ''} onChange={(v) => setField('education', v)} rows={2} />
            <Area label="Raw resume text (extracted)" value={editing.rawText ?? ''} onChange={(v) => setField('rawText', v)} rows={4} />
            <div className="flex gap-2">
              <button className="px-btn-primary" onClick={save}>
                <Save size={16} /> Save & set active
              </button>
              <button className="px-btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

function ProjectManager() {
  const [projects, setProjects] = useState<ProjectDetail[]>([])
  const [editing, setEditing] = useState<(Partial<ProjectDetail> & { name: string }) | null>(null)

  const load = async () => setProjects(await api.projects.list())
  useEffect(() => {
    load()
  }, [])

  const save = async () => {
    if (!editing?.name.trim()) return
    await api.projects.save(editing)
    setEditing(null)
    await load()
  }
  const setField = (k: keyof ProjectDetail, v: string) => setEditing((e) => (e ? { ...e, [k]: v } : e))

  const FIELDS: [keyof ProjectDetail, string, number][] = [
    ['introduction', 'Introduction', 2],
    ['problemStatement', 'Problem statement', 2],
    ['objectives', 'Objectives', 2],
    ['technologies', 'Technologies used', 2],
    ['architecture', 'Architecture', 2],
    ['implementation', 'Implementation', 3],
    ['contribution', 'My personal contribution', 3],
    ['challenges', 'Challenges faced', 2],
    ['solutions', 'Solutions implemented', 2],
    ['results', 'Results', 2],
    ['advantages', 'Advantages', 2],
    ['limitations', 'Limitations', 2],
    ['futureEnhancements', 'Future enhancements', 2]
  ]

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <button className="px-btn-primary mb-3 w-full" onClick={() => setEditing({ ...EMPTY_PROJECT, name: 'New Project' })}>
          <Plus size={16} /> Add project
        </button>
        {projects.length === 0 ? (
          <EmptyState icon={FolderGit2} title="No projects yet" hint="Add detailed project notes so the Copilot can explain them accurately." />
        ) : (
          <ul className="space-y-2">
            {projects.map((p) => (
              <li key={p.id} className="group flex items-center justify-between rounded-xl border border-line p-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(p)}>
                  <p className="truncate font-medium text-ink">{p.name}</p>
                  {p.technologies && <p className="truncate text-xs text-ink-muted">{p.technologies}</p>}
                </button>
                <button
                  onClick={async () => {
                    await api.projects.remove(p.id)
                    if (editing && 'id' in editing && editing.id === p.id) setEditing(null)
                    load()
                  }}
                  className="ml-2 text-ink-muted hover:text-red-500"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="lg:col-span-2">
        {!editing ? (
          <EmptyState icon={FolderGit2} title="Select or add a project" hint="Capture everything: problem, tech, your contribution, challenges and results." />
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <Text label="Project name" value={editing.name} onChange={(v) => setField('name', v)} />
              <Text label="GitHub repository" value={editing.github ?? ''} onChange={(v) => setField('github', v)} />
            </div>
            {FIELDS.map(([k, label, rows]) => (
              <Area key={k} label={label} value={(editing[k] as string) ?? ''} onChange={(v) => setField(k, v)} rows={rows} />
            ))}
            <Area label="Supporting documentation (notes)" value={editing.documentation ?? ''} onChange={(v) => setField('documentation', v)} rows={2} />
            <div className="flex gap-2">
              <button className="px-btn-primary" onClick={save}>
                <Save size={16} /> Save project
              </button>
              <button className="px-btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              {editing.name && <Pill tone="neutral">Used automatically for project questions</Pill>}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

function Text({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="px-label mb-1 block">{label}</label>
      <input className="px-input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Area({ label, value, onChange, rows }: { label: string; value: string; onChange: (v: string) => void; rows: number }) {
  return (
    <div>
      <label className="px-label mb-1 block">{label}</label>
      <textarea className="px-input resize-none" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
