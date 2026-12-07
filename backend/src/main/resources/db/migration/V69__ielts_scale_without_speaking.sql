UPDATE teacher_score_scales t
SET scales = (
    SELECT COALESCE(jsonb_agg(
        CASE
            WHEN scale ->> 'id' = 'ielts' THEN
                jsonb_set(
                    scale,
                    '{sections}',
                    COALESCE((
                        SELECT jsonb_agg(sec ORDER BY ord)
                        FROM jsonb_array_elements(scale -> 'sections') WITH ORDINALITY AS e(sec, ord)
                        WHERE sec ->> 'name' <> 'Speaking'
                    ), '[]'::jsonb)
                )
            ELSE scale
        END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(t.scales) AS scale
)
WHERE jsonb_typeof(t.scales) = 'array'
  AND EXISTS (
      SELECT 1
      FROM jsonb_array_elements(t.scales) AS scale
      WHERE scale ->> 'id' = 'ielts'
        AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements(scale -> 'sections') AS sec
            WHERE sec ->> 'name' = 'Speaking'
        )
  );

UPDATE exam_templates
SET default_settings = jsonb_set(
    default_settings,
    '{scoreScale,scale,sections}',
    COALESCE((
        SELECT jsonb_agg(sec ORDER BY ord)
        FROM jsonb_array_elements(default_settings #> '{scoreScale,scale,sections}') WITH ORDINALITY AS e(sec, ord)
        WHERE sec ->> 'name' <> 'Speaking'
    ), '[]'::jsonb)
)
WHERE default_settings #>> '{scoreScale,scale,id}' = 'ielts'
  AND jsonb_typeof(default_settings #> '{scoreScale,scale,sections}') = 'array';

UPDATE exam_templates
SET default_settings = jsonb_set(
    default_settings,
    '{scoreScale,sections}',
    COALESCE((
        SELECT jsonb_agg(bind ORDER BY ord)
        FROM jsonb_array_elements(default_settings #> '{scoreScale,sections}') WITH ORDINALITY AS e(bind, ord)
        WHERE ord <= (
            SELECT COUNT(*)::int
            FROM jsonb_array_elements(default_settings #> '{scoreScale,scale,sections}') AS sec
            WHERE sec ->> 'name' <> 'Speaking'
        )
    ), '[]'::jsonb)
)
WHERE default_settings #>> '{scoreScale,scale,id}' = 'ielts'
  AND jsonb_typeof(default_settings #> '{scoreScale,sections}') = 'array';

UPDATE tests
SET settings = jsonb_set(
    settings,
    '{scoreScale,scale,sections}',
    COALESCE((
        SELECT jsonb_agg(sec ORDER BY ord)
        FROM jsonb_array_elements(settings #> '{scoreScale,scale,sections}') WITH ORDINALITY AS e(sec, ord)
        WHERE sec ->> 'name' <> 'Speaking'
    ), '[]'::jsonb)
)
WHERE settings #>> '{scoreScale,scale,id}' = 'ielts'
  AND jsonb_typeof(settings #> '{scoreScale,scale,sections}') = 'array';

UPDATE tests
SET settings = jsonb_set(
    settings,
    '{scoreScale,sections}',
    COALESCE((
        SELECT jsonb_agg(bind ORDER BY ord)
        FROM jsonb_array_elements(settings #> '{scoreScale,sections}') WITH ORDINALITY AS e(bind, ord)
        WHERE ord <= (
            SELECT COUNT(*)::int
            FROM jsonb_array_elements(settings #> '{scoreScale,scale,sections}') AS sec
            WHERE sec ->> 'name' <> 'Speaking'
        )
    ), '[]'::jsonb)
)
WHERE settings #>> '{scoreScale,scale,id}' = 'ielts'
  AND jsonb_typeof(settings #> '{scoreScale,sections}') = 'array';

UPDATE test_versions
SET settings_snapshot = jsonb_set(
    settings_snapshot,
    '{scoreScale,scale,sections}',
    COALESCE((
        SELECT jsonb_agg(sec ORDER BY ord)
        FROM jsonb_array_elements(settings_snapshot #> '{scoreScale,scale,sections}') WITH ORDINALITY AS e(sec, ord)
        WHERE sec ->> 'name' <> 'Speaking'
    ), '[]'::jsonb)
)
WHERE settings_snapshot #>> '{scoreScale,scale,id}' = 'ielts'
  AND jsonb_typeof(settings_snapshot #> '{scoreScale,scale,sections}') = 'array';

UPDATE test_versions
SET settings_snapshot = jsonb_set(
    settings_snapshot,
    '{scoreScale,sections}',
    COALESCE((
        SELECT jsonb_agg(bind ORDER BY ord)
        FROM jsonb_array_elements(settings_snapshot #> '{scoreScale,sections}') WITH ORDINALITY AS e(bind, ord)
        WHERE ord <= (
            SELECT COUNT(*)::int
            FROM jsonb_array_elements(settings_snapshot #> '{scoreScale,scale,sections}') AS sec
            WHERE sec ->> 'name' <> 'Speaking'
        )
    ), '[]'::jsonb)
)
WHERE settings_snapshot #>> '{scoreScale,scale,id}' = 'ielts'
  AND jsonb_typeof(settings_snapshot #> '{scoreScale,sections}') = 'array';