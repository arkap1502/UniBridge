-- CreateIndex
CREATE INDEX "book_issues_book_id_returned_at_idx" ON "book_issues"("book_id", "returned_at");

-- CreateIndex
CREATE INDEX "books_college_id_deleted_at_idx" ON "books"("college_id", "deleted_at");

-- CreateIndex
CREATE INDEX "notifications_kind_created_at_idx" ON "notifications"("kind", "created_at");
