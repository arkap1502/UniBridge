-- DropForeignKey
ALTER TABLE "career_readiness_snapshots" DROP CONSTRAINT "career_readiness_snapshots_role_id_fkey";

-- DropForeignKey
ALTER TABLE "career_roadmaps" DROP CONSTRAINT "career_roadmaps_role_id_fkey";

-- DropIndex
DROP INDEX "career_roadmaps_student_id_role_id_version_key";

-- AlterTable
ALTER TABLE "career_readiness_snapshots" DROP COLUMN "role_id",
ADD COLUMN     "role_slug" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "career_roadmaps" DROP COLUMN "role_id",
ADD COLUMN     "role_slug" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "career_roadmaps_student_id_role_slug_version_key" ON "career_roadmaps"("student_id", "role_slug", "version");

-- AddForeignKey
ALTER TABLE "career_roadmaps" ADD CONSTRAINT "career_roadmaps_role_slug_fkey" FOREIGN KEY ("role_slug") REFERENCES "career_roles"("slug") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_readiness_snapshots" ADD CONSTRAINT "career_readiness_snapshots_role_slug_fkey" FOREIGN KEY ("role_slug") REFERENCES "career_roles"("slug") ON DELETE CASCADE ON UPDATE CASCADE;

