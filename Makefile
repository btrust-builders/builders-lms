SHELL := /bin/zsh
export PATH := $(HOME)/.nvm/versions/node/$(shell ls $(HOME)/.nvm/versions/node/ | tail -1)/bin:$(PATH)

# Environment: local (default), staging, prod
ENV ?= local

# Map ENV to env file suffix
ifeq ($(ENV),prod)
  ENV_SUFFIX := production
else ifeq ($(ENV),production)
  ENV_SUFFIX := production
else ifeq ($(ENV),staging)
  ENV_SUFFIX := staging
else
  ENV_SUFFIX := local
endif

# Docker Compose file selection
COMPOSE_BASE := docker-compose.yml
ifeq ($(ENV_SUFFIX),staging)
  COMPOSE_FILES := -f $(COMPOSE_BASE) -f docker-compose.staging.yml
else ifeq ($(ENV_SUFFIX),production)
  COMPOSE_FILES := -f $(COMPOSE_BASE) -f docker-compose.prod.yml
else
  COMPOSE_FILES := -f $(COMPOSE_BASE)
endif

.PHONY: dev dev-api dev-web dev-down build build-api build-web install clean \
        infra infra-down migrate generate-types check lint test help env \
        up up-down up-logs docker-dev docker-dev-down docker-dev-logs \
        pg-start pg-stop db-create db-drop start sqlx-prepare routes

## —— Development ——————————————————————————————————————————————

start: pg-start db-create dev ## Start Postgres, create DB, start dev servers

dev: env ## Start API and web dev servers in parallel
	$(MAKE) -j2 dev-api dev-web

dev-api: ## Start Rust API with auto-reload
	cd apps/backend && set -a && . ./.env.$(ENV_SUFFIX) && set +a && cargo watch -x run

dev-web: ## Start Next.js dev server
	cd apps/frontend && cp .env.$(ENV_SUFFIX) .env && pnpm dev

dev-down: ## Stop native dev servers (cargo-watch + next dev)
	-pkill -f "cargo watch" 2>/dev/null
	-pkill -f "cargo-watch" 2>/dev/null
	-pkill -f "next dev" 2>/dev/null
	-pkill -f "target/debug/api" 2>/dev/null
	@echo "Dev servers stopped"

## —— Build ————————————————————————————————————————————————————

build: build-api build-web ## Build everything for production

build-api: ## Build Rust API in release mode
	cd apps/backend && cargo build --release

build-web: ## Build Next.js for production
	cd apps/frontend && cp .env.$(ENV_SUFFIX) .env && pnpm build

## —— Install & Setup ——————————————————————————————————————————

install: ## Install all dependencies
	cd apps/frontend && pnpm install
	cd apps/backend && cargo fetch

setup: install infra migrate ## Full project setup (install deps, start infra, run migrations)

## —— Infrastructure ———————————————————————————————————————————

infra: ## Start Postgres via Docker (no app containers)
	docker compose $(COMPOSE_FILES) up -d

infra-down: ## Stop infrastructure containers
	docker compose $(COMPOSE_FILES) down

infra-logs: ## Tail infrastructure logs
	docker compose $(COMPOSE_FILES) logs -f

## —— Docker Dev (Hot Reload) ——————————————————————————————————

docker-dev: ## Start full stack in Docker with hot reload (source mounted)
	docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile full up -d --build

docker-dev-down: ## Stop Docker dev containers
	docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile full down

docker-dev-logs: ## Tail Docker dev logs
	docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile full logs -f

## —— Full Stack (Production Build) ————————————————————————————

up: ## Build and start full stack in Docker (production images)
	docker compose $(COMPOSE_FILES) --profile full up -d --build

up-down: ## Stop full stack containers
	docker compose $(COMPOSE_FILES) --profile full down

up-logs: ## Tail full stack logs
	docker compose $(COMPOSE_FILES) --profile full logs -f

## —— Postgres —————————————————————————————————————————————————

pg-start: ## Start Postgres container
	docker compose $(COMPOSE_FILES) up -d db
	@echo "Waiting for Postgres to be healthy..."
	@until docker compose $(COMPOSE_FILES) exec db pg_isready -U postgres > /dev/null 2>&1; do sleep 1; done
	@echo "Postgres is ready"

pg-stop: ## Stop Postgres container
	docker compose $(COMPOSE_FILES) stop db

## —— Database —————————————————————————————————————————————————

db-create: ## Create the application database
	@set -a && . ./apps/backend/.env.$(ENV_SUFFIX) && set +a && \
		DB_NAME=$$(echo $$DATABASE_URL | sed 's|.*/||') && \
		DB_USER=$$(echo $$DATABASE_URL | sed 's|.*://||' | sed 's|:.*||') && \
		docker compose $(COMPOSE_FILES) exec db psql -U $$DB_USER -c "CREATE DATABASE $$DB_NAME;" 2>/dev/null && \
		echo "Database '$$DB_NAME' created" || echo "Database '$$DB_NAME' already exists"

db-drop: ## Drop the application database
	@set -a && . ./apps/backend/.env.$(ENV_SUFFIX) && set +a && \
		DB_NAME=$$(echo $$DATABASE_URL | sed 's|.*/||') && \
		DB_USER=$$(echo $$DATABASE_URL | sed 's|.*://||' | sed 's|:.*||') && \
		docker compose $(COMPOSE_FILES) exec db psql -U $$DB_USER -c "DROP DATABASE IF EXISTS $$DB_NAME;" && \
		echo "Database '$$DB_NAME' dropped"

migrate: ## Run database migrations
	cd apps/backend && set -a && . ./.env.$(ENV_SUFFIX) && set +a && sqlx migrate run

sqlx-prepare: ## Generate sqlx offline query metadata for CI builds
	cd apps/backend && set -a && . ./.env.$(ENV_SUFFIX) && set +a && cargo sqlx prepare

migrate-create: ## Create a new migration (usage: make migrate-create name=create_users)
	cd apps/backend && sqlx migrate add $(name)

## —— Code Quality —————————————————————————————————————————————

check: ## Cargo check the Rust API
	cd apps/backend && cargo check

lint: ## Lint both API and web
	cd apps/backend && cargo clippy -- -D warnings
	cd apps/frontend && pnpm lint

fmt: ## Format code in both API and web
	cd apps/backend && cargo fmt
	cd apps/frontend && pnpm exec prettier --write "**/*.{ts,tsx,js,json,css}"

test: ## Run tests for both API and web
	cd apps/backend && cargo test
	cd apps/frontend && pnpm test

## —— Type Generation ——————————————————————————————————————————

generate-types: ## Generate TypeScript types from Rust models via ts-rs
	cd apps/backend && cargo test
	@# ts-rs writes to apps/backend/bindings/; this target used to claim it had
	@# copied them and had not, which cost a debugging session (lessons.md 27).
	@cp apps/backend/bindings/*.ts packages/api-types/generated/
	@echo "✓ Types generated and copied to packages/api-types/generated/"
	@echo "  New types still need an export line in generated/index.ts"

## —— Utilities ————————————————————————————————————————————————

routes: ## List frontend routes (derived from the app directory)
	@cd apps/frontend && find app -name 'page.tsx' -o -name 'route.ts' \
	  | sed -E 's|^app||; s|/page\.tsx$$||; s|/route\.ts$$|  [API]|; s|\([^)]*\)/||g; s|^$$|/|' \
	  | sort

env: ## Show current environment
	@echo "Environment: $(ENV) ($(ENV_SUFFIX))"
	@echo "API env:     apps/backend/.env.$(ENV_SUFFIX)"
	@echo "Web env:     apps/frontend/.env.$(ENV_SUFFIX)"
	@echo "Compose:     docker compose $(COMPOSE_FILES)"

clean: ## Remove build artifacts
	cd apps/backend && cargo clean
	cd apps/frontend && rm -rf .next node_modules

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'
