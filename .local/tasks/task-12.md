---
title: Build full Curriculum Explorer (past papers, notes, topics)
---
# Curriculum Explorer — Full Multi-Screen UI

## What & Why
The backend already has a complete PapaCambridge-style curriculum system:
Boards → Qualifications → Subjects → Resource Categories (Past Papers, Notes, Syllabus, Books) → Resource Nodes (folder tree) → File Assets (PDFs).

Topics are also stored per subject. None of this is exposed in the student frontend yet. Students currently only see a flat subject list with no way to browse past papers, notes, syllabus, or topics. This task builds every screen needed to navigate and consume that content.

## Done looks like
- A new **"Library"** tab (or prominent entry point on the Study tab) lets students browse: Board → Qualification → Subject → Resource type
- Tapping a subject shows its resource categories as cards: Past Papers, Notes, Syllabus, Books
- Tapping Past Papers (or Notes/Syllabus/Books) opens a folder tree; tapping a folder shows its files
- Each file shows title, year/session/paper metadata, and a download/open button that streams the PDF via `/api/curriculum/files/:fileId/raw`
- A **Topics** screen per subject lists all topics (fetched from `/api/topics?subjectId=...`) with nested child topics visible
- The Study tab's Subjects tab links into the curriculum explorer (tap a subject card → go to its resource categories)
- All screens have proper loading, empty, and error states with retry

## Out of scope
- Uploading or editing curriculum content (admin-only, already exists in admin routes)
- Offline PDF caching
- In-app PDF rendering (open in browser/system viewer is acceptable)
- MCQ practice from within the explorer (already handled by practice.tsx)

## Steps
1. **Add `api.ts` types and helper functions** — Add TypeScript interfaces for `Board`, `Qualification`, `CurriculumSubject`, `ResourceCategory`, `ResourceNode`, `FileAsset`, and typed API helper functions for all six curriculum endpoints (`/api/curriculum/boards`, `/:boardKey/qualifications`, `/:qualId/subjects`, `/:subjectId/resource-nodes`, `/:subjectId/resource/:resourceKey/nodes`, `/nodes/:nodeId/files`, `/files/:fileId/raw`). Also add `Topic` interface and `GET /api/topics` helper.

2. **Boards → Qualifications → Subjects drill-down screens** — Create `app/curriculum/index.tsx` (boards list), `app/curriculum/[boardKey].tsx` (qualifications for a board), and `app/curriculum/[boardKey]/[qualId].tsx` (subjects for a qualification). Each screen is a scrollable list with a back-navigation header, loading skeletons, and empty/error states. Subject cards should show subject name, subject code badge, and board name.

3. **Subject resource hub screen** — Create `app/curriculum/subject/[subjectId].tsx`. This screen fetches `/api/curriculum/subjects/:subjectId/resource-nodes` and displays the resource categories (Past Papers, Notes, Syllabus, Books, etc.) as large tappable cards with distinct icons and colors. Also include a "Topics" entry that navigates to the topics screen.

4. **Folder tree + file listing screen** — Create `app/curriculum/subject/[subjectId]/[resourceKey].tsx`. This screen fetches nodes for the given resource category and renders a folder hierarchy. Tapping a folder expands it inline (accordion style) to show child nodes or files. Files show title, year/session metadata, and an "Open" button. The Open button calls `/api/curriculum/files/:fileId/raw` and opens the URL via `Linking.openURL`.

5. **Topics screen** — Create `app/curriculum/subject/[subjectId]/topics.tsx`. Fetches `/api/topics?subjectId=...` and renders a grouped list with parent topics as section headers and child topics as indented rows. Include a count badge showing how many child topics each parent has.

6. **Wire entry points** — Add a "Library" tab to the main tab bar (`app/(tabs)/_layout.tsx`) with a book icon, pointing to `app/curriculum/index.tsx`. Also update the subject cards in `app/(tabs)/study.tsx` so tapping a subject navigates to `app/curriculum/subject/[subjectId]` instead of just filtering materials.

7. **Shared components** — Extract a reusable `CurriculumBreadcrumb` component (Board > Qual > Subject > Category) shown at the top of the folder/file screens, and a `FileCard` component used in both folder listing and search results.

## Relevant files
- `backend_extracted/backend/server/routes.ts:1-50`
- `backend_extracted/backend/shared/curriculum-schema.ts`
- `backend_extracted/backend/shared/schema.ts`
- `examsvalley/lib/api.ts`
- `examsvalley/app/(tabs)/_layout.tsx`
- `examsvalley/app/(tabs)/study.tsx`
- `examsvalley/app/(tabs)/practice.tsx`
- `examsvalley/constants/colors.ts`
- `examsvalley/context/AuthContext.tsx`