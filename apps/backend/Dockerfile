FROM rust:1.87-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Cache dependencies
COPY Cargo.toml Cargo.lock ./
COPY apps/backend/Cargo.toml ./apps/backend/Cargo.toml
RUN mkdir -p apps/backend/src && echo "fn main() {}" > apps/backend/src/main.rs && cargo build --release && rm -rf apps/backend/src

# Build actual source
COPY apps/backend/src ./apps/backend/src
COPY apps/backend/migrations ./apps/backend/migrations
COPY apps/backend/.sqlx ./apps/backend/.sqlx
RUN touch apps/backend/src/main.rs && SQLX_OFFLINE=true cargo build --release

# Runtime stage — minimal image
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/target/release/api /usr/local/bin/api

EXPOSE 3001

CMD ["api"]
