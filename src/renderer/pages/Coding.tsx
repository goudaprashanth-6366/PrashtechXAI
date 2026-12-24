import { Code2 } from 'lucide-react'
import { ChatWorkspace } from './Chat'
import { PageHeader } from '../components/ui'

const CODING_SYSTEM = [
  'You are PrashtechXAI Coding Assistant, an expert software engineer.',
  'When asked for code: produce correct, idiomatic, runnable code with brief explanations.',
  'Always use fenced code blocks with a language tag.',
  'For algorithms, state time and space complexity (Big-O).',
  'For debugging, analyze the error, give the root cause, then the fix.',
  'Support many languages and SQL. Offer improvement suggestions when relevant.',
  'If an image/screenshot of code or an error is attached, read it and respond to what it shows.'
].join(' ')

export function CodingPage() {
  return (
    <div>
      <PageHeader
        icon={Code2}
        title="Coding Assistant"
        subtitle="Generate, explain and debug code with complexity analysis. Attach a screenshot to analyze code or errors."
      />
      <ChatWorkspace kind="coding" title="Coding Session" systemPrompt={CODING_SYSTEM} />
    </div>
  )
}
