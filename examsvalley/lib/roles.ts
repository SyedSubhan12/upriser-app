import type { UserRole, User } from '@/context/AuthContext';

export type CanonicalRole = 'student' | 'teacher' | 'admin';

export function canonicalRole(role?: UserRole | string | null): CanonicalRole {
  if (role === 'admin') return 'admin';
  if (role === 'teacher' || role === 'educator') return 'teacher';
  return 'student';
}

export function isStudent(user: { role: UserRole } | null | undefined): boolean {
  return canonicalRole(user?.role) === 'student';
}
export function isTeacher(user: { role: UserRole } | null | undefined): boolean {
  return canonicalRole(user?.role) === 'teacher';
}
export function isAdmin(user: { role: UserRole } | null | undefined): boolean {
  return canonicalRole(user?.role) === 'admin';
}

export function hasRole(
  user: { role: UserRole } | null | undefined,
  allowed: CanonicalRole[],
): boolean {
  if (!user) return false;
  return allowed.includes(canonicalRole(user.role));
}

export function defaultRouteForRole(role?: UserRole | string | null): string {
  return '/(tabs)';
}

export type TabKey = 'index' | 'practice' | 'study' | 'library' | 'profile';

export function visibleTabsForRole(role?: UserRole | string | null): Record<TabKey, boolean> {
  const r = canonicalRole(role);
  if (r === 'student') {
    return { index: true, practice: true, study: true, library: true, profile: true };
  }
  if (r === 'teacher') {
    return { index: true, practice: false, study: false, library: true, profile: true };
  }
  return { index: true, practice: false, study: false, library: false, profile: true };
}

export function isPendingTeacher(user: User | null | undefined): boolean {
  if (!user) return false;
  return canonicalRole(user.role) === 'teacher' && user.isApproved === false;
}
