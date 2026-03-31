CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    roles TEXT[] NOT NULL DEFAULT '{student}',
    password_reset_token_hash VARCHAR(64),
    password_reset_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_roles_not_empty CHECK (cardinality(roles) > 0),
    CONSTRAINT users_roles_valid CHECK (roles <@ ARRAY['student','instructor','admin'])
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_password_reset_token_hash ON users(password_reset_token_hash)
    WHERE password_reset_token_hash IS NOT NULL;
