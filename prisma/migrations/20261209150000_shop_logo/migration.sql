-- Shop logo upload.
ALTER TABLE "Merchant" ADD COLUMN "logoAt" TIMESTAMP(3);

CREATE TABLE "ShopLogo" (
    "merchantId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopLogo_pkey" PRIMARY KEY ("merchantId")
);

ALTER TABLE "ShopLogo" ADD CONSTRAINT "ShopLogo_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
