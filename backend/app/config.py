import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent.parent / ".env")

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings:
    PROJECT_NAME: str = "AI Personal Assistant Chatbot"
    SECRET_KEY: str = os.getenv("JWT_SECRET", "change-this-secret-key")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "")
    PRIMARY_MODEL: str = "google/gemini-2.0-flash-001"
    FALLBACK_MODEL: str = "openai/gpt-4o-mini"
    
    DB_PATH: str = str(BASE_DIR.parent / "app_database.db")
    PERSONAL_DATA_PATH: str = str(BASE_DIR.parent / "personal_data.json")
    
    RATE_LIMIT_PER_MINUTE: int = 10
    MAX_HISTORY_DAYS: int = 10

settings = Settings()
