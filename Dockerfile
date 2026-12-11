FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY pyproject.toml requirements.txt README.md LICENSE ./
COPY src/ ./src/
COPY .streamlit/ ./.streamlit/
COPY streamlit_app.py ./

RUN pip install --no-cache-dir -r requirements.txt && \
    pip install --no-cache-dir --no-deps .

EXPOSE 8501 8000

CMD ["nurture", "dashboard", "--host", "0.0.0.0", "--port", "8501", "--headless"]
