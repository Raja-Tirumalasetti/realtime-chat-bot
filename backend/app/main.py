from fastapi import FastAPI, Depends, HTTPException, status, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from pathlib import Path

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
    cleanup_old_messages
)
from .auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)
from .graph import langgraph_engine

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

class ChatRequestSchema(BaseModel):
    thread_id: str
    message: str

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
        "user": {"id": user["id"], "username": user["username"], "full_name": user["full_name"]},
        "access_token": token,
        "token_type": "bearer",
        "default_thread_id": threads[0]["id"]
    }

@app.get("/api/auth/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": {"id": user["id"], "username": user["username"], "full_name": user["full_name"]}}

@app.get("/api/threads")
def list_threads(user: Dict[str, Any] = Depends(get_current_user)):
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
    messages = get_thread_messages(thread_id, user["id"])
    return {"messages": messages}

@app.post("/api/chat")
async def chat_endpoint(data: ChatRequestSchema, user: Dict[str, Any] = Depends(get_current_user)):
    response_msg = await langgraph_engine.process_user_message(
        user_id=user["id"],
        thread_id=data.thread_id,
        user_message=data.message
    )
    return {"message": response_msg}

@app.post("/api/feedback")
async def handle_feedback(data: FeedbackSchema, user: Dict[str, Any] = Depends(get_current_user)):
    record_feedback(data.message_id, data.thread_id, user["id"], data.rating)
    
    if data.rating == "thumbs_down" and data.user_prompt:
        # Re-run query for user with instruction to change output
        retry_msg = await langgraph_engine.process_user_message(
            user_id=user["id"],
            thread_id=data.thread_id,
            user_message=data.user_prompt,
            retry_prompt=data.user_prompt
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
