#!/bin/sh
set -e

echo "Waiting for postgres..."
until nc -z "${POSTGRES_HOST:-postgres}" "${POSTGRES_PORT:-5432}"; do
  sleep 0.5
done
echo "Postgres is up."

echo "Waiting for redis..."
until nc -z "${REDIS_HOST:-redis}" "${REDIS_PORT:-6379}"; do
  sleep 0.5
done
echo "Redis is up."

python manage.py migrate --noinput

exec daphne -b 0.0.0.0 -p 8000 config.asgi:application
