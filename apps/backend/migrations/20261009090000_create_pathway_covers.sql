-- Uploaded pathway cover images, stored in Postgres and served by the API.
--
-- A table of its own rather than a BYTEA column on `pathways`: every list
-- query selects from `pathways`, and a column there would put up to 2 MB per
-- row one careless `SELECT *` away from the card grid. Here the bytes are read
-- by exactly one handler, `get_pathway_cover`.
--
-- `pathways.cover_url` stays the single thing the frontend reads. The upload
-- handler points it at `/pathway-covers/<slug>?v=<updated_at millis>` in the
-- same transaction as the write here, so the version changes on every upload
-- and the image can be cached as immutable.
CREATE TABLE pathway_covers (
    -- ON UPDATE CASCADE because the slug is the pathway's primary key and a
    -- rename is a PK update; ON DELETE CASCADE because a cover means nothing
    -- without its pathway.
    slug VARCHAR(60) PRIMARY KEY
        REFERENCES pathways(slug) ON UPDATE CASCADE ON DELETE CASCADE,

    -- The type the handler identified from the file's first bytes, never the
    -- client's declared one, and served back as Content-Type. No SVG: an SVG
    -- served from our own origin can carry script, and these four cover every
    -- photo or illustration an admin will upload.
    content_type TEXT NOT NULL,

    bytes BYTEA NOT NULL,

    -- The handler versions `cover_url` from this, so it moves on every upload.
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pathway_covers_content_type_valid CHECK (
        content_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
    -- 2 MiB, the route's body limit (`MAX_COVER_BYTES`). Here as well so every
    -- writer is covered, not only the one handler.
    CONSTRAINT pathway_covers_bytes_bounded CHECK (
        octet_length(bytes) > 0 AND octet_length(bytes) <= 2097152)
);
