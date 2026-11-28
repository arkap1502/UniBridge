-- AlterTable
ALTER TABLE "books" ADD COLUMN     "semester" INTEGER,
ADD COLUMN     "subject" TEXT;

-- CreateTable
CREATE TABLE "book_reservations" (
    "id" TEXT NOT NULL,
    "book_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "ready_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "book_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "book_requests" (
    "id" TEXT NOT NULL,
    "college_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "subject" TEXT,
    "semester" INTEGER,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decided_by" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "book_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_resources" (
    "id" TEXT NOT NULL,
    "college_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL DEFAULT 'NOTES',
    "subject" TEXT,
    "semester" INTEGER,
    "department" TEXT,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL DEFAULT 'application/pdf',
    "size_bytes" INTEGER,
    "downloads" INTEGER NOT NULL DEFAULT 0,
    "uploaded_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "library_resources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "book_reservations_book_id_status_idx" ON "book_reservations"("book_id", "status");

-- CreateIndex
CREATE INDEX "book_reservations_student_id_status_idx" ON "book_reservations"("student_id", "status");

-- CreateIndex
CREATE INDEX "book_requests_college_id_status_created_at_idx" ON "book_requests"("college_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "book_requests_student_id_created_at_idx" ON "book_requests"("student_id", "created_at");

-- CreateIndex
CREATE INDEX "library_resources_college_id_type_subject_semester_idx" ON "library_resources"("college_id", "type", "subject", "semester");

-- CreateIndex
CREATE INDEX "books_college_id_subject_semester_idx" ON "books"("college_id", "subject", "semester");

-- AddForeignKey
ALTER TABLE "book_reservations" ADD CONSTRAINT "book_reservations_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_reservations" ADD CONSTRAINT "book_reservations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_requests" ADD CONSTRAINT "book_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
