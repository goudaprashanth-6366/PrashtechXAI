import { useCallback, useEffect, useRef, useState } from 'react'
import { appendSegment, finalizeUtterance, shouldFlushImmediately, UTTERANCE_SILENCE_MS } from '@shared/utterance'

// Minimal typings for the Web Speech API (not in lib.dom for all targets).
interface SpeechRecognitionLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: any) => void) | null
  onerror: ((e: any) => void) | null
  onend: (() => void) | null
}

function getRecognition(): SpeechRecognitionLike | null {
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  return Ctor ? (new Ctor() as SpeechRecognitionLike) : null
}

const LANG_MAP: Record<string, string> = {
  English: 'en-US',
  Kannada: 'kn-IN',
  Hindi: 'hi-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Spanish: 'es-ES',
  French: 'fr-FR',
  German: 'de-DE',
  Japanese: 'ja-JP'
}

export interface SpeechState {
  supported: boolean
  listening: boolean
  paused: boolean
  level: number // 0..1 mic level
  finalText: string
  interimText: string
  error: string | null
}

/**
 * Speech capture + transcription.
 * - Transcription uses the browser Web Speech API when available (on-device in
 *   Chromium builds that ship it). When unavailable we still provide mic level
 *   metering and allow manual text entry (reported via `supported: false`).
 */
export function useSpeech(language: string, deviceId: string | null) {
  const [state, setState] = useState<SpeechState>({
    supported: !!getRecognition(),
    listening: false,
    paused: false,
    level: 0,
    finalText: '',
    interimText: '',
    error: null
  })

  const recRef = useRef<SpeechRecognitionLike | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const wantRef = useRef(false)
  const finalRef = useRef('')
  const onSegmentRef = useRef<((text: string) => void) | null>(null)
  const onUtteranceRef = useRef<((text: string) => void) | null>(null)
  const utteranceRef = useRef('')
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const onSegment = useCallback((cb: (text: string) => void) => {
    onSegmentRef.current = cb
  }, [])

  /**
   * Register a callback that fires once a COMPLETE spoken utterance is detected —
   * fragmented recognition segments are merged and flushed after a short silence
   * (or immediately when the speaker ends with a question mark). This is the
   * preferred signal for automatic question detection.
   */
  const onUtterance = useCallback((cb: (text: string) => void) => {
    onUtteranceRef.current = cb
  }, [])

  const flushUtterance = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    const text = finalizeUtterance(utteranceRef.current)
    utteranceRef.current = ''
    if (text) onUtteranceRef.current?.(text)
  }, [])

  const meter = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true
      })
      streamRef.current = stream
      const ctx = new AudioContext()
      audioCtxRef.current = ctx
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      src.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        analyser.getByteTimeDomainData(data)
        let sum = 0
        for (const v of data) sum += (v - 128) ** 2
        const rms = Math.sqrt(sum / data.length) / 128
        setState((s) => ({ ...s, level: Math.min(1, rms * 2.2) }))
        rafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch (e) {
      setState((s) => ({ ...s, error: 'Microphone permission denied or unavailable.' }))
    }
  }, [deviceId])

  const stopMeter = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    audioCtxRef.current?.close().catch(() => {})
    streamRef.current = null
    audioCtxRef.current = null
    setState((s) => ({ ...s, level: 0 }))
  }, [])

  const start = useCallback(() => {
    wantRef.current = true
    setState((s) => ({ ...s, listening: true, paused: false, error: null }))
    meter()
    const rec = getRecognition()
    if (!rec) {
      setState((s) => ({ ...s, supported: false }))
      return
    }
    rec.lang = LANG_MAP[language] ?? 'en-US'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (e: any) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) {
          const seg = res[0].transcript.trim()
          finalRef.current += seg + ' '
          onSegmentRef.current?.(seg)
          // Accumulate into the current utterance and flush on silence/question.
          utteranceRef.current = appendSegment(utteranceRef.current, seg)
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
          if (shouldFlushImmediately(utteranceRef.current) || seg.endsWith('?')) {
            flushUtterance()
          } else {
            silenceTimerRef.current = setTimeout(flushUtterance, UTTERANCE_SILENCE_MS)
          }
        } else {
          interim += res[0].transcript
        }
      }
      setState((s) => ({ ...s, finalText: finalRef.current, interimText: interim }))
    }
    rec.onerror = (e: any) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      setState((s) => ({ ...s, error: `Speech recognition: ${e.error}` }))
    }
    rec.onend = () => {
      // Auto-restart while the user still wants to listen (continuous VAD).
      if (wantRef.current && !state.paused) {
        try {
          rec.start()
        } catch {
          /* already started */
        }
      }
    }
    recRef.current = rec
    try {
      rec.start()
    } catch {
      /* ignore */
    }
  }, [language, meter, state.paused])

  const pause = useCallback(() => {
    wantRef.current = false
    flushUtterance()
    recRef.current?.stop()
    setState((s) => ({ ...s, paused: true, listening: false }))
  }, [flushUtterance])

  const resume = useCallback(() => start(), [start])

  const stop = useCallback(() => {
    wantRef.current = false
    flushUtterance()
    recRef.current?.abort()
    recRef.current = null
    stopMeter()
    setState((s) => ({ ...s, listening: false, paused: false }))
  }, [stopMeter, flushUtterance])

  const clear = useCallback(() => {
    finalRef.current = ''
    utteranceRef.current = ''
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    setState((s) => ({ ...s, finalText: '', interimText: '' }))
  }, [])

  useEffect(() => () => stop(), [stop])

  return { ...state, start, pause, resume, stop, clear, onSegment, onUtterance }
}

export async function listAudioInputs(): Promise<{ id: string; label: string }[]> {
  try {
    await navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => s.getTracks().forEach((t) => t.stop()))
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d) => ({ id: d.deviceId, label: d.label || 'Microphone' }))
  } catch {
    return []
  }
}
