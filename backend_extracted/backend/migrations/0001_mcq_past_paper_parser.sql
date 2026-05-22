ALTER TABLE "mcq_questions"
  ADD COLUMN IF NOT EXISTS "question_number" integer,
  ADD COLUMN IF NOT EXISTS "source_ms_file_id" varchar(36),
  ADD COLUMN IF NOT EXISTS "parse_status" text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS "parse_warnings" text[],
  ADD COLUMN IF NOT EXISTS "source_page" integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'mcq_questions_source_ms_file_id_curriculum_file_assets_id_fk'
      AND table_name = 'mcq_questions'
  ) THEN
    ALTER TABLE "mcq_questions"
      ADD CONSTRAINT "mcq_questions_source_ms_file_id_curriculum_file_assets_id_fk"
      FOREIGN KEY ("source_ms_file_id") REFERENCES "curriculum_file_assets"("id") ON DELETE SET NULL;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "idx_mcq_questions_past_paper_question"
  ON "mcq_questions" ("subject_id", "year", "session", "paper", "variant", "question_number");
