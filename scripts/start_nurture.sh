#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "============================================================"
echo "  Nurture v1.0.0 - Free F&B & Hospitality Marketing Suite"
echo "  100% Free & Open Source - No Subscriptions Required"
echo "============================================================"

if [ ! -f ".venv/bin/python" ]; then
  echo "[1/2] First-time setup: creating local Python environment..."
  python3 -m venv .venv
  echo "[2/2] Installing Nurture package..."
  .venv/bin/pip install -e .
fi

echo "Opening Nurture in your browser (http://127.0.0.1:8501)..."
.venv/bin/nurture dashboard
