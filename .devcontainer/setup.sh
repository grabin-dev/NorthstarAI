#!/bin/bash
set -e

echo "=== Finance Planner — Dev Container Setup ==="

# Install dependencies
echo "Installing dependencies..."
pnpm install

# Install lefthook hooks
echo "Setting up git hooks..."
pnpm lefthook install

# Copy .env.example to .env.local if it doesn't exist
if [ ! -f .env.local ]; then
    echo "Creating .env.local from .env.example..."
    cp .env.example .env.local
    # Patch URLs to point to docker-compose service names
    sed -i 's|localhost:5432|db:5432|g' .env.local
    sed -i 's|localhost:9000|minio:9000|g' .env.local
    sed -i 's|localhost:8080|mem0:8080|g' .env.local
    echo ""
    echo "  !! Edit .env.local with your Clerk + LiteLLM keys !!"
    echo ""
fi

# Create Minio bucket
echo "Creating Minio bucket..."
for i in {1..10}; do
    if curl -sf http://minio:9000/minio/health/live > /dev/null 2>&1; then
        break
    fi
    echo "  Waiting for Minio... ($i)"
    sleep 2
done
# Use mc (Minio client) if available, otherwise skip
if command -v mc &> /dev/null; then
    mc alias set local http://minio:9000 minioadmin minioadmin 2>/dev/null || true
    mc mb local/finance 2>/dev/null || true
fi

# Wait for Postgres and run migrations
echo "Waiting for Postgres..."
for i in {1..15}; do
    if pg_isready -h db -U dev -d finance > /dev/null 2>&1; then
        echo "  Postgres is ready."
        break
    fi
    echo "  Waiting... ($i)"
    sleep 2
done

echo "Running database migrations..."
pnpm db:migrate 2>/dev/null || echo "  (migrations skipped — generate them first with 'pnpm db:generate')"

# Verify
echo ""
echo "=== Setup Complete ==="
echo ""
echo "  Services:"
echo "    Postgres  → db:5432      (user: dev, db: finance)"
echo "    Minio     → minio:9000   (console: minio:9001)"
echo "    Qdrant    → qdrant:6333"
echo "    Mem0      → mem0:8080"
echo ""
echo "  Next steps:"
echo "    1. Edit .env.local with your Clerk + LiteLLM API keys"
echo "    2. pnpm dev              — start Next.js"
echo "    3. pnpm test             — run tests"
echo "    4. pnpm db:generate      — generate migrations"
echo "    5. pnpm db:migrate       — apply migrations"
echo ""
