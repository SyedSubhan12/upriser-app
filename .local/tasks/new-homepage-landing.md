# Replace Home Tab with New Landing HomePage

## What & Why
Replace the current student home screen with the new marketing-style `HomePage` component provided by the user. This new screen greets all users with an animated hero section, board selection tiles (CAIE, Pearson, IB), and a features overview — giving the app a polished, app-store-quality first impression.

## Done looks like
- Opening the app and navigating to the home tab shows the new `HomePage` layout
- The hero section displays with a fade-in animation, "Your Complete Study Companion" pill badge, headline, subheading, and two CTA buttons
- In light mode, an animated marquee scrolls "Past Papers • Study Notes • Timetables • Syllabus" across the hero
- Animated background blobs appear in both light and dark mode
- The "Choose Your Board" section shows live board tiles (CAIE, Pearson, IB) fetched from the API, with skeleton loaders while loading
- Each board tile navigates to `/curriculum/[boardKey]` on press
- "Explore Curricula" button navigates to `/curriculum`
- "Search Subjects" button navigates to `/(tabs)/study` or `/curriculum`
- The features section at the bottom lists Past Papers, Study Notes, Timetables, and Syllabus Guide cards
- Dark mode is fully supported with correct colours and contrast throughout
- The educator dashboard remains unchanged (only the student home path is replaced)

## Out of scope
- Changes to the EducatorDashboard component
- Authentication flow changes
- Any new API endpoints (uses existing `/api/curriculum/boards`)
- Navigation changes to other tabs

## Steps
1. **Create `HomePage` component** — Add a new file `examsvalley/components/screens/HomePage.tsx` containing the full `HomePage` component from the user's attached code, adapted for Expo Router (replace `useNavigation` with `useRouter` from `expo-router`, map 'Curriculum' → `/curriculum`, 'Board' → `/curriculum/[boardKey]`, 'Subjects' → `/curriculum`). Use the existing `api` client from `@/lib/api` for the boards fetch and ensure `@tanstack/react-query` is used for data fetching.

2. **Wire up the home tab** — Update `examsvalley/app/(tabs)/index.tsx` to render `HomePage` for student users (replacing `StudentHome`) while keeping `EducatorDashboard` for educator users. Import `HomePage` from `@/components/screens/HomePage`.

3. **Verify navigation routes** — Confirm that pressing board tiles and CTA buttons routes correctly to existing curriculum screens (`/curriculum/index.tsx`, `/curriculum/[boardKey].tsx`). Fix any route path mismatches so navigation works without errors.

## Relevant files
- `examsvalley/app/(tabs)/index.tsx`
- `examsvalley/components/screens/StudentHome.tsx`
- `examsvalley/components/screens/EducatorDashboard.tsx`
- `examsvalley/app/curriculum/index.tsx`
- `examsvalley/app/curriculum/[boardKey].tsx`
- `examsvalley/lib/api.ts`
- `examsvalley/context/AuthContext.tsx`
