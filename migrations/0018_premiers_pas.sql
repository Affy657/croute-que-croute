UPDATE profiles SET look = json_set(look, '$.ach', json_extract(look, '$.ach') - 1)
WHERE json_extract(progress, '$.got.t10') IS NOT NULL AND json_extract(look, '$.ach') > 0;
