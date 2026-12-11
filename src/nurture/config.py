from __future__ import annotations

import os
import sys
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _detect_base_dir() -> Path:
    repo_candidate = Path(__file__).resolve().parent.parent.parent
    if (repo_candidate / "pyproject.toml").exists():
        return repo_candidate
    return Path.cwd()


BASE_DIR = _detect_base_dir()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    llm_provider: str = "demo"  # demo | ollama | gemini | groq | openai
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    database_path: str = str(BASE_DIR / "data" / "nurture.db")
    outputs_dir: str = str(BASE_DIR / "outputs")
    public_cloud_mode: bool = False
    enable_scheduler: bool = True
    api_host: str = "127.0.0.1"
    api_port: int = 8000

    def is_browser(self) -> bool:
        """True when running fully inside a web browser (stlite / Pyodide on GitHub Pages)."""
        return sys.platform == "emscripten"

    def is_public_cloud(self) -> bool:
        if self.public_cloud_mode:
            return True
        cloud_markers = (
            "STREAMLIT_SHARING_MODE",
            "STREAMLIT_CLOUD",
            "SPACE_ID",
            "RENDER",
        )
        return any(os.environ.get(var) for var in cloud_markers)

    def resolved_db_path(self) -> Path:
        p = Path(self.database_path)
        if not p.is_absolute():
            p = BASE_DIR / p
        p.parent.mkdir(parents=True, exist_ok=True)
        return p

    def resolved_outputs_dir(self) -> Path:
        p = Path(self.outputs_dir)
        if not p.is_absolute():
            p = BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p


settings = Settings()
