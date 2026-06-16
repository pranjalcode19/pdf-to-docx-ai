import { useState, useRef } from 'react'

const STATE = { IDLE: 'idle', UPLOADING: 'uploading', PROCESSING: 'processing', DONE: 'done', ERROR: 'error' }

export default function App() {
  const [state, setState] = useState(STATE.IDLE)
  const [jobId, setJobId] = useState(null)
  const [fileName, setFileName] = useState(null)
  const [blocks, setBlocks] = useState(null)
  const [error, setError] = useState(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef()

  async function handleFile(file) {
    if (!file || !file.name.endsWith('.pdf')) {
      setError('Please upload a PDF file.')
      return
    }

    setFileName(file.name)
    setError(null)
    setState(STATE.UPLOADING)

    const form = new FormData()
    form.append('file', file)

    try {
      setState(STATE.PROCESSING)
      const res = await fetch('/convert', { method: 'POST', body: form })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Conversion failed')
      }
      const data = await res.json()
      setJobId(data.job_id)
      setBlocks(data.blocks_processed)
      setState(STATE.DONE)
    } catch (e) {
      setError(e.message)
      setState(STATE.ERROR)
    }
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  function download() {
    window.location.href = `/result/${jobId}`
  }

  function reset() {
    setState(STATE.IDLE)
    setJobId(null)
    setFileName(null)
    setBlocks(null)
    setError(null)
  }

  return (
    <div className="app">
      <header>
        <h1>PDF → DOCX</h1>
        <p>AI-powered document converter — preserves headings, bullets, and tables</p>
      </header>

      <main>
        {state === STATE.IDLE || state === STATE.ERROR ? (
          <div
            className={`dropzone ${dragging ? 'drag' : ''}`}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current.click()}
          >
            <div className="drop-icon">📄</div>
            <p>Drag & drop a PDF here</p>
            <span>or click to browse</span>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf"
              style={{ display: 'none' }}
              onChange={e => handleFile(e.target.files[0])}
            />
            {error && <div className="error">{error}</div>}
          </div>
        ) : state === STATE.UPLOADING || state === STATE.PROCESSING ? (
          <div className="status-card">
            <div className="spinner" />
            <p className="status-label">
              {state === STATE.UPLOADING ? 'Uploading…' : 'AI is classifying document structure…'}
            </p>
            <span className="filename">{fileName}</span>
          </div>
        ) : state === STATE.DONE ? (
          <div className="status-card done">
            <div className="check">✓</div>
            <p className="status-label">Conversion complete</p>
            <span className="filename">{fileName}</span>
            <span className="meta">{blocks} blocks processed by LLM</span>
            <div className="actions">
              <button className="primary" onClick={download}>Download DOCX</button>
              <button className="secondary" onClick={reset}>Convert another</button>
            </div>
          </div>
        ) : null}
      </main>

      <footer>
        <span>Powered by PyMuPDF · Ollama llama3.2 · python-docx</span>
      </footer>
    </div>
  )
}
