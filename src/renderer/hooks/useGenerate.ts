import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppError, ChatRole, Attachment, ResponseLength } from '@shared/types'
import { api, uid } from '../lib/api'
import { useStore } from '../lib/store'

export interface TurnMessage {
  role: ChatRole
  content: string
  attachments?: Attachment[]
}

interface RunArgs {
  messages: TurnMessage[]
  system?: string
  responseLength?: ResponseLength
  language?: string
  onToken?: (full: string) => void
  onDone?: (full: string) => void
}

/**
 * Shared streaming generation hook. Manages one in-flight request, exposes the
 * live streamed text, loading state, and errors. Handles cancellation.
 */
export function useGenerate() {
  const { settings, refreshModels } = useStore()
  const refreshRef = useRef(refreshModels)
  refreshRef.current = refreshModels
  const [output, setOutput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const reqId = useRef<string | null>(null)
  const accRef = useRef('')
  const resolveRef = useRef<((text: string) => void) | null>(null)

  useEffect(() => {
    const off = api.ai.onStream((e) => {
      if (e.requestId !== reqId.current) return
      if (e.type === 'delta') {
        accRef.current += e.text
        setOutput(accRef.current)
      } else if (e.type === 'done') {
        setStreaming(false)
        const text = accRef.current
        resolveRef.current?.(text)
        resolveRef.current = null
        reqId.current = null
      } else if (e.type === 'error') {
        setStreaming(false)
        setError(e.error)
        // If the selected model was retired/unavailable, refresh the model list
        // so a verified free-tier model is auto-selected for the next request.
        if (e.error.code === 'MODEL_UNAVAILABLE') void refreshRef.current()
        resolveRef.current?.(accRef.current)
        resolveRef.current = null
        reqId.current = null
      }
    })
    return off
  }, [])

  const run = useCallback(
    (args: RunArgs): Promise<string> => {
      setError(null)
      setOutput('')
      accRef.current = ''
      setStreaming(true)
      const id = uid()
      reqId.current = id
      const promise = new Promise<string>((resolve) => (resolveRef.current = resolve))
      api.ai.generate({
        requestId: id,
        provider: settings.provider,
        model: settings.model,
        system: args.system,
        messages: args.messages,
        responseLength: args.responseLength ?? settings.responseLength,
        language: args.language ?? settings.responseLanguage,
        freeModeOnly: settings.freeMode
      })
      return promise
    },
    [settings]
  )

  const cancel = useCallback(() => {
    if (reqId.current) {
      api.ai.cancel(reqId.current)
      setStreaming(false)
    }
  }, [])

  const reset = useCallback(() => {
    setOutput('')
    setError(null)
    accRef.current = ''
  }, [])

  return { output, streaming, error, run, cancel, reset }
}
