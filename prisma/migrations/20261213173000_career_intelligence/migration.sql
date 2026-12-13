-- AlterTable
ALTER TABLE "opportunities" ADD COLUMN     "external_id" TEXT,
ADD COLUMN     "external_url" TEXT,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "source_verified_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "career_trend_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "published_at" DATE,
    "scope" TEXT NOT NULL,
    "note" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_trend_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "career_roles" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "entry_path" TEXT,
    "required_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "soft_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tools" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "projects" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "education" TEXT,
    "related_roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "future_outlook" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "outlook_note" TEXT,
    "outlook_horizon" TEXT,
    "source_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_career_profiles" (
    "student_id" TEXT NOT NULL,
    "target_role_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "goal" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_career_profiles_pkey" PRIMARY KEY ("student_id")
);

-- CreateTable
CREATE TABLE "career_roadmaps" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "horizon_days" INTEGER NOT NULL DEFAULT 90,
    "readiness_at_creation" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_roadmaps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_milestones" (
    "id" TEXT NOT NULL,
    "roadmap_id" TEXT NOT NULL,
    "stage" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "activity" TEXT,
    "expected_result" TEXT,
    "completion_criteria" TEXT,
    "estimated_hours" INTEGER,
    "resource_slug" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "evidence" TEXT,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "roadmap_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_resources" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'BEGINNER',
    "url" TEXT NOT NULL,
    "free" BOOLEAN,
    "description" TEXT,
    "verified_at" DATE,

    CONSTRAINT "learning_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "career_readiness_snapshots" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "breakdown" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_readiness_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "career_trend_sources_name_key" ON "career_trend_sources"("name");

-- CreateIndex
CREATE UNIQUE INDEX "career_roles_slug_key" ON "career_roles"("slug");

-- CreateIndex
CREATE INDEX "career_roles_domain_idx" ON "career_roles"("domain");

-- CreateIndex
CREATE INDEX "career_roadmaps_student_id_status_idx" ON "career_roadmaps"("student_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "career_roadmaps_student_id_role_id_version_key" ON "career_roadmaps"("student_id", "role_id", "version");

-- CreateIndex
CREATE INDEX "roadmap_milestones_roadmap_id_stage_idx" ON "roadmap_milestones"("roadmap_id", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "roadmap_milestones_roadmap_id_position_key" ON "roadmap_milestones"("roadmap_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "learning_resources_slug_key" ON "learning_resources"("slug");

-- CreateIndex
CREATE INDEX "learning_resources_topic_idx" ON "learning_resources"("topic");

-- CreateIndex
CREATE INDEX "career_readiness_snapshots_student_id_created_at_idx" ON "career_readiness_snapshots"("student_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "opportunities_source_external_id_key" ON "opportunities"("source", "external_id");

-- AddForeignKey
ALTER TABLE "career_roles" ADD CONSTRAINT "career_roles_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "career_trend_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_career_profiles" ADD CONSTRAINT "student_career_profiles_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_roadmaps" ADD CONSTRAINT "career_roadmaps_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_roadmaps" ADD CONSTRAINT "career_roadmaps_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "career_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_milestones" ADD CONSTRAINT "roadmap_milestones_roadmap_id_fkey" FOREIGN KEY ("roadmap_id") REFERENCES "career_roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_readiness_snapshots" ADD CONSTRAINT "career_readiness_snapshots_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_readiness_snapshots" ADD CONSTRAINT "career_readiness_snapshots_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "career_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

