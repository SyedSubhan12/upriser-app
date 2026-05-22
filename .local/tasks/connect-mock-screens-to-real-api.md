# Connect All Mock Screens to Real API

## What & Why
Three major screens show completely hardcoded fake data and never talk to the backend: `quiz/[id].tsx` (hardcoded CS quiz questions), `study.tsx` (hardcoded courses and materials), and `EducatorDashboard.tsx` (hardcoded classes, submissions, and sessions). The `practice.tsx` quiz cards also navigate to `quiz/[id]` which only shows that same mock content regardless of which quiz was selected.

## Done looks like
- Tapping a quiz card in Practice opens a real quiz session that fetches actual questions from the backend via `/api/quizzes/:id` and `/api/quizzes/:quizId/questions`. If a quiz has no questions yet, shows a clear empty state.
- The Study tab shows real materials fetched from `/api/materials` (Materials tab) and real subjects from `/api/subjects` displayed as course cards (My Courses tab). Shows loading spinners and empty states when data is absent.
- The Educator Dashboard fetches real data: teacher's quizzes via `/api/teacher/quizzes`, assignments via `/api/teacher/assignments`, and materials via `/api/teacher/materials`. Stats (student counts, pending submissions) reflect real backend counts.
- No hardcoded `QUIZ_DATA`, `COURSES`, `SUBMISSIONS`, `SESSIONS`, or `CLASSES` constants remain driving visible UI.

## Out of scope
- Building quiz/assignment creation flows for educators
- Student submission grading UI
- Cambridge PDF upload for question seeding
- SIE (Student Intelligence Engine) stats integration

## Steps
1. **Rewrite `quiz/[id].tsx` to use real data** — On mount, fetch the quiz from `/api/quizzes/:id` and its questions from `/api/quizzes/:quizId/questions`. Map the backend question format (which has `options` as a string array or object array) to the existing UI. Show a loading spinner while fetching and a friendly empty state if the quiz has no questions. Keep the same question/answer/result UX. The quiz `id` param comes from `useLocalSearchParams`.
2. **Rewrite `study.tsx` to use real data** — Replace the hardcoded `COURSES` constant with a real query to `/api/subjects` displayed as subject cards (showing subject name, icon, code). Replace the hardcoded Materials list with a real query to `/api/materials`. Show loading and empty states for both tabs. Remove the hardcoded `FEATURED_LESSON` or replace it with a random real subject card as a featured highlight.
3. **Rewrite `EducatorDashboard.tsx` to use real data** — Replace `CLASSES` with teacher's quizzes from `/api/teacher/quizzes`. Replace `SUBMISSIONS` with assignments from `/api/teacher/assignments` (pending submissions). Replace `SESSIONS` with upcoming assignments/quizzes sorted by date. Keep the visual bar chart but compute values from real data or remove it if no suitable endpoint. Use `useQuery` with proper loading/empty states throughout.
4. **Fix `practice.tsx` quiz card navigation** — Quiz cards currently navigate to `/quiz/${quiz.id}` which will now hit the real `quiz/[id].tsx`. Ensure the quiz ID is passed correctly. Add a visual indicator (question count badge) if the quiz has a `questionCount` or similar field from the API response.

## Relevant files
- `examsvalley/app/quiz/[id].tsx`
- `examsvalley/app/(tabs)/study.tsx`
- `examsvalley/components/screens/EducatorDashboard.tsx`
- `examsvalley/app/(tabs)/practice.tsx:57-180`
- `examsvalley/lib/api.ts`
- `examsvalley/context/AuthContext.tsx`
- `backend_extracted/backend/server/routes.ts:1698-1800`
