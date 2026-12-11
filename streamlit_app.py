"""
Nurture — Root entrypoint for free 1-click deployment on Streamlit Community Cloud
and Hugging Face Spaces (works seamlessly on mobiles and PCs).
"""

from __future__ import annotations

import sys
from pathlib import Path

SRC_DIR = Path(__file__).resolve().parent / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from nurture.app.dashboard import main

main()
