-- The events of an API token take its name, in the type and in the data.
UPDATE events
SET type = CASE type WHEN 'agent_added' THEN 'token_added' ELSE 'token_revoked' END,
    data = json_remove(json_set(data, '$.token', data ->> 'agent'), '$.agent')
WHERE type IN ('agent_added', 'agent_revoked');
