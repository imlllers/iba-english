UPDATE exam_templates t
SET sections = COALESCE((
    SELECT jsonb_agg(s ORDER BY ord)
    FROM jsonb_array_elements(t.sections) WITH ORDINALITY AS e(s, ord)
    WHERE s ->> 'sectionType' <> 'SPEAKING'
), '[]'::jsonb)
WHERE builtin_key = 'IELTS'
  AND jsonb_typeof(t.sections) = 'array';

UPDATE exam_templates t
SET default_settings = jsonb_set(
    default_settings,
    '{scoreScale,sections}',
    COALESCE((
        SELECT jsonb_agg(
            CASE
                WHEN NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(t.sections) WITH ORDINALITY AS ts(sec, idx)
                    WHERE sec ->> 'sectionType' = scale_sec ->> 'sectionType'
                ) THEN '{}'::jsonb
                ELSE jsonb_build_object(
                    'sectionIndex',
                    (
                        SELECT idx - 1
                        FROM jsonb_array_elements(t.sections) WITH ORDINALITY AS ts(sec, idx)
                        WHERE sec ->> 'sectionType' = scale_sec ->> 'sectionType'
                        LIMIT 1
                    )
                )
            END
            ORDER BY ord
        )
        FROM jsonb_array_elements(default_settings #> '{scoreScale,scale,sections}') WITH ORDINALITY AS e(scale_sec, ord)
    ), '[]'::jsonb)
)
WHERE builtin_key = 'IELTS'
  AND default_settings #> '{scoreScale,scale,sections}' IS NOT NULL
  AND jsonb_typeof(default_settings #> '{scoreScale,scale,sections}') = 'array';