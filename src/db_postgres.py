"""
PostgreSQL connection helper for NovaFlow Revenue & Retention Intelligence.
Supports both psycopg (v3) and psycopg2, and loads DATABASE_URL from .env.
"""

import os
from datetime import date, datetime
from decimal import Decimal

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/novaflow_dw"


def load_dotenv(env_path=None):
    path = env_path or os.path.join(BASE_DIR, ".env")
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for raw_line in f:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


def get_database_url() -> str:
    load_dotenv()
    return os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)


def get_pg_connection():
    dsn = get_database_url()
    try:
        import psycopg  # type: ignore
        return psycopg.connect(dsn), "psycopg"
    except ImportError:
        pass

    try:
        import psycopg2  # type: ignore
        return psycopg2.connect(dsn), "psycopg2"
    except ImportError:
        raise RuntimeError(
            "No PostgreSQL Python driver found.\n"
            "Install it with:  pip install -r requirements.txt\n"
            "Then start Postgres with:  docker compose up -d   (or set DATABASE_URL in .env)"
        )


def normalize_pg_value(v):
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, (date, datetime)):
        return v.isoformat()
    return v


def query_dicts(conn, sql: str):
    with conn.cursor() as cur:
        cur.execute(sql)
        cols = [d[0] for d in cur.description]
        return [
            {col: normalize_pg_value(val) for col, val in zip(cols, row)}
            for row in cur.fetchall()
        ]
