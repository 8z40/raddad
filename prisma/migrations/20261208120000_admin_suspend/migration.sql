-- Platform admin can suspend a shop.
ALTER TABLE "Merchant" ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "suspendNote" TEXT;
