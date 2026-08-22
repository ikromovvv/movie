#!/bin/sh
set -e

echo "Waiting for postgres..."
python - <<'PY'
import os
import socket
import time

host = os.environ.get("POSTGRES_HOST", "postgres")
port = int(os.environ.get("POSTGRES_PORT", "5432"))
for _ in range(60):
    try:
        socket.create_connection((host, port), timeout=2).close()
        break
    except OSError:
        time.sleep(1)
PY

python manage.py migrate --noinput
python manage.py collectstatic --noinput --clear || true

exec "$@"
