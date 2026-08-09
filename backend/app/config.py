import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent.parent / ".env", override=True)

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings:
    PROJECT_NAME: str = "AI Personal Assistant Chatbot"
    SECRET_KEY: str = os.getenv("JWT_SECRET", "change-this-secret-key")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "")
    # Best Free Models on OpenRouter - Tested & Working (August 2026)
    PRIMARY_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    # PRIMARY_MODEL: str = "openai/gpt-oss-120b:free" # TESTED: WORKS
    FALLBACK_MODEL_1: str = "nvidia/nemotron-3-super-120b-a12b:free"  # Reliable fallback
    FALLBACK_MODEL_2: str = "google/gemma-4-31b-it:free"       # Gemma 4
    FALLBACK_MODEL_3: str = "inclusionai/ling-3.0-flash:free"             # Ling 3
    TERTIARY_MODEL: str = "inclusionai/ling-3.0-flash:free"         # Fast MoE fallback
    # Alias for backward compatibility
    FALLBACK_MODEL: str = "nvidia/nemotron-3-super-120b-a12b:free"
    # Optional env var to override default model
    DEFAULT_LLM_MODEL: str = os.getenv("DEFAULT_LLM_MODEL", "")
    DEFAULT_MODEL: str = DEFAULT_LLM_MODEL or PRIMARY_MODEL
    
    DB_PATH: str = str(BASE_DIR.parent / "app_database.db")
    PERSONAL_DATA_PATH: str = str(BASE_DIR.parent / "personal_data.json")
    
    RATE_LIMIT_PER_MINUTE: int = 10
    MAX_HISTORY_DAYS: int = 10

settings = Settings()
