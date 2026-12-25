-- The version of the challenge that the verdict was given on. NULL for an earlier verdict, which clears no mark.
ALTER TABLE finding_verdicts ADD COLUMN challenge_version INTEGER;

-- The versions that changed the description or the files, so that the newest one is found without reading the others.
CREATE INDEX challenge_revisions_content ON challenge_revisions (challenge_id, version)
    WHERE instr(changed, '"description"') OR instr(changed, '"file');
