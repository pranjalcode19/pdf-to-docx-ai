import { useState, useRef } from 'react'

type AppState = 'idle' | 'uploading' | 'processing' | 'done' | 'error'

interface Job {
  jobId: string
  fileName: string
  blocks: number
}

interface ConvertResponse {
  job_id: string
  blocks_processed: number
}

interface MessageProps {
  text: string
  fileName?: string
  blocks?: number
  onDownload: () => void
  onReset: () => void
}

function DoneCard({ text, fileName, blocks, onDownload, onReset }: MessageProps) {
  return (
    <div className="status-card done">
      <div className="check">✓</div>
      <p className="status-label">{text}</p>
      <span className="filename">{fileName}</span>
      <span className="meta">{blocks} blocks processed by LLM</span>
      <div className="actions">
        <button className="primary" onClick={onDownload}>Download DOCX</button>
        <button className="secondary" onClick={onReset}>Convert another</button>
      </div>
    </div>
  )
}

export default function App() {
  const [state, setState] = useState<AppState>('idle')
  const [job, setJob] = useState<Job | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File | null | undefined) {
    if (!file) return
    if (!file.name.endsWith('.pdf')) {
      setError('Please upload a PDF file.')
      return
    }

    setError(null)
    setState('uploading')

    const form = new FormData()
    form.append('file', file)

    try {
      setState('processing')
      const res = await fetch('/convert', { method: 'POST', body: form })
      if (!res.ok) {
        const err = await res.json() as { detail: string }
        throw new Error(err.detail || 'Conversion failed')
      }
      const data = await res.json() as ConvertResponse
      setJob({ jobId: data.job_id, fileName: file.name, blocks: data.blocks_processed })
      setState('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error')
      setState('error')
    }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  function download() {
    if (job) window.location.href = `/result/${job.jobId}`
  }

  function reset() {
    setState('idle')
    setJob(null)
    setError(null)
  }

  return (
    <div className="app">
      <header>
        <h1>PDF → DOCX</h1>
        <p>AI-powered document converter — preserves headings, bullets, and tables</p>
      </header>

      <main>
        {(state === 'idle' || state === 'error') && (
          <div
            className={`dropzone ${dragging ? 'drag' : ''}`}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
          >
            <div className="drop-icon">📄</div>
            <p>Drag & drop a PDF here</p>
            <span>or click to browse</span>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf"
              style={{ display: 'none' }}
              onChange={e => handleFile(e.target.files?.[0])}
            />
            {error && <div className="error">{error}</div>}
          </div>
        )}

        {(state === 'uploading' || state === 'processing') && (
          <div className="status-card">
            <div className="spinner" />
            <p className="status-label">
              {state === 'uploading' ? 'Uploading…' : 'AI is classifying document structure…'}
            </p>
            <span className="filename">{job?.fileName}</span>
          </div>
        )}

        {state === 'done' && job && (
          <DoneCard
            text="Conversion complete"
            fileName={job.fileName}
            blocks={job.blocks}
            onDownload={download}
            onReset={reset}
          />
        )}
      </main>

      <footer>
        <span>Powered by PyMuPDF · Ollama llama3.2 · python-docx</span>
      </footer>
    </div>
  )
}
