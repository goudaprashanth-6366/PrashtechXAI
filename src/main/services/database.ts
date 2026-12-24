import { join } from 'node:path'
import { app } from 'electron'
import Database from 'better-sqlite3'
import type {
  ChatMessage,
  KnowledgeDoc,
  ProjectDetail,
  ResumeProfile,
  Session,
  SessionKind
} from '@shared/types'
import { randomUUID } from 'node:crypto'

let db: Database.Database

export function initDatabase(): void {
  const file = join(app.getPath('userData'), 'prashtechxai.db')
  db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate()
}

function migrate(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      model TEXT,
      tokens_in INTEGER DEFAULT 0,
      tokens_out INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at);

    CREATE TABLE IF NOT EXISTS knowledge_docs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS usage_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      tokens_in INTEGER NOT NULL,
      tokens_out INTEGER NOT NULL,
      audio_seconds REAL NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_usage_time ON usage_log(created_at);

    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS resumes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      full_name TEXT DEFAULT '',
      headline TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      skills TEXT DEFAULT '',
      experience TEXT DEFAULT '',
      education TEXT DEFAULT '',
      links TEXT DEFAULT '',
      raw_text TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      introduction TEXT DEFAULT '',
      problem_statement TEXT DEFAULT '',
      objectives TEXT DEFAULT '',
      technologies TEXT DEFAULT '',
      architecture TEXT DEFAULT '',
      implementation TEXT DEFAULT '',
      contribution TEXT DEFAULT '',
      challenges TEXT DEFAULT '',
      solutions TEXT DEFAULT '',
      results TEXT DEFAULT '',
      advantages TEXT DEFAULT '',
      limitations TEXT DEFAULT '',
      future_enhancements TEXT DEFAULT '',
      github TEXT DEFAULT '',
      documentation TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `)
}

function rowToSession(r: any): Session {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    provider: r.provider,
    model: r.model,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    messageCount: r.message_count ?? 0
  }
}

export const sessionsRepo = {
  list(kind?: SessionKind): Session[] {
    const sql = `
      SELECT s.*, (SELECT COUNT(*) FROM messages m WHERE m.session_id = s.id) AS message_count
      FROM sessions s
      ${kind ? 'WHERE s.kind = ?' : ''}
      ORDER BY s.updated_at DESC`
    const stmt = db.prepare(sql)
    const rows = kind ? stmt.all(kind) : stmt.all()
    return rows.map(rowToSession)
  },
  create(kind: SessionKind, title: string, provider: string, model: string): Session {
    const now = Date.now()
    const id = randomUUID()
    db.prepare(
      `INSERT INTO sessions (id, kind, title, provider, model, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, kind, title, provider, model, now, now)
    return { id, kind, title, provider: provider as Session['provider'], model, createdAt: now, updatedAt: now, messageCount: 0 }
  },
  rename(id: string, title: string): void {
    db.prepare('UPDATE sessions SET title = ?, updated_at = ? WHERE id = ?').run(title, Date.now(), id)
  },
  remove(id: string): void {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(id)
  },
  touch(id: string): void {
    db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(Date.now(), id)
  },
  clearAll(): void {
    db.exec('DELETE FROM messages; DELETE FROM sessions;')
  }
}

export const messagesRepo = {
  list(sessionId: string): ChatMessage[] {
    const rows = db
      .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC')
      .all(sessionId) as any[]
    return rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      role: r.role,
      content: r.content,
      model: r.model ?? undefined,
      tokensIn: r.tokens_in,
      tokensOut: r.tokens_out,
      createdAt: r.created_at
    }))
  },
  add(m: Omit<ChatMessage, 'id' | 'createdAt'>): ChatMessage {
    const id = randomUUID()
    const createdAt = Date.now()
    db.prepare(
      `INSERT INTO messages (id, session_id, role, content, model, tokens_in, tokens_out, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, m.sessionId, m.role, m.content, m.model ?? null, m.tokensIn ?? 0, m.tokensOut ?? 0, createdAt)
    sessionsRepo.touch(m.sessionId)
    return { ...m, id, createdAt }
  }
}

export const knowledgeRepo = {
  list(): KnowledgeDoc[] {
    const rows = db
      .prepare('SELECT id, title, category, mime_type, size_bytes, created_at, LENGTH(content) AS text_length FROM knowledge_docs ORDER BY created_at DESC')
      .all() as any[]
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      mimeType: r.mime_type,
      sizeBytes: r.size_bytes,
      createdAt: r.created_at,
      textLength: r.text_length
    }))
  },
  add(doc: { title: string; category: string; mimeType: string; text: string }): KnowledgeDoc {
    const id = randomUUID()
    const createdAt = Date.now()
    const size = Buffer.byteLength(doc.text, 'utf8')
    db.prepare(
      `INSERT INTO knowledge_docs (id, title, category, mime_type, size_bytes, content, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, doc.title, doc.category, doc.mimeType, size, doc.text, createdAt)
    return { id, title: doc.title, category: doc.category, mimeType: doc.mimeType, sizeBytes: size, createdAt, textLength: doc.text.length }
  },
  rename(id: string, title: string): void {
    db.prepare('UPDATE knowledge_docs SET title = ? WHERE id = ?').run(title, id)
  },
  remove(id: string): void {
    db.prepare('DELETE FROM knowledge_docs WHERE id = ?').run(id)
  },
  search(query: string): { docId: string; title: string; snippet: string }[] {
    const like = `%${query.replace(/[%_]/g, '')}%`
    const rows = db
      .prepare('SELECT id, title, content FROM knowledge_docs WHERE content LIKE ? OR title LIKE ? LIMIT 20')
      .all(like, like) as any[]
    return rows.map((r) => {
      const idx = r.content.toLowerCase().indexOf(query.toLowerCase())
      const start = Math.max(0, idx - 60)
      const snippet = idx >= 0 ? r.content.slice(start, start + 200) : r.content.slice(0, 160)
      return { docId: r.id, title: r.title, snippet }
    })
  },
  getContent(id: string): string | null {
    const row = db.prepare('SELECT content FROM knowledge_docs WHERE id = ?').get(id) as any
    return row?.content ?? null
  }
}

export const usageRepo = {
  log(entry: { provider: string; model: string; tokensIn: number; tokensOut: number; audioSeconds: number; costUsd: number }): void {
    db.prepare(
      `INSERT INTO usage_log (provider, model, tokens_in, tokens_out, audio_seconds, cost_usd, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(entry.provider, entry.model, entry.tokensIn, entry.tokensOut, entry.audioSeconds, entry.costUsd, Date.now())
  },
  totalsSince(sinceMs: number) {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS requests, COALESCE(SUM(tokens_in),0) AS tin, COALESCE(SUM(tokens_out),0) AS tout,
                COALESCE(SUM(audio_seconds),0) AS audio, COALESCE(SUM(cost_usd),0) AS cost
         FROM usage_log WHERE created_at >= ?`
      )
      .get(sinceMs) as any
    return {
      requests: row.requests as number,
      tokensIn: row.tin as number,
      tokensOut: row.tout as number,
      audioSeconds: row.audio as number,
      estimatedCostUsd: row.cost as number
    }
  },
  reset(): void {
    db.exec('DELETE FROM usage_log;')
  }
}

export const kvRepo = {
  get(key: string): string | null {
    const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as any
    return row?.value ?? null
  },
  set(key: string, value: string): void {
    db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
  }
}

function rowToResume(r: any): ResumeProfile {
  return {
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    headline: r.headline,
    summary: r.summary,
    skills: r.skills,
    experience: r.experience,
    education: r.education,
    links: r.links,
    rawText: r.raw_text,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }
}

export const resumesRepo = {
  list(): ResumeProfile[] {
    return (db.prepare('SELECT * FROM resumes ORDER BY updated_at DESC').all() as any[]).map(rowToResume)
  },
  get(id: string): ResumeProfile | null {
    const r = db.prepare('SELECT * FROM resumes WHERE id = ?').get(id) as any
    return r ? rowToResume(r) : null
  },
  save(input: Partial<ResumeProfile> & { name: string }): ResumeProfile {
    const now = Date.now()
    const existing = input.id ? this.get(input.id) : null
    const merged: ResumeProfile = {
      id: existing?.id ?? randomUUID(),
      name: input.name,
      fullName: input.fullName ?? existing?.fullName ?? '',
      headline: input.headline ?? existing?.headline ?? '',
      summary: input.summary ?? existing?.summary ?? '',
      skills: input.skills ?? existing?.skills ?? '',
      experience: input.experience ?? existing?.experience ?? '',
      education: input.education ?? existing?.education ?? '',
      links: input.links ?? existing?.links ?? '',
      rawText: input.rawText ?? existing?.rawText ?? '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    }
    db.prepare(
      `INSERT INTO resumes (id, name, full_name, headline, summary, skills, experience, education, links, raw_text, created_at, updated_at)
       VALUES (@id, @name, @fullName, @headline, @summary, @skills, @experience, @education, @links, @rawText, @createdAt, @updatedAt)
       ON CONFLICT(id) DO UPDATE SET
         name=@name, full_name=@fullName, headline=@headline, summary=@summary, skills=@skills,
         experience=@experience, education=@education, links=@links, raw_text=@rawText, updated_at=@updatedAt`
    ).run(merged)
    return merged
  },
  remove(id: string): void {
    db.prepare('DELETE FROM resumes WHERE id = ?').run(id)
  }
}

function rowToProject(r: any): ProjectDetail {
  return {
    id: r.id,
    name: r.name,
    introduction: r.introduction,
    problemStatement: r.problem_statement,
    objectives: r.objectives,
    technologies: r.technologies,
    architecture: r.architecture,
    implementation: r.implementation,
    contribution: r.contribution,
    challenges: r.challenges,
    solutions: r.solutions,
    results: r.results,
    advantages: r.advantages,
    limitations: r.limitations,
    futureEnhancements: r.future_enhancements,
    github: r.github,
    documentation: r.documentation,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }
}

export const projectsRepo = {
  list(): ProjectDetail[] {
    return (db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all() as any[]).map(rowToProject)
  },
  get(id: string): ProjectDetail | null {
    const r = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as any
    return r ? rowToProject(r) : null
  },
  save(input: Partial<ProjectDetail> & { name: string }): ProjectDetail {
    const now = Date.now()
    const existing = input.id ? this.get(input.id) : null
    const merged: ProjectDetail = {
      id: existing?.id ?? randomUUID(),
      name: input.name,
      introduction: input.introduction ?? existing?.introduction ?? '',
      problemStatement: input.problemStatement ?? existing?.problemStatement ?? '',
      objectives: input.objectives ?? existing?.objectives ?? '',
      technologies: input.technologies ?? existing?.technologies ?? '',
      architecture: input.architecture ?? existing?.architecture ?? '',
      implementation: input.implementation ?? existing?.implementation ?? '',
      contribution: input.contribution ?? existing?.contribution ?? '',
      challenges: input.challenges ?? existing?.challenges ?? '',
      solutions: input.solutions ?? existing?.solutions ?? '',
      results: input.results ?? existing?.results ?? '',
      advantages: input.advantages ?? existing?.advantages ?? '',
      limitations: input.limitations ?? existing?.limitations ?? '',
      futureEnhancements: input.futureEnhancements ?? existing?.futureEnhancements ?? '',
      github: input.github ?? existing?.github ?? '',
      documentation: input.documentation ?? existing?.documentation ?? '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    }
    db.prepare(
      `INSERT INTO projects (id, name, introduction, problem_statement, objectives, technologies, architecture,
         implementation, contribution, challenges, solutions, results, advantages, limitations, future_enhancements,
         github, documentation, created_at, updated_at)
       VALUES (@id, @name, @introduction, @problemStatement, @objectives, @technologies, @architecture,
         @implementation, @contribution, @challenges, @solutions, @results, @advantages, @limitations, @futureEnhancements,
         @github, @documentation, @createdAt, @updatedAt)
       ON CONFLICT(id) DO UPDATE SET
         name=@name, introduction=@introduction, problem_statement=@problemStatement, objectives=@objectives,
         technologies=@technologies, architecture=@architecture, implementation=@implementation, contribution=@contribution,
         challenges=@challenges, solutions=@solutions, results=@results, advantages=@advantages, limitations=@limitations,
         future_enhancements=@futureEnhancements, github=@github, documentation=@documentation, updated_at=@updatedAt`
    ).run(merged)
    return merged
  },
  remove(id: string): void {
    db.prepare('DELETE FROM projects WHERE id = ?').run(id)
  }
}

/** Enforce data retention: delete messages/usage older than N days. 0 = keep forever. */
export function applyRetention(days: number): void {
  if (!days || days <= 0) return
  const cutoff = Date.now() - days * 86_400_000
  db.prepare('DELETE FROM messages WHERE created_at < ?').run(cutoff)
  db.prepare('DELETE FROM usage_log WHERE created_at < ?').run(cutoff)
  db.prepare('DELETE FROM sessions WHERE updated_at < ? AND id NOT IN (SELECT DISTINCT session_id FROM messages)').run(cutoff)
}

export function getDb(): Database.Database {
  return db
}
