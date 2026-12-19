-- OMEGA-010 (Wave D): Drop redundant explicit index on UNIQUE column user_devices.token_hash.
-- SQLite already maintains sqlite_autoindex_user_devices_1 for UNIQUE(token_hash) in 0001_initial.sql.
-- Non-destructive and 100% compatible with v5.0.0 Worker rollback.
DROP INDEX IF EXISTS idx_user_devices_token_hash;
