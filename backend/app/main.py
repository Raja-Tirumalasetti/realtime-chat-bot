from fastapi import FastAPI, Depends, HTTPException, status, Body, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from pathlib import Path
import uuid
import shutil
import os

from .config import settings
from .db import (
    init_db,
    create_user,
    get_user_by_username,
    create_thread,
    get_user_threads,
    delete_thread,
    get_thread_messages,
    record_feedback,
    cleanup_old_messages,
    get_user_count,
    get_all_users,
    update_last_seen,
    update_user_memory
)
from .auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)
from .graph import langgraph_engine

# Ensure uploads directory exists
UPLOADS_DIR = Path(__file__).resolve().parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title=settings.PROJECT_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()
    cleanup_old_messages(settings.MAX_HISTORY_DAYS)

# Schemas
class RegisterSchema(BaseModel):
    username: str
    password: str
    full_name: Optional[str] = ""

class LoginSchema(BaseModel):
    username: str
    password: str

class MemorySummarySchema(BaseModel):
    memory_summary: str

class AttachmentSchema(BaseModel):
    file_id: str
    filename: str
    content_type: str

class ChatRequestSchema(BaseModel):
    thread_id: str
    message: str
    attachments: Optional[List[AttachmentSchema]] = None

class FeedbackSchema(BaseModel):
    message_id: str
    thread_id: str
    rating: str # 'thumbs_up' or 'thumbs_down'
    user_prompt: Optional[str] = None

# Routes
@app.post("/api/auth/register")
def register(data: RegisterSchema):
    existing = get_user_by_username(data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")
    hashed = hash_password(data.password)
    user = create_user(data.username, hashed, data.full_name)
    token = create_access_token(user["id"], user["username"])
    # Create default first thread
    thread = create_thread(user["id"], "Welcome Conversation")
    return {
        "user": user,
        "access_token": token,
        "token_type": "bearer",
        "default_thread_id": thread["id"]
    }

@app.post("/api/auth/login")
def login(data: LoginSchema):
    user = get_user_by_username(data.username)
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    token = create_access_token(user["id"], user["username"])
    threads = get_user_threads(user["id"])
    if not threads:
        t = create_thread(user["id"], "New Conversation")
        threads = [t]
    return {
        "user": {"id": user["id"], "username": user["username"], "full_name": user["full_name"], "memory_summary": user.get("memory_summary", "")},
        "access_token": token,
        "token_type": "bearer",
        "default_thread_id": threads[0]["id"]
    }

@app.get("/api/auth/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": {"id": user["id"], "username": user["username"], "full_name": user["full_name"], "memory_summary": user.get("memory_summary", "")}}

@app.put("/api/user/memory")
def update_memory(data: MemorySummarySchema, user: Dict[str, Any] = Depends(get_current_user)):
    update_user_memory(user["id"], data.memory_summary)
    return {"status": "success", "memory_summary": data.memory_summary}

@app.get("/api/admin/users/count")
def admin_get_user_count(user: Dict[str, Any] = Depends(get_current_user)):
    if user.get("username") != "admin":
        raise HTTPException(status_code=403, detail="Forbidden")
    return {"count": get_user_count()}

@app.get("/api/admin/users")
def admin_get_users(user: Dict[str, Any] = Depends(get_current_user)):
    if user.get("username") != "admin":
        raise HTTPException(status_code=403, detail="Forbidden")
    return {"users": get_all_users(), "count": get_user_count()}

@app.get("/api/threads")
def list_threads(user: Dict[str, Any] = Depends(get_current_user)):
    update_last_seen(user["id"])
    threads = get_user_threads(user["id"])
    return {"threads": threads}

@app.post("/api/threads")
def new_thread(
    body: Dict[str, str] = Body({"title": "New Conversation"}),
    user: Dict[str, Any] = Depends(get_current_user)
):
    title = body.get("title", "New Conversation")
    thread = create_thread(user["id"], title)
    return {"thread": thread}

@app.delete("/api/threads/{thread_id}")
def remove_thread(thread_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    delete_thread(thread_id, user["id"])
    return {"status": "deleted"}

@app.get("/api/history/{thread_id}")
def get_history(thread_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    update_last_seen(user["id"])
    messages = get_thread_messages(thread_id, user["id"])
    return {"messages": messages}

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...), user: Dict[str, Any] = Depends(get_current_user)):
    file_id = str(uuid.uuid4())
    ext = file.filename.split('.')[-1] if '.' in file.filename else 'bin'
    filename_saved = f"{file_id}.{ext}"
    file_path = UPLOADS_DIR / filename_saved
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    return {
        "file_id": filename_saved,
        "filename": file.filename,
        "content_type": file.content_type
    }

@app.get("/api/uploads/{file_id}")
async def get_upload(file_id: str):
    file_path = UPLOADS_DIR / file_id
    if file_path.exists() and file_path.is_file():
        return FileResponse(file_path)
    raise HTTPException(status_code=404, detail="File not found")

from fastapi import BackgroundTasks

@app.post("/api/chat")
async def chat_endpoint(data: ChatRequestSchema, background_tasks: BackgroundTasks, user: Dict[str, Any] = Depends(get_current_user)):
    update_last_seen(user["id"])
    # Convert Pydantic model attachments to dict before passing
    attachments_dict = [att.model_dump() for att in data.attachments] if data.attachments else None
    
    response_msg = await langgraph_engine.process_user_message(
        user_id=user["id"],
        thread_id=data.thread_id,
        user_message=data.message,
        attachments=attachments_dict
    )
    
    # Schedule memory extraction in background
    background_tasks.add_task(langgraph_engine.extract_and_update_memory, user["id"], data.message)
    
    return {"message": response_msg}

@app.post("/api/feedback")
async def handle_feedback(data: FeedbackSchema, user: Dict[str, Any] = Depends(get_current_user)):
    record_feedback(data.message_id, data.thread_id, user["id"], data.rating)
    
    if data.rating == "thumbs_down" and data.user_prompt:
        retry_msg = await langgraph_engine.process_user_message(
            user_id=user["id"],
            thread_id=data.thread_id,
            user_message=data.user_prompt,
            retry_prompt=data.user_prompt,
            model=settings.FALLBACK_MODEL_1
        )
        return {"status": "regenerated", "message": retry_msg}
        
    return {"status": "saved"}

# Static Web App UI Mounting
DIST_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(DIST_DIR / "assets")), name="assets")
    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        file_path = DIST_DIR / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(DIST_DIR / "index.html")
