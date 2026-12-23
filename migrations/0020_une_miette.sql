WITH suites AS (
  SELECT player_id, finished_at, score, MAX(score) OVER (PARTITION BY player_id ORDER BY finished_at ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS record
  FROM runs WHERE finished_at IS NOT NULL AND invalid = 0
), gagnes AS (
  SELECT player_id, MIN(finished_at) AS le FROM suites WHERE record >= 3000 AND score < record AND record - score < 100 GROUP BY player_id
)
UPDATE profiles SET
  look = CASE WHEN look IS NOT NULL THEN json_set(look, '$.ach', COALESCE(json_extract(look, '$.ach'), 0) + 1) END,
  progress = json_set(COALESCE(progress, '{"got":{},"attacks":[],"toppings":[]}'), '$.got.crumb', gagnes.le)
FROM gagnes WHERE gagnes.player_id = profiles.id AND json_extract(progress, '$.got.crumb') IS NULL;
