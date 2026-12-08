-- FR-GIFT-08, ADR-003: a gift is recorded at most once per sender and clientId, so a client
-- may safely send it again after losing the answer. Older rows have no clientId (NULLs are
-- distinct in a unique index, so they never collide).

-- AlterTable
ALTER TABLE "gift_transactions" ADD COLUMN "client_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "gift_transactions_from_user_id_client_id_key" ON "gift_transactions"("from_user_id", "client_id");
