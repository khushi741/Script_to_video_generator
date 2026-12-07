"""
FastAPI Backend Server for React Frontend.
Provides endpoints for video generation jobs, real-time progress polling,
PDF uploading, video streaming, quality report inspection, and static SPA serving.
Includes SQLite-backed persistent job store and graceful error handling.
"""

import os
import sys
import uuid
import json
import sqlite3
import threading
import time
import yaml
from pathlib import Path
from typing import Optional, Dict, Any, List
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Ensure project root is on sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from src.pipeline import VideoGenerationPipeline
from src.avatars import list_avatars, get_avatar, generate_video_thumbnail
from core.logger import setup_logger

logger = setup_logger("fastapi_server")

app = FastAPI(
    title="Free AI Explainer Video Generator API",
    version="1.0.0",
    description="Backend API powering the React Explainer Video Generator Studio",
)

# CORS configuration
cors_env = os.getenv("CORS_ORIGINS", "*")
cors_origins = [o.strip() for o in cors_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins if cors_origins != ["*"] else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class JobStore:
    """Thread-safe persistent job storage using SQLite with memory cache."""

    def __init__(self, db_path: Path):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_db()
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._load_cache()

    def _get_connection(self):
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self):
        with self._lock:
            conn = self._get_connection()
            try:
                conn.execute("""
                    CREATE TABLE IF NOT EXISTS jobs (
                        job_id TEXT PRIMARY KEY,
                        topic TEXT,
                        status TEXT,
                        progress REAL,
                        message TEXT,
                        result TEXT,
                        error TEXT,
                        created_at REAL,
                        updated_at REAL
                    )
                """)
                conn.commit()
            finally:
                conn.close()

    def _load_cache(self):
        with self._lock:
            conn = self._get_connection()
            try:
                cursor = conn.execute("SELECT * FROM jobs ORDER BY created_at DESC LIMIT 100")
                for row in cursor.fetchall():
                    self._cache[row["job_id"]] = {
                        "job_id": row["job_id"],
                        "topic": row["topic"],
                        "status": row["status"],
                        "progress": row["progress"],
                        "message": row["message"],
                        "result": json.loads(row["result"]) if row["result"] else None,
                        "error": row["error"],
                        "created_at": row["created_at"],
                        "updated_at": row["updated_at"],
                    }
            finally:
                conn.close()

    def create_job(self, job_id: str, topic: str):
        now = time.time()
        job_data = {
            "job_id": job_id,
            "topic": topic,
            "status": "running",
            "progress": 0.05,
            "message": "Initializing pipeline...",
            "result": None,
            "error": None,
            "created_at": now,
            "updated_at": now,
        }
        with self._lock:
            self._cache[job_id] = job_data
            conn = self._get_connection()
            try:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO jobs (job_id, topic, status, progress, message, result, error, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (job_id, topic, "running", 0.05, "Initializing pipeline...", None, None, now, now),
                )
                conn.commit()
            finally:
                conn.close()
        return job_data

    def update_progress(self, job_id: str, percent: float, message: str):
        with self._lock:
            if job_id in self._cache:
                self._cache[job_id]["progress"] = round(percent, 2)
                self._cache[job_id]["message"] = message

            conn = self._get_connection()
            try:
                conn.execute(
                    "UPDATE jobs SET progress = ?, message = ?, updated_at = ? WHERE job_id = ?",
                    (round(percent, 2), message, time.time(), job_id),
                )
                conn.commit()
            finally:
                conn.close()

    def complete_job(self, job_id: str, result: Dict[str, Any]):
        result_json = json.dumps(result)
        with self._lock:
            if job_id in self._cache:
                self._cache[job_id]["status"] = "completed"
                self._cache[job_id]["progress"] = 1.0
                self._cache[job_id]["message"] = "Video generation complete!"
                self._cache[job_id]["result"] = result

            conn = self._get_connection()
            try:
                conn.execute(
                    """
                    UPDATE jobs SET status = 'completed', progress = 1.0, message = 'Video generation complete!',
                    result = ?, updated_at = ? WHERE job_id = ?
                    """,
                    (result_json, time.time(), job_id),
                )
                conn.commit()
            finally:
                conn.close()

    def fail_job(self, job_id: str, error_msg: str):
        with self._lock:
            if job_id in self._cache:
                self._cache[job_id]["status"] = "failed"
                self._cache[job_id]["message"] = "Error during generation"
                self._cache[job_id]["error"] = error_msg

            conn = self._get_connection()
            try:
                conn.execute(
                    """
                    UPDATE jobs SET status = 'failed', message = 'Error during generation',
                    error = ?, updated_at = ? WHERE job_id = ?
                    """,
                    (error_msg, time.time(), job_id),
                )
                conn.commit()
            finally:
                conn.close()

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            if job_id in self._cache:
                return self._cache[job_id]

            conn = self._get_connection()
            try:
                cursor = conn.execute("SELECT * FROM jobs WHERE job_id = ?", (job_id,))
                row = cursor.fetchone()
                if row:
                    job = {
                        "job_id": row["job_id"],
                        "topic": row["topic"],
                        "status": row["status"],
                        "progress": row["progress"],
                        "message": row["message"],
                        "result": json.loads(row["result"]) if row["result"] else None,
                        "error": row["error"],
                        "created_at": row["created_at"],
                        "updated_at": row["updated_at"],
                    }
                    self._cache[job_id] = job
                    return job
            finally:
                conn.close()
        return None

    def list_jobs(self) -> List[Dict[str, Any]]:
        with self._lock:
            conn = self._get_connection()
            try:
                cursor = conn.execute("SELECT * FROM jobs ORDER BY created_at DESC LIMIT 100")
                jobs = []
                for row in cursor.fetchall():
                    job = {
                        "job_id": row["job_id"],
                        "topic": row["topic"],
                        "status": row["status"],
                        "progress": row["progress"],
                        "message": row["message"],
                        "result": json.loads(row["result"]) if row["result"] else None,
                        "error": row["error"],
                        "created_at": row["created_at"],
                        "updated_at": row["updated_at"],
                    }
                    self._cache[row["job_id"]] = job
                    jobs.append(job)
                return jobs
            finally:
                conn.close()

    def delete_job(self, job_id: str) -> bool:
        with self._lock:
            self._cache.pop(job_id, None)
            conn = self._get_connection()
            try:
                cur = conn.execute("DELETE FROM jobs WHERE job_id = ?", (job_id,))
                conn.commit()
                return cur.rowcount > 0
            finally:
                conn.close()


# Initialize persistent job storage in storage/jobs.db
db_file = Path(__file__).resolve().parent / "storage" / "jobs.db"
job_store = JobStore(db_file)


class GenerateRequest(BaseModel):
    topic: str
    input_text: Optional[str] = None
    pdf_filename: Optional[str] = None
    language: str = "en"
    target_audience: str = "Class 10 students"
    avatar_id: str = "aria"


def _run_pipeline_background(job_id: str, req: GenerateRequest, pdf_path: Optional[str]):
    """Executes the pipeline in a background thread while updating the job status."""
    logger.info(f"Starting background job {job_id} for topic: '{req.topic}' (avatar: {req.avatar_id})")

    def progress_callback(msg: str, percent: float):
        job_store.update_progress(job_id, percent, msg)

    try:
        pipeline = VideoGenerationPipeline()
        res = pipeline.run(
            topic=req.topic,
            input_text=req.input_text,
            pdf_path=pdf_path,
            language=req.language,
            target_audience=req.target_audience,
            avatar_id=req.avatar_id,
            progress_callback=progress_callback,
        )
        job_store.complete_job(job_id, res)
        logger.info(f"Job {job_id} finished successfully!")

    except Exception as e:
        logger.error(f"Job {job_id} failed: {str(e)}", exc_info=True)
        job_store.fail_job(job_id, str(e))


@app.get("/api/health")
def health_check():
    """Returns system status including Ollama, FFmpeg, and Manim checks."""
    import shutil
    import requests

    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        try:
            import imageio_ffmpeg
            exe = imageio_ffmpeg.get_ffmpeg_exe()
            if exe and Path(exe).exists():
                ffmpeg_bin = exe
        except Exception:
            pass
    ffmpeg_available = bool(ffmpeg_bin)

    manim_available = bool(shutil.which("manim"))
    ollama_available = False

    ollama_host = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    try:
        r = requests.get(f"{ollama_host}/api/tags", timeout=3)
        r = requests.get(f"{ollama_host}/api/tags", timeout=8)
        ollama_available = (r.status_code == 200)
    except Exception:
        pass

    return {
        "status": "online",
        "ffmpeg_installed": ffmpeg_available,
        "manim_installed": manim_available,
        "ollama_running": ollama_available,
    }


@app.post("/api/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    """Handles PDF file uploads and saves to raw_uploads directory."""
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    upload_dir = Path(__file__).resolve().parent / "storage" / "raw_uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    file_path = upload_dir / f"{uuid.uuid4().hex[:8]}_{file.filename}"
    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)

    logger.info(f"Saved uploaded PDF: {file_path.name}")
    return {
        "status": "success",
        "filename": file_path.name,
        "path": str(file_path),
        "size_bytes": len(contents),
    }


@app.post("/api/generate")
def start_generation(req: GenerateRequest, background_tasks: BackgroundTasks):
    """Initializes a new video generation job and returns the job ID."""
    if not req.topic.strip():
        raise HTTPException(status_code=400, detail="Topic is required.")

    job_id = f"job_{uuid.uuid4().hex[:10]}"

    pdf_full_path = None
    if req.pdf_filename:
        upload_dir = Path(__file__).resolve().parent / "storage" / "raw_uploads"
        candidate = upload_dir / req.pdf_filename
        if candidate.exists():
            pdf_full_path = str(candidate)

    job_store.create_job(job_id, req.topic)

    # Run in separate thread to prevent blocking FastAPI async event loop
    thread = threading.Thread(
        target=_run_pipeline_background,
        args=(job_id, req, pdf_full_path),
        daemon=True,
    )
    thread.start()

    return {"status": "started", "job_id": job_id}


@app.get("/api/status/{job_id}")
def get_job_status(job_id: str):
    """Polls real-time progress of a video generation task."""
    job = job_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return job


@app.api_route("/api/video/{identifier}", methods=["GET", "HEAD"])
def get_video_file(identifier: str):
    """Serves the generated MP4 video file with streaming headers.
    Supports lookup by job_id, session_id, or video filename."""
    video_path = None

    # 1. Try finding by job_id in job_store
    job = job_store.get_job(identifier)
    if job and job.get("result") and job["result"].get("video_path"):
        p = Path(job["result"]["video_path"])
        if p.exists():
            video_path = p

    # 2. Try finding by session_id in jobs
    if not video_path:
        for j in job_store._cache.values():
            res = j.get("result")
            if res and res.get("session_id") == identifier:
                p = Path(res.get("video_path", ""))
                if p.exists():
                    video_path = p
                    break

    # 3. Try finding any mp4 in storage/output containing identifier
    if not video_path:
        output_dir = Path(__file__).resolve().parent / "storage" / "output"
        for candidate in output_dir.glob("*.mp4"):
            if identifier in candidate.name:
                video_path = candidate
                break

    # 4. Fallback to latest generated video if exists
    if not video_path:
        output_dir = Path(__file__).resolve().parent / "storage" / "output"
        mp4s = sorted(output_dir.glob("*.mp4"), key=lambda f: f.stat().st_mtime, reverse=True)
        if mp4s:
            video_path = mp4s[0]

    if not video_path or not video_path.exists():
        raise HTTPException(status_code=404, detail="Video file not found on disk.")

    return FileResponse(
        path=str(video_path),
        media_type="video/mp4",
        filename=video_path.name,
    )


@app.get("/api/report/{identifier}")
def get_quality_report(identifier: str):
    """Returns the full quality and hallucination report JSON by job_id or session_id."""
    job = job_store.get_job(identifier)
    if job and job.get("result"):
        return job["result"].get("quality_report", {})

    for j in job_store._cache.values():
        res = j.get("result")
        if res and res.get("session_id") == identifier:
            return res.get("quality_report", {})

    # Try loading from storage/eval by identifier
    eval_dir = Path(__file__).resolve().parent / "storage" / "eval"
    for candidate in eval_dir.glob(f"*{identifier}*.json"):
        try:
            with open(candidate, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass

    raise HTTPException(status_code=404, detail="Report not ready or not found.")


@app.get("/api/jobs")
def list_all_jobs():
    """Returns all persistent jobs plus any standalone CLI-rendered MP4s in storage/output."""
    jobs = job_store.list_jobs()
    known_videos = set()
    for j in jobs:
        res = j.get("result") or {}
        if res.get("video_path"):
            known_videos.add(Path(res["video_path"]).name)

    output_dir = Path(__file__).resolve().parent / "storage" / "output"
    eval_dir = Path(__file__).resolve().parent / "storage" / "eval"
    if output_dir.exists():
        for mp4 in sorted(output_dir.glob("*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True):
            if mp4.name in known_videos:
                continue
            # Extract run_<ts> session id if present
            stem = mp4.stem
            session_id = stem
            if "_run_" in stem:
                session_id = "run_" + stem.split("_run_")[-1]
            script_candidate = output_dir / f"{session_id}_script.json"
            report_data = None
            report_path = ""
            for rc in eval_dir.glob(f"*{session_id}*.json"):
                try:
                    with open(rc, "r", encoding="utf-8") as f:
                        report_data = json.load(f)
                    report_path = str(rc)
                    break
                except Exception:
                    pass

            topic = (report_data or {}).get("topic") or stem.replace(f"_{session_id}", "").replace("_", " ").strip() or mp4.stem
            mtime = mp4.stat().st_mtime
            jobs.append({
                "job_id": session_id,
                "topic": topic,
                "status": "completed",
                "progress": 1.0,
                "message": "Video generation complete!",
                "created_at": mtime,
                "updated_at": mtime,
                "error": None,
                "result": {
                    "status": "success",
                    "session_id": session_id,
                    "topic": topic,
                    "video_path": str(mp4),
                    "script_path": str(script_candidate) if script_candidate.exists() else "",
                    "quality_report_path": report_path,
                    "quality_report": report_data,
                    "duration_seconds": 0,
                },
            })

    jobs.sort(key=lambda x: x.get("created_at") or 0, reverse=True)
    return {"jobs": jobs}


@app.delete("/api/jobs/{job_id}")
def delete_job_entry(job_id: str):
    """Deletes a job from history."""
    deleted = job_store.delete_job(job_id)
    if not deleted:
        # Also allow removing standalone CLI output mp4 by session_id
        output_dir = Path(__file__).resolve().parent / "storage" / "output"
        for mp4 in output_dir.glob(f"*{job_id}*.mp4"):
            mp4.unlink(missing_ok=True)
            deleted = True
    if not deleted:
        raise HTTPException(status_code=404, detail="Job not found.")
    return {"status": "deleted", "job_id": job_id}


@app.get("/api/script/{identifier}")
def get_generated_script(identifier: str):
    """Returns the generated VideoScript JSON by job_id or session_id."""
    job = job_store.get_job(identifier)
    script_path = None
    if job and job.get("result") and job["result"].get("script_path"):
        p = Path(job["result"]["script_path"])
        if p.exists():
            script_path = p

    if not script_path:
        for j in job_store._cache.values():
            res = j.get("result") or {}
            if res.get("session_id") == identifier and res.get("script_path"):
                p = Path(res["script_path"])
                if p.exists():
                    script_path = p
                    break

    if not script_path:
        output_dir = Path(__file__).resolve().parent / "storage" / "output"
        candidate = output_dir / f"{identifier}_script.json"
        if candidate.exists():
            script_path = candidate
        else:
            matches = list(output_dir.glob(f"*{identifier}*_script.json"))
            if matches:
                script_path = matches[0]

    if not script_path or not script_path.exists():
        raise HTTPException(status_code=404, detail="Script JSON not found.")

    with open(script_path, "r", encoding="utf-8") as f:
        return json.load(f)


class ConfigUpdateRequest(BaseModel):
    llm_model: Optional[str] = None
    timeout_seconds: Optional[int] = None
    tts_voice_en: Optional[str] = None
    tts_voice_hi: Optional[str] = None
    subtitles_enabled: Optional[bool] = None
    quality_flag: Optional[str] = None


@app.get("/api/avatars")
def get_available_avatars():
    """Returns all available AI instructor avatars."""
    return {"avatars": list_avatars()}


@app.get("/api/avatars/{avatar_id}/image")
def get_avatar_image(avatar_id: str):
    """Serves the instructor avatar portrait PNG."""
    meta = get_avatar(avatar_id)
    img_path = Path(meta["image_path"])
    if not img_path.exists():
        raise HTTPException(status_code=404, detail="Avatar image not found.")
    return FileResponse(path=str(img_path), media_type="image/png")


@app.api_route("/api/thumbnail/{identifier}", methods=["GET", "HEAD"])
def get_video_thumbnail(identifier: str):
    """Serves (or generates on demand) the studio thumbnail with instructor avatar."""
    job = job_store.get_job(identifier)
    res = (job or {}).get("result") or {}
    if not res:
        for j in job_store._cache.values():
            jr = j.get("result") or {}
            if jr.get("session_id") == identifier:
                job = j
                res = jr
                break

    thumb_path = Path(res["thumbnail_path"]) if res.get("thumbnail_path") else None
    if thumb_path and thumb_path.exists():
        return FileResponse(path=str(thumb_path), media_type="image/png")

    output_dir = Path(__file__).resolve().parent / "storage" / "output"
    session_id = res.get("session_id") or identifier
    candidate = output_dir / f"{session_id}_thumb.png"
    if candidate.exists():
        return FileResponse(path=str(candidate), media_type="image/png")

    # Auto-generate thumbnail on the fly for older renders
    topic = (job or {}).get("topic") or res.get("topic") or identifier.replace("_", " ")
    qr = res.get("quality_report") or {}
    avatar_id = res.get("avatar_id") or "aria"
    scenes_count = qr.get("total_scenes") or 4
    language = qr.get("language") or "en"
    generate_video_thumbnail(
        topic=topic,
        output_png=candidate,
        avatar_id=avatar_id,
        scenes_count=scenes_count,
        language=language,
    )
    return FileResponse(path=str(candidate), media_type="image/png")


@app.get("/api/config")
def get_runtime_config():
    """Returns runtime pipeline configuration, installed Ollama models, and storage usage."""
    import requests

    cfg_path = Path(__file__).resolve().parent / "config.yaml"
    cfg: Dict[str, Any] = {}
    if cfg_path.exists():
        with open(cfg_path, "r", encoding="utf-8") as f:
            cfg = yaml.safe_load(f) or {}

    ollama_host = os.getenv("OLLAMA_HOST", cfg.get("llm", {}).get("host", "http://localhost:11434"))
    installed_models: List[Dict[str, Any]] = []
    try:
        r = requests.get(f"{ollama_host}/api/tags", timeout=5)
        if r.status_code == 200:
            installed_models = [
                {
                    "name": m.get("name"),
                    "size_gb": round((m.get("size") or 0) / (1024 ** 3), 2),
                }
                for m in r.json().get("models", [])
            ]
    except Exception:
        pass

    storage_root = Path(__file__).resolve().parent / "storage"
    total_bytes = 0
    temp_files = 0
    output_videos = 0
    if storage_root.exists():
        for p in storage_root.rglob("*"):
            if p.is_file():
                total_bytes += p.stat().st_size
                if p.parent.name in ("audio", "scenes", "subtitles"):
                    temp_files += 1
                elif p.parent.name == "output" and p.suffix.lower() == ".mp4":
                    output_videos += 1

    return {
        "config": cfg,
        "installed_models": installed_models,
        "storage": {
            "total_mb": round(total_bytes / (1024 ** 2), 2),
            "temp_files": temp_files,
            "output_videos": output_videos,
        },
    }


@app.post("/api/config")
def update_runtime_config(update: ConfigUpdateRequest):
    """Persists editable pipeline settings to config.yaml."""
    cfg_path = Path(__file__).resolve().parent / "config.yaml"
    cfg: Dict[str, Any] = {}
    if cfg_path.exists():
        with open(cfg_path, "r", encoding="utf-8") as f:
            cfg = yaml.safe_load(f) or {}

    cfg.setdefault("llm", {})
    cfg.setdefault("tts", {}).setdefault("voices", {})
    cfg.setdefault("subtitles", {})
    cfg.setdefault("animation", {})

    if update.llm_model:
        cfg["llm"]["model"] = update.llm_model.strip()
    if update.timeout_seconds is not None and update.timeout_seconds >= 30:
        cfg["llm"]["timeout_seconds"] = int(update.timeout_seconds)
    if update.tts_voice_en:
        cfg["tts"]["voices"]["en"] = update.tts_voice_en.strip()
    if update.tts_voice_hi:
        cfg["tts"]["voices"]["hi"] = update.tts_voice_hi.strip()
    if update.subtitles_enabled is not None:
        cfg["subtitles"]["enabled"] = bool(update.subtitles_enabled)
    if update.quality_flag in ("-ql", "-qm", "-qh"):
        cfg["animation"]["quality_flag"] = update.quality_flag

    with open(cfg_path, "w", encoding="utf-8") as f:
        yaml.safe_dump(cfg, f, sort_keys=False, allow_unicode=True)

    return {"status": "saved", "config": cfg}


@app.post("/api/cleanup")
def cleanup_storage(max_age_hours: int = 48):
    """Cleans up temporary audio, scenes, and subtitles older than max_age_hours."""
    storage_root = Path(__file__).resolve().parent / "storage"
    cutoff = time.time() - (max_age_hours * 3600)
    cleaned_files = 0

    for sub_dir in ["audio", "scenes", "subtitles"]:
        folder = storage_root / sub_dir
        if folder.exists():
            for p in folder.glob("*"):
                try:
                    if p.is_file() and p.stat().st_mtime < cutoff:
                        p.unlink()
                        cleaned_files += 1
                except Exception:
                    pass

    return {"status": "success", "files_removed": cleaned_files}


# Mount production React SPA if frontend/dist exists
dist_dir = Path(__file__).resolve().parent / "frontend" / "dist"
if dist_dir.exists():
    logger.info(f"Serving built React frontend from {dist_dir}")
    assets_dir = dist_dir / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target_file = dist_dir / full_path
        if full_path and target_file.is_file():
            return FileResponse(target_file)
        return FileResponse(
            dist_dir / "index.html",
            headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
        )


if __name__ == "__main__":
    import uvicorn
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8000))
    reload_flag = os.getenv("DEV_MODE", "false").lower() in ("true", "1")
    logger.info(f"Starting server on http://{host}:{port} (reload={reload_flag})")
    uvicorn.run("server:app", host=host, port=port, reload=reload_flag)
