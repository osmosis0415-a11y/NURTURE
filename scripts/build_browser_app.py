"""
Build the full NURTURE Python app as a static, server-free web page.

It writes site/app/index.html, which uses stlite (Streamlit + Pyodide) to run the
real `nurture` package and the Streamlit dashboard entirely inside the visitor's
browser. Business data is stored in the browser (IndexedDB) on that device only.

Usage:
    python scripts/build_browser_app.py            # writes site/app/index.html
    python scripts/build_browser_app.py --pyodide-url http://localhost:8000/pyodide/pyodide.mjs
"""

from __future__ import annotations

import argparse
import json
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "nurture"
OUT = ROOT / "site" / "app" / "index.html"

STLITE_VERSION = "1.14.0"
STLITE_CDN = f"https://cdn.jsdelivr.net/npm/@stlite/browser@{STLITE_VERSION}/build"

# Server-only modules (FastAPI, APScheduler, CLI) are not needed in the browser.
EXCLUDE = {"api", "cli.py", "scheduler.py"}

# Pure-Python packages fetched by micropip; pandas/pydantic come prebuilt with Pyodide.
REQUIREMENTS = ["pydantic-settings", "python-dotenv"]
PREBUILT: list[str] = []  # sqlite3 is part of the Pyodide stdlib


def collect_files() -> dict[str, str]:
    files: dict[str, str] = {}
    for path in sorted(SRC.rglob("*.py")):
        rel = path.relative_to(SRC)
        if rel.parts[0] in EXCLUDE or path.name in EXCLUDE:
            continue
        files[f"src/nurture/{rel.as_posix()}"] = path.read_text(encoding="utf-8")
    files["streamlit_app.py"] = (ROOT / "streamlit_app.py").read_text(encoding="utf-8")
    return files


def streamlit_config() -> dict[str, object]:
    cfg_path = ROOT / ".streamlit" / "config.toml"
    cfg = tomllib.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    flat: dict[str, object] = {}
    for section in ("theme",):
        for key, value in cfg.get(section, {}).items():
            flat[f"{section}.{key}"] = value
    flat["client.toolbarMode"] = "viewer"
    return flat


def js_literal(value: object) -> str:
    # Safe to embed inside <script>: stop "</script>" and HTML comment openers breaking out.
    return json.dumps(value, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\!--")


def build(pyodide_url: str | None) -> str:
    options: dict[str, object] = {
        "entrypoint": "streamlit_app.py",
        "requirements": REQUIREMENTS,
        "prebuiltPackageNames": PREBUILT,
        "idbfsMountpoints": ["/mnt"],
        "env": {
            "DATABASE_PATH": "/mnt/nurture/nurture.db",
            "OUTPUTS_DIR": "/tmp/nurture_outputs",
            "LLM_PROVIDER": "demo",
        },
        "streamlitConfig": streamlit_config(),
    }
    if pyodide_url:
        options["pyodideUrl"] = pyodide_url

    version = (SRC / "__init__.py").read_text(encoding="utf-8").split('__version__ = "')[1].split('"')[0]

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
  <meta name="theme-color" content="#9a3412" />
  <title>NURTURE {version} — Full App (runs in your browser)</title>
  <link rel="manifest" href="../manifest.json" />
  <link rel="stylesheet" href="{STLITE_CDN}/stlite.css" />
  <style>
    html, body {{ margin: 0; background: #fffdf9; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }}
    #boot {{ position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center;
             justify-content: center; gap: 14px; padding: 24px; text-align: center; color: #1c1917;
             background: #fffdf9; z-index: 10; }}
    #boot h1 {{ font-size: 1.35rem; margin: 0; color: #9a3412; }}
    #boot p {{ margin: 0; max-width: 420px; line-height: 1.5; color: #57534e; font-size: 0.95rem; }}
    #boot .bar {{ width: min(320px, 80vw); height: 6px; border-radius: 3px; background: #f5f5f4; overflow: hidden; }}
    #boot .bar span {{ display: block; height: 100%; width: 35%; background: #9a3412; border-radius: 3px;
                       animation: slide 1.3s ease-in-out infinite; }}
    #boot a {{ color: #9a3412; }}
    @keyframes slide {{ 0% {{ transform: translateX(-100%); }} 100% {{ transform: translateX(300%); }} }}
  </style>
</head>
<body>
  <div id="boot" role="status" aria-live="polite">
    <h1>🌱 Starting NURTURE…</h1>
    <div class="bar"><span></span></div>
    <p id="bootMsg">The full app runs entirely in your browser. The first visit downloads about 30&nbsp;MB
       and can take 20–60 seconds on mobile data; later visits open faster.</p>
    <p><a href="../">← Back to the quick tools page</a></p>
  </div>
  <div id="root"></div>
  <script type="module">
    import {{ mount }} from "{STLITE_CDN}/stlite.js";
    const files = {js_literal(collect_files())};
    const options = {js_literal(options)};
    const hideBoot = () => {{ const b = document.getElementById("boot"); if (b) b.remove(); }};
    // Hide the boot screen once Streamlit has drawn its first element.
    const observer = new MutationObserver(() => {{
      if (document.querySelector('[data-testid="stApp"], .stApp')) {{ hideBoot(); observer.disconnect(); }}
    }});
    observer.observe(document.getElementById("root"), {{ childList: true, subtree: true }});
    try {{
      mount({{ ...options, files }}, document.getElementById("root"));
    }} catch (err) {{
      document.getElementById("bootMsg").textContent = "Could not start the app: " + err;
    }}
  </script>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    parser.add_argument("--pyodide-url", default=None, help="Override Pyodide URL (for offline testing).")
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    html = build(args.pyodide_url)
    args.out.write_text(html, encoding="utf-8")
    print(f"Wrote {args.out} ({len(html) / 1024:.0f} KB, {len(collect_files())} Python files)")


if __name__ == "__main__":
    main()
