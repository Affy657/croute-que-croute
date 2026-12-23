WITH suites AS (
  SELECT player_id, finished_at, score / 100 AS seconde, LAG(score / 100) OVER (PARTITION BY player_id ORDER BY finished_at) AS avant
  FROM runs WHERE finished_at IS NOT NULL AND invalid = 0
), gagnes AS (
  SELECT player_id, MIN(finished_at) AS le FROM suites WHERE seconde >= 10 AND seconde = avant GROUP BY player_id
)
UPDATE profiles SET
  look = CASE WHEN look IS NOT NULL THEN json_set(look, '$.ach', COALESCE(json_extract(look, '$.ach'), 0) + 1) END,
  progress = json_set(COALESCE(progress, '{"got":{},"attacks":[],"toppings":[]}'), '$.got.twins', gagnes.le)
FROM gagnes WHERE gagnes.player_id = profiles.id AND json_extract(progress, '$.got.twins') IS NULL;
