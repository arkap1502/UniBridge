-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "resume_snapshot" JSONB;

-- CreateTable
CREATE TABLE "book_stock_log" (
    "id" TEXT NOT NULL,
    "college_id" TEXT NOT NULL,
    "book_id" TEXT NOT NULL,
    "previous_stock" INTEGER NOT NULL,
    "new_stock" INTEGER NOT NULL,
    "change_qty" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "actor_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "book_stock_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "book_stock_log_book_id_created_at_idx" ON "book_stock_log"("book_id", "created_at");

-- CreateIndex
CREATE INDEX "book_stock_log_college_id_reason_created_at_idx" ON "book_stock_log"("college_id", "reason", "created_at");

-- AddForeignKey
ALTER TABLE "book_stock_log" ADD CONSTRAINT "book_stock_log_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
