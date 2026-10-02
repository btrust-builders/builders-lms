-- Integrations: which third-party providers are connected, and a log of what
-- happened to each.
--
-- "Connected" was a boolean in the frontend's process memory
-- (apps/frontend/lib/mock/integrations.ts), lost on every restart, beside
-- invented settings and activity. This records the connection — when, and by
-- whom — and nothing else: NO third party is contacted, and no credential is
-- stored. Real OAuth per provider is its own slice, and will write its
-- imports and syncs into `integration_events`.
--
-- Hand-named so it sorts after 20261002100000; a generated timestamp would
-- sort before it.

-- ---------------------------------------------------------------------------
-- The catalogue, as data both tables reference.
--
-- A lookup table rather than a CHECK in each table: the vocabulary is written
-- once, adding a provider is one INSERT, and an unknown provider is a foreign
-- key violation the handler answers 404. The name, logo, description and
-- connect method are presentation and stay in the frontend
-- (`lib/data/integrations.ts`), keyed by the same slug.
CREATE TABLE integration_providers (
    slug VARCHAR(32) PRIMARY KEY
);

INSERT INTO integration_providers (slug) VALUES
    ('homerun'), ('discord'), ('github'), ('google-calendar'), ('google-meet'), ('zoom');

-- ---------------------------------------------------------------------------
-- A provider is connected exactly when it has a row here; disconnecting
-- deletes it. One row per provider by construction.
CREATE TABLE integration_connections (
    provider VARCHAR(32) PRIMARY KEY
        REFERENCES integration_providers(slug) ON DELETE CASCADE,
    -- SET NULL so deleting the admin keeps the connection, unattributed.
    connected_by UUID REFERENCES users(id) ON DELETE SET NULL,
    connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- What happened, newest first on the card. Only connect and disconnect
-- exist today; the CHECK widens when imports and syncs do.
CREATE TABLE integration_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider VARCHAR(32) NOT NULL
        REFERENCES integration_providers(slug) ON DELETE CASCADE,
    action VARCHAR(16) NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT integration_events_action_valid CHECK (action IN ('connected', 'disconnected'))
);

CREATE INDEX idx_integration_events_provider ON integration_events(provider, created_at DESC, id);
