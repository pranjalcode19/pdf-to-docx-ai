import os
import uuid
import tempfile
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware

from extractor import extract_blocks
from classifier import classify_blocks
from builder import build_docx

app = FastAPI(title="PDF to DOCX AI Converter")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

OUTPUT_DIR = Path(tempfile.gettempdir()) / "pdf_to_docx_jobs"
OUTPUT_DIR.mkdir(exist_ok=True)

jobs: dict[str, dict] = {}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/convert")
async def convert(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files accepted")

    job_id = str(uuid.uuid4())
    pdf_path = OUTPUT_DIR / f"{job_id}.pdf"
    docx_path = OUTPUT_DIR / f"{job_id}.docx"

    # save uploaded PDF
    content = await file.read()
    pdf_path.write_bytes(content)

    jobs[job_id] = {"status": "processing", "filename": file.filename}

    try:
        # Step 1: extract blocks from all pages
        pages = extract_blocks(str(pdf_path))
        all_blocks = [block for page in pages for block in page]

        # Step 2: LLM classifies each block's role
        classified = classify_blocks(all_blocks)

        # Step 3: build DOCX from classified blocks
        build_docx(classified, str(docx_path))

        jobs[job_id]["status"] = "done"
        jobs[job_id]["blocks"] = len(all_blocks)

    except Exception as e:
        jobs[job_id]["status"] = "error"
        jobs[job_id]["error"] = str(e)
        raise HTTPException(status_code=500, detail=str(e))

    finally:
        pdf_path.unlink(missing_ok=True)

    return {"job_id": job_id, "blocks_processed": len(all_blocks)}


@app.get("/result/{job_id}")
def get_result(job_id: str):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")

    job = jobs[job_id]
    if job["status"] != "done":
        raise HTTPException(status_code=400, detail=f"Job status: {job['status']}")

    docx_path = OUTPUT_DIR / f"{job_id}.docx"
    original_name = Path(job["filename"]).stem
    return FileResponse(
        path=str(docx_path),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=f"{original_name}_converted.docx"
    )


@app.get("/status/{job_id}")
def get_status(job_id: str):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    return jobs[job_id]
