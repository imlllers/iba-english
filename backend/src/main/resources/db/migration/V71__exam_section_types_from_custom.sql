UPDATE test_sections ts
SET section_type = CASE
    WHEN ts.title ~* '\mlisten(ing)?\M' OR ts.title ~* '\mаудир' THEN 'LISTENING'
    WHEN ts.title ~* '\mread(ing)?\M' OR ts.title ~* '\mчтен' THEN 'READING'
    WHEN ts.title ~* '\mwrit(e|ing)?\M' OR ts.title ~* '\mписьм' THEN 'WRITING'
    WHEN ts.title ~* '\mspeak(ing)?\M' OR ts.title ~* '\mговор' THEN 'SPEAKING'
END
FROM tests t
WHERE ts.test_id = t.id
  AND ts.section_type = 'CUSTOM'
  AND t.settings ->> 'examType' IN ('IELTS', 'TOEFL', 'TOEIC')
  AND (
        ts.title ~* '\mlisten(ing)?\M' OR ts.title ~* '\mаудир'
     OR ts.title ~* '\mread(ing)?\M' OR ts.title ~* '\mчтен'
     OR ts.title ~* '\mwrit(e|ing)?\M' OR ts.title ~* '\mписьм'
     OR ts.title ~* '\mspeak(ing)?\M' OR ts.title ~* '\mговор'
  );

WITH leftover AS (
    SELECT
        ts.id,
        ts.test_id,
        row_number() OVER (PARTITION BY ts.test_id ORDER BY ts.order_index, ts.id) AS rn
    FROM test_sections ts
    JOIN tests t ON t.id = ts.test_id
    WHERE ts.section_type = 'CUSTOM'
      AND t.settings ->> 'examType' IN ('IELTS', 'TOEFL', 'TOEIC')
),
unused AS (
    SELECT
        t.id AS test_id,
        skill.skill,
        row_number() OVER (PARTITION BY t.id ORDER BY skill.ord) AS rn
    FROM tests t
    CROSS JOIN (
        VALUES (1, 'LISTENING'), (2, 'READING'), (3, 'WRITING'), (4, 'SPEAKING')
    ) AS skill(ord, skill)
    WHERE t.settings ->> 'examType' IN ('IELTS', 'TOEFL', 'TOEIC')
      AND NOT EXISTS (
          SELECT 1
          FROM test_sections ts
          WHERE ts.test_id = t.id
            AND ts.section_type = skill.skill
      )
)
UPDATE test_sections ts
SET section_type = unused.skill
FROM leftover
JOIN unused ON unused.test_id = leftover.test_id AND unused.rn = leftover.rn
WHERE ts.id = leftover.id;

UPDATE exam_templates t
SET sections = (
    SELECT COALESCE(jsonb_agg(adjusted ORDER BY e.ord), '[]'::jsonb)
    FROM jsonb_array_elements(t.sections) WITH ORDINALITY AS e(s, ord)
    CROSS JOIN LATERAL (
        SELECT CASE
            WHEN COALESCE(s ->> 'sectionType', '') IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING') THEN s
            WHEN s ->> 'title' ~* '\mlisten(ing)?\M' OR s ->> 'title' ~* '\mаудир' THEN jsonb_set(s, '{sectionType}', '"LISTENING"')
            WHEN s ->> 'title' ~* '\mread(ing)?\M' OR s ->> 'title' ~* '\mчтен' THEN jsonb_set(s, '{sectionType}', '"READING"')
            WHEN s ->> 'title' ~* '\mwrit(e|ing)?\M' OR s ->> 'title' ~* '\mписьм' THEN jsonb_set(s, '{sectionType}', '"WRITING"')
            WHEN s ->> 'title' ~* '\mspeak(ing)?\M' OR s ->> 'title' ~* '\mговор' THEN jsonb_set(s, '{sectionType}', '"SPEAKING"')
            ELSE s
        END AS adjusted
    ) x
)
WHERE t.family IN ('IELTS', 'TOEFL', 'TOEIC')
  AND jsonb_typeof(t.sections) = 'array';

UPDATE exam_templates t
SET sections = (
    WITH elems AS (
        SELECT
            e.ord,
            e.s,
            COALESCE(e.s ->> 'sectionType', 'CUSTOM') AS typ
        FROM jsonb_array_elements(t.sections) WITH ORDINALITY AS e(s, ord)
    ),
    unused AS (
        SELECT
            skill.skill,
            row_number() OVER (ORDER BY skill.ord) AS rn
        FROM (
            VALUES (1, 'LISTENING'), (2, 'READING'), (3, 'WRITING'), (4, 'SPEAKING')
        ) AS skill(ord, skill)
        WHERE skill.skill NOT IN (
            SELECT typ FROM elems WHERE typ IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING')
        )
    ),
    customs AS (
        SELECT ord, row_number() OVER (ORDER BY ord) AS rn
        FROM elems
        WHERE typ NOT IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING')
    )
    SELECT COALESCE(jsonb_agg(
        CASE
            WHEN COALESCE(e.s ->> 'sectionType', '') IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING') THEN e.s
            WHEN unused.skill IS NOT NULL THEN jsonb_set(e.s, '{sectionType}', to_jsonb(unused.skill))
            ELSE e.s
        END
        ORDER BY e.ord
    ), '[]'::jsonb)
    FROM jsonb_array_elements(t.sections) WITH ORDINALITY AS e(s, ord)
    LEFT JOIN customs ON customs.ord = e.ord
    LEFT JOIN unused ON unused.rn = customs.rn
)
WHERE t.family IN ('IELTS', 'TOEFL', 'TOEIC')
  AND jsonb_typeof(t.sections) = 'array';
