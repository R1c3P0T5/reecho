-- The version of the challenge that the verdict was given on. NULL for an earlier verdict, which clears no mark.
ALTER TABLE finding_verdicts ADD COLUMN challenge_version INTEGER;
