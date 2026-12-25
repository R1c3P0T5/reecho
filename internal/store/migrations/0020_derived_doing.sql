-- doing is derived from the active claims of an open challenge.
UPDATE challenges SET state = 'open' WHERE state = 'doing';
