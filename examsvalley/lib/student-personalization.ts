import { CurriculumSubject, StudentRegistration } from '@/lib/api';

function normalize(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

function matchesSavedSubject(savedSubject: string, subject: CurriculumSubject): boolean {
  const normalized = normalize(savedSubject);
  if (!normalized) return false;

  return (
    normalize(subject.subjectName) === normalized ||
    normalize(subject.subjectCode) === normalized ||
    normalize(subject.slug) === normalized.replace(/\s+/g, '-')
  );
}

function subjectContentScore(subject: CurriculumSubject): number {
  return (subject.resourceFileCount || 0) + (subject.resourceNodeCount || 0);
}

function resolveSavedSubject(savedSubject: string, subjects: CurriculumSubject[] = []): CurriculumSubject | null {
  const normalized = normalize(savedSubject);
  const normalizedSlug = normalized.replace(/\s+/g, '-');
  const candidates = subjects.filter(subject => matchesSavedSubject(savedSubject, subject));

  if (candidates.length === 0) return null;

  return [...candidates].sort((a, b) => {
    const aDirectCodeMatch = normalize(a.subjectCode) === normalized ? 1 : 0;
    const bDirectCodeMatch = normalize(b.subjectCode) === normalized ? 1 : 0;
    if (aDirectCodeMatch !== bDirectCodeMatch) return bDirectCodeMatch - aDirectCodeMatch;

    const aDirectSlugMatch = normalize(a.slug) === normalizedSlug ? 1 : 0;
    const bDirectSlugMatch = normalize(b.slug) === normalizedSlug ? 1 : 0;
    if (aDirectSlugMatch !== bDirectSlugMatch) return bDirectSlugMatch - aDirectSlugMatch;

    return subjectContentScore(b) - subjectContentScore(a);
  })[0];
}

export function getRegisteredSubjectNames(registration?: StudentRegistration | null): string[] {
  return (registration?.subject || '')
    .split(',')
    .map(subject => subject.trim())
    .filter(Boolean);
}

export function resolveRegisteredSubject(
  registration?: StudentRegistration | null,
  subjects: CurriculumSubject[] = []
): CurriculumSubject | null {
  const savedSubject = getRegisteredSubjectNames(registration)[0];
  if (!savedSubject) return null;

  return resolveSavedSubject(savedSubject, subjects);
}

export function resolveRegisteredSubjects(
  registration?: StudentRegistration | null,
  subjects: CurriculumSubject[] = []
): CurriculumSubject[] {
  const seen = new Set<string>();

  return getRegisteredSubjectNames(registration)
    .map(savedSubject => resolveSavedSubject(savedSubject, subjects))
    .filter((subject): subject is CurriculumSubject => {
      if (!subject || seen.has(subject.id)) return false;
      seen.add(subject.id);
      return true;
    });
}
