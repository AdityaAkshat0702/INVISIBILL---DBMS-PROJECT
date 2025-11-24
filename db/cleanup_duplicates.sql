-- cleanup_duplicates.sql
-- Safe SQL-only cleanup for duplicate subscriptions per (user_id, normalized name).
--
-- This script:
-- 1) creates a lightweight backup table `subscriptions_backup` if it doesn't already exist
-- 2) finds duplicates grouped by user_id and normalized name (lowercased, trimmed)
-- 3) keeps the lowest id per group and deletes the others
-- 4) shows before/after counts
--
-- WARNING: Test on a copy of the DB first if you are unsure. This script is intended for local/dev/demo use.

START TRANSACTION;

-- 1) lightweight backup (only created if not already present) -------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions_backup AS
SELECT * FROM subscriptions;

-- 2) show how many duplicate groups exist --------------------------------------------------------------------------------
SELECT COUNT(*) AS duplicate_groups
FROM (
  SELECT user_id, LOWER(TRIM(name)) AS nname, COUNT(*) AS cnt
  FROM subscriptions
  GROUP BY user_id, LOWER(TRIM(name))
  HAVING cnt > 1
) t;

-- 3) prepare list of ids to keep (minimum id per duplicated group) --------------------------------------------------
CREATE TEMPORARY TABLE cleanup_keep AS
SELECT MIN(id) AS keep_id
FROM subscriptions
GROUP BY user_id, LOWER(TRIM(name));

-- 4) delete duplicate rows (any row not in keep_id that belongs to a duplicated group) -------------------------------
DELETE s
FROM subscriptions s
LEFT JOIN cleanup_keep k ON s.id = k.keep_id
WHERE k.keep_id IS NULL
  AND EXISTS (
    SELECT 1 FROM subscriptions s2
    WHERE s2.user_id = s.user_id
      AND LOWER(TRIM(s2.name)) = LOWER(TRIM(s.name))
    GROUP BY s2.user_id, LOWER(TRIM(s2.name))
    HAVING COUNT(*) > 1
  );

-- 5) report remaining duplicate groups (should be zero) --------------------------------------------------------------
SELECT user_id, LOWER(TRIM(name)) AS nname, COUNT(*) AS cnt
FROM subscriptions
GROUP BY user_id, LOWER(TRIM(name))
HAVING cnt > 1;

DROP TEMPORARY TABLE IF EXISTS cleanup_keep;

COMMIT;

-- End of script
