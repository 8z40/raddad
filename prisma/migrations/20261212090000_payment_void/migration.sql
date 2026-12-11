-- A payment cancelled from the admin panel stays in the table, marked, and no longer counts.
ALTER TABLE "Payment" ADD COLUMN "voidedAt" TIMESTAMP(3);
ALTER TABLE "Payment" ADD COLUMN "voidNote" TEXT;
