UPDATE questions
SET type = 'SHORT_ANSWER'
WHERE type = 'WORD_TRANSFORM';

UPDATE test_versions
SET content_snapshot = replace(content_snapshot::text, '"type":"WORD_TRANSFORM"', '"type":"SHORT_ANSWER"')::jsonb
WHERE content_snapshot::text LIKE '%WORD_TRANSFORM%';

UPDATE test_versions
SET content_snapshot = replace(content_snapshot::text, '"type": "WORD_TRANSFORM"', '"type": "SHORT_ANSWER"')::jsonb
WHERE content_snapshot::text LIKE '%WORD_TRANSFORM%';