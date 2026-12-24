-- Empty text means unknown.
ALTER TABLE competitions ADD COLUMN format TEXT NOT NULL DEFAULT ''
    CHECK (format IN ('', 'jeopardy', 'attack_defense', 'other'));
ALTER TABLE competitions ADD COLUMN website TEXT NOT NULL DEFAULT '';
ALTER TABLE competitions ADD COLUMN ctftime_url TEXT NOT NULL DEFAULT '';
ALTER TABLE competitions ADD COLUMN weight REAL CHECK (weight BETWEEN 0 AND 100);
ALTER TABLE competitions ADD COLUMN flag_format TEXT NOT NULL DEFAULT '';
ALTER TABLE competitions ADD COLUMN team_size INTEGER CHECK (team_size > 0); -- NULL without a limit
ALTER TABLE competitions ADD COLUMN links TEXT NOT NULL DEFAULT '[]' CHECK (json_type(links) = 'array');
ALTER TABLE competitions ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE competitions ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
