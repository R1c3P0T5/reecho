-- What a request with an Idempotency-Key created, so that a retry creates nothing.
CREATE TABLE idempotency_keys (
    user_id      TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    agent_id     TEXT    REFERENCES agents (id) ON DELETE CASCADE,
    key          TEXT    NOT NULL,
    content_hash BLOB    NOT NULL,
    object_id    TEXT    NOT NULL,
    at           INTEGER NOT NULL
) STRICT;

CREATE UNIQUE INDEX idempotency_keys_actor ON idempotency_keys (user_id, coalesce(agent_id, ''), key);
CREATE INDEX idempotency_keys_at ON idempotency_keys (at);
