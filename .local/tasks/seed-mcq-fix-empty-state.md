# Seed MCQ Questions & Fix Empty-State Handling

## What & Why
The MCQ practice flow is broken end-to-end because the Supabase question bank is empty. When a student taps "Start Now" and picks a subject, the backend returns a 404 ("No questions available") and the app crashes silently. This needs two fixes: seed real sample questions into the DB, and handle the no-questions state gracefully in the UI.

## Done looks like
- Starting an MCQ session for any major subject (Accounting, Mathematics, Biology, etc.) returns real questions and the session runs to completion
- When no questions exist for a selected subject/filter, the MCQ setup screen shows a clear "No questions available for this subject yet" message instead of crashing
- At least 30 sample MCQ questions exist in the database spread across 3–4 subjects, each with 4 options and a correct answer index
- The MCQ session answer flow completes and the result screen shows the score

## Out of scope
- Uploading real Cambridge past-paper PDFs
- AI-generated questions
- Admin UI for question management

## Steps
1. **Create a seed script** — Write a Node.js/TypeScript script at `backend_extracted/backend/scripts/seed-mcq-questions.ts` that calls `POST /api/mcq/questions/bulk` (or inserts directly via the existing `mcqStorage` module) to add at least 30 sample MCQ questions across subjects that exist in the DB (query `/api/subjects` first to get real IDs). Each question needs `questionText`, `options` (array of `{label, text}`), `correctOptionIndex`, and `subjectId`.
2. **Run the seed** — Execute the seed script against the live Supabase database so questions are immediately available. Verify by calling `GET /api/mcq/questions?limit=5` and confirming non-empty results.
3. **Fix empty-state error handling in MCQ setup screen** — In `quiz/mcq.tsx`, catch the 404 error from `sessions/start` specifically and show a visible, friendly inline message: "No questions available for this subject yet. Try a different subject." instead of the current generic error fallback. Disable the Start button while loading.
4. **Fix potential crash in MCQ session screen** — In `quiz/mcq-session.tsx`, guard against an empty questions array at mount: if `questions.length === 0`, show an error card with a back button instead of rendering a blank screen.

## Relevant files
- `examsvalley/app/quiz/mcq.tsx`
- `examsvalley/app/quiz/mcq-session.tsx`
- `backend_extracted/backend/server/mcq-routes.ts:371-453`
- `backend_extracted/backend/server/mcq-storage.ts`
- `examsvalley/lib/api.ts`
