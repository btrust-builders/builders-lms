default:
    @just --list

# Start all services for local development
dev:
    just dev-api & just dev-web & wait

# Start the Rust API with auto-reload
dev-api:
    cd apps/api && cargo watch -x run

# Start the Next.js dev server
dev-web:
    cd apps/web && pnpm dev

# Build everything for production
build:
    just build-api & just build-web & wait

build-api:
    cd apps/api && cargo build --release

build-web:
    cd apps/web && pnpm build

# Generate TypeScript types from Rust models
generate-types:
    cd apps/api && cargo test
    @echo "Types generated in packages/api-types/generated/"

# Run database migrations
migrate:
    cd apps/api && sqlx migrate run

# Start infrastructure (Postgres, Redis)
infra:
    docker compose up -d

# Stop infrastructure
infra-down:
    docker compose down
