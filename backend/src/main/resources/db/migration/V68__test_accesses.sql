CREATE TABLE test_accesses (
    id UUID PRIMARY KEY,
    test_id UUID NOT NULL REFERENCES tests (id) ON DELETE CASCADE,
    public_token VARCHAR(80) UNIQUE,
    available_from TIMESTAMPTZ NOT NULL,
    available_until TIMESTAMPTZ NOT NULL
);

CREATE INDEX test_accesses_test_from_idx ON test_accesses (test_id, available_from);

ALTER TABLE test_attempts ADD COLUMN access_id UUID REFERENCES test_accesses (id) ON DELETE SET NULL;

INSERT INTO test_accesses (id, test_id, public_token, available_from, available_until)
SELECT
    gen_random_uuid(),
    t.id,
    t.public_token,
    COALESCE(
        (
            SELECT (NULLIF(tv.settings_snapshot ->> 'availableFrom', ''))::timestamptz
            FROM test_versions tv
            WHERE tv.test_id = t.id
            ORDER BY tv.version_number DESC
            LIMIT 1
        ),
        (NULLIF(t.settings ->> 'availableFrom', ''))::timestamptz,
        COALESCE(
            t.public_token_expires_at,
            (
                SELECT tv.published_at
                FROM test_versions tv
                WHERE tv.test_id = t.id
                ORDER BY tv.version_number DESC
                LIMIT 1
            ),
            t.updated_at
        ) - INTERVAL '12 hours'
    ),
    COALESCE(
        (
            SELECT (NULLIF(tv.settings_snapshot ->> 'availableUntil', ''))::timestamptz
            FROM test_versions tv
            WHERE tv.test_id = t.id
            ORDER BY tv.version_number DESC
            LIMIT 1
        ),
        (NULLIF(t.settings ->> 'availableUntil', ''))::timestamptz,
        t.public_token_expires_at,
        COALESCE(
            (
                SELECT (NULLIF(tv.settings_snapshot ->> 'availableFrom', ''))::timestamptz
                FROM test_versions tv
                WHERE tv.test_id = t.id
                ORDER BY tv.version_number DESC
                LIMIT 1
            ),
            (NULLIF(t.settings ->> 'availableFrom', ''))::timestamptz,
            t.updated_at
        ) + INTERVAL '12 hours'
    )
FROM tests t
WHERE t.public_token IS NOT NULL
   OR NULLIF(t.settings ->> 'availableFrom', '') IS NOT NULL
   OR NULLIF(t.settings ->> 'availableUntil', '') IS NOT NULL
   OR EXISTS (
        SELECT 1
        FROM test_versions tv
        WHERE tv.test_id = t.id
          AND (
              NULLIF(tv.settings_snapshot ->> 'availableFrom', '') IS NOT NULL
              OR NULLIF(tv.settings_snapshot ->> 'availableUntil', '') IS NOT NULL
          )
    );

UPDATE test_attempts ta
SET access_id = sub.access_id
FROM (
    SELECT ta2.id AS attempt_id, acc.id AS access_id
    FROM test_attempts ta2
    JOIN test_versions tv ON tv.id = ta2.test_version_id
    JOIN test_accesses acc ON acc.test_id = tv.test_id
) sub
WHERE ta.id = sub.attempt_id
  AND ta.access_id IS NULL;