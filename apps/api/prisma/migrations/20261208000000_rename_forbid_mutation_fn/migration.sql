-- Product renamed Sahadhammika → Matchima (2026-12-08).
-- Rename only: the append-only triggers (AO) reference the function by OID, so they keep working unchanged.
-- The original migration 20261128999999_append_only_and_checks is left as applied.
ALTER FUNCTION sahadhammika_forbid_mutation() RENAME TO matchima_forbid_mutation;
