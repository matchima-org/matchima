-- Append-only tables (CLAUDE.md rule AO): Donation, Proof, AuditLog, VerificationDecision.
-- UPDATE, DELETE and TRUNCATE are refused for every role. Corrections are new rows that reference the original.
-- In production the application connects with a role that also lacks ALTER/DROP on these tables (see docs/DEPLOY.md).

CREATE OR REPLACE FUNCTION sahadhammika_forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only table "%": % is not allowed (insert a correcting row instead)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['Donation', 'Proof', 'AuditLog', 'VerificationDecision'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION sahadhammika_forbid_mutation()', t || '_no_update_delete', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION sahadhammika_forbid_mutation()', t || '_no_truncate', t);
    EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON %I FROM PUBLIC', t);
  END LOOP;
END $$;

-- C2: a receiving account belongs to exactly one temple or one partner foundation. Never a person.
ALTER TABLE "Receiver" ADD CONSTRAINT receiver_owner_is_institution CHECK (
  ("type" = 'TEMPLE' AND "templeId" IS NOT NULL AND "foundationId" IS NULL)
  OR ("type" = 'FOUNDATION' AND "foundationId" IS NOT NULL AND "templeId" IS NULL)
);
ALTER TABLE "Receiver" ADD CONSTRAINT receiver_promptpay_juristic CHECK ("promptPayTaxId" IS NULL OR "promptPayTaxId" ~ '^[0-9]{13}$');

-- C6: identity, health and financial documents are always in the private bucket.
ALTER TABLE "Document" ADD CONSTRAINT document_sensitive_is_private CHECK (
  "sensitivity" = 'NORMAL' OR "bucket" = 'PRIVATE'
);
ALTER TABLE "Document" ADD CONSTRAINT document_purpose_sensitivity CHECK (
  ("purpose" NOT IN ('MEDICAL_DOC') OR "sensitivity" = 'HEALTH')
  AND ("purpose" NOT IN ('ORDINATION_CERT', 'SELFIE_WITH_CERT', 'APPOINTMENT_LETTER') OR "sensitivity" = 'IDENTITY')
  AND ("purpose" NOT IN ('PASSBOOK', 'SLIP') OR "sensitivity" = 'FINANCIAL')
);

-- Money: integer satang, sane signs.
ALTER TABLE "Need" ADD CONSTRAINT need_target_nonnegative CHECK ("targetSatang" >= 0);
ALTER TABLE "Need" ADD CONSTRAINT need_service_takes_no_money CHECK ("type" <> 'SERVICE' OR "targetSatang" = 0);
ALTER TABLE "Slip" ADD CONSTRAINT slip_claimed_positive CHECK ("claimedSatang" > 0);
ALTER TABLE "Donation" ADD CONSTRAINT donation_kind_shape CHECK (
  ("kind" = 'CONTRIBUTION' AND "amountSatang" > 0 AND "adjustsId" IS NULL)
  OR ("kind" = 'ADJUSTMENT' AND "amountSatang" <> 0 AND "adjustsId" IS NOT NULL)
);
ALTER TABLE "Proof" ADD CONSTRAINT proof_correction_shape CHECK ("kind" <> 'CORRECTION' OR "correctsId" IS NOT NULL);

-- One contribution per slip.
CREATE UNIQUE INDEX donation_one_contribution_per_slip ON "Donation" ("slipId") WHERE "kind" = 'CONTRIBUTION';

-- KPI views (PRD §7). Read-only; computed from state-transition timestamps.
CREATE VIEW kpi_need_summary AS
SELECT
  count(*) FILTER (WHERE "status" NOT IN ('DRAFT')) AS submitted,
  count(*) FILTER (WHERE "verifiedAt" IS NOT NULL) AS verified,
  count(*) FILTER (WHERE "fundedAt" IS NOT NULL) AS funded,
  count(*) FILTER (WHERE "closedAt" IS NOT NULL) AS closed,
  count(*) FILTER (WHERE "fundedAt" IS NOT NULL AND "fulfilledAt" IS NOT NULL AND "fulfilledAt" <= "fundedAt" + interval '30 days') AS proof_on_time,
  avg(EXTRACT(EPOCH FROM ("fundedAt" - "verifiedAt")) / 86400) FILTER (WHERE "fundedAt" IS NOT NULL) AS avg_days_to_fund
FROM "Need";
