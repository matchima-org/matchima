-- KPI views for PRD §7 (read-only, additive; no table is changed).

-- One row per Need with the timestamps of its state transitions.
CREATE VIEW kpi_need_lifecycle AS
SELECT
  n."id",
  n."templeId"   AS temple_id,
  n."type"::text AS type,
  n."category"::text AS category,
  n."status"::text AS status,
  n."verifiedAt" AS verified_at,
  n."rejectedAt" AS rejected_at,
  n."fundedAt"   AS funded_at,
  n."expiredAt"  AS expired_at,
  n."fulfilledAt" AS fulfilled_at,
  n."closedAt"   AS closed_at,
  EXTRACT(EPOCH FROM (n."fundedAt" - n."verifiedAt")) / 86400.0 AS days_to_fund,
  -- proof clock starts at FUNDED, or at EXPIRED when some money was received
  CASE
    WHEN n."fundedAt" IS NOT NULL THEN n."fundedAt"
    WHEN n."expiredAt" IS NOT NULL AND EXISTS (SELECT 1 FROM "Donation" d WHERE d."needId" = n."id") THEN n."expiredAt"
  END AS proof_clock_start
FROM "Need" n;

-- One row per donor: first contribution and the first later contribution to a different Need.
CREATE VIEW kpi_donor_repeat AS
WITH firsts AS (
  SELECT "donorId", min("createdAt") AS first_at
  FROM "Donation"
  WHERE "kind" = 'CONTRIBUTION'
  GROUP BY "donorId"
),
first_need AS (
  SELECT DISTINCT ON (d."donorId") d."donorId", d."needId"
  FROM "Donation" d
  WHERE d."kind" = 'CONTRIBUTION'
  ORDER BY d."donorId", d."createdAt"
)
SELECT
  f."donorId" AS donor_id,
  f.first_at,
  (
    SELECT min(d."createdAt")
    FROM "Donation" d
    WHERE d."donorId" = f."donorId" AND d."kind" = 'CONTRIBUTION' AND d."needId" <> fn."needId"
  ) AS repeat_at
FROM firsts f
JOIN first_need fn ON fn."donorId" = f."donorId";
