from __future__ import annotations

import json
import re
import sys
from typing import Any, TypeVar
from urllib.parse import urlencode

from pydantic import BaseModel

from nurture.config import settings

T = TypeVar("T", bound=BaseModel)


class LLMError(RuntimeError):
    """Raised when an external or local LLM call fails or returns invalid structured JSON."""


def _extract_json_block(raw_text: str) -> str:
    text = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\}|\[.*\])\s*```", text, re.DOTALL)
    if fence_match:
        return fence_match.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]
    return text


IS_BROWSER = sys.platform == "emscripten"


def _post_json(
    url: str,
    payload: dict[str, Any],
    headers: dict[str, str] | None = None,
    params: dict[str, str] | None = None,
    timeout: float = 60.0,
) -> dict[str, Any]:
    """POST JSON and return the parsed JSON reply.

    On a normal Python install this uses httpx. Inside the browser build of the app
    (Pyodide / stlite, sys.platform == "emscripten") httpx cannot open sockets, so the
    request goes through the browser's own XMLHttpRequest instead (synchronous calls
    are allowed because stlite runs Python inside a Web Worker).
    """
    if params:
        url = f"{url}{'&' if '?' in url else '?'}{urlencode(params)}"
    body = json.dumps(payload)
    all_headers = {"Content-Type": "application/json", **(headers or {})}

    if IS_BROWSER:
        from js import XMLHttpRequest  # type: ignore[import-not-found]

        xhr = XMLHttpRequest.new()
        xhr.open("POST", url, False)
        for key, value in all_headers.items():
            xhr.setRequestHeader(key, value)
        xhr.send(body)
        if xhr.status == 0:
            raise LLMError(
                "Browser blocked the request (network error or CORS). "
                "Check your internet connection and API key."
            )
        if not 200 <= xhr.status < 300:
            raise LLMError(f"HTTP {xhr.status}: {str(xhr.responseText)[:300]}")
        return json.loads(str(xhr.responseText))

    import httpx

    with httpx.Client(timeout=timeout) as client:
        resp = client.post(url, content=body, headers=all_headers)
        resp.raise_for_status()
        return resp.json()


class LLMClient:
    """
    Zero-cost-first pluggable LLM client supporting:
    - demo:   Built-in Smart Hospitality Engine ($0, offline, zero setup)
    - ollama: 100% Free local LLM via Ollama (http://localhost:11434)
    - gemini: Google Gemini Free Tier REST API
    - groq:   Groq Free Tier OpenAI-compatible API
    - openai: OpenAI Chat Completions API (optional)
    """

    def __init__(self, provider: str | None = None) -> None:
        self.provider = (provider or settings.llm_provider or "demo").lower()

    @property
    def is_live_llm(self) -> bool:
        if self.provider == "ollama":
            return True
        if self.provider == "gemini" and settings.gemini_api_key:
            return True
        if self.provider == "groq" and settings.groq_api_key:
            return True
        if self.provider == "openai" and settings.openai_api_key:
            return True
        return False

    def effective_provider(self) -> str:
        if self.provider == "ollama":
            return f"ollama local ({settings.ollama_model}) — $0 Free"
        if self.provider == "gemini" and settings.gemini_api_key:
            return f"gemini ({settings.gemini_model}) — Free Tier"
        if self.provider == "groq" and settings.groq_api_key:
            return f"groq ({settings.groq_model}) — Free Tier"
        if self.provider == "openai" and settings.openai_api_key:
            return f"openai ({settings.openai_model})"
        if self.provider in ("gemini", "groq", "openai"):
            return f"demo-fallback (no {self.provider.upper()}_API_KEY set)"
        return "demo (Smart Hospitality Engine — $0 Offline)"

    def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        response_model: type[T],
    ) -> T:
        if not self.is_live_llm:
            raise LLMError("Live LLM is not configured; caller should use demo engine.")

        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        full_user_prompt = (
            f"{user_prompt}\n\n"
            "Return ONLY valid JSON conforming strictly to this JSON Schema (no markdown fences, no commentary):\n"
            f"{schema_json}"
        )

        if self.provider == "ollama":
            raw = self._call_ollama(system_prompt, full_user_prompt)
        elif self.provider == "gemini":
            raw = self._call_gemini(system_prompt, full_user_prompt)
        elif self.provider == "groq":
            raw = self._call_openai_compatible(
                url="https://api.groq.com/openai/v1/chat/completions",
                api_key=settings.groq_api_key,
                model=settings.groq_model,
                system_prompt=system_prompt,
                user_prompt=full_user_prompt,
                label="Groq",
            )
        elif self.provider == "openai":
            raw = self._call_openai_compatible(
                url="https://api.openai.com/v1/chat/completions",
                api_key=settings.openai_api_key,
                model=settings.openai_model,
                system_prompt=system_prompt,
                user_prompt=full_user_prompt,
                label="OpenAI",
            )
        else:
            raise LLMError(f"Unsupported provider: {self.provider}")

        cleaned = _extract_json_block(raw)
        try:
            return response_model.model_validate_json(cleaned)
        except Exception as exc:
            raise LLMError(f"Failed to parse structured JSON for {response_model.__name__}: {exc}") from exc

    def _call_ollama(self, system_prompt: str, user_prompt: str) -> str:
        url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
        payload = {
            "model": settings.ollama_model,
            "stream": False,
            "format": "json",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        try:
            data = _post_json(url, payload, timeout=90.0)
            return data["message"]["content"]
        except Exception as exc:
            raise LLMError(f"Local Ollama call failed (is Ollama running?): {exc}") from exc

    def _call_gemini(self, system_prompt: str, user_prompt: str) -> str:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_model}:generateContent"
        )
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.7,
                "responseMimeType": "application/json",
            },
        }
        try:
            data = _post_json(url, payload, params={"key": settings.gemini_api_key})
            return data["candidates"][0]["content"]["parts"][0]["text"]
        except Exception as exc:
            raise LLMError(f"Gemini API call failed: {exc}") from exc

    def _call_openai_compatible(
        self,
        url: str,
        api_key: str,
        model: str,
        system_prompt: str,
        user_prompt: str,
        label: str,
    ) -> str:
        headers = {"Authorization": f"Bearer {api_key}"}
        payload = {
            "model": model,
            "temperature": 0.7,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        try:
            data = _post_json(url, payload, headers=headers)
            return data["choices"][0]["message"]["content"]
        except Exception as exc:
            raise LLMError(f"{label} API call failed: {exc}") from exc
