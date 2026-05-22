import { useAuth } from '@/context/AuthContext';
import { canonicalRole, visibleTabsForRole, TabKey } from '@/lib/roles';

export interface TabConfig {
  name: string;
  title: string;
  icon: string;
  focusedIcon: string;
  visible: boolean;
}

export function useRoleRoutes() {
  const { user } = useAuth();
  const role = canonicalRole(user?.role);
  const visible = visibleTabsForRole(role);

  const tabs: Record<TabKey, TabConfig> = {
    index: {
      name: 'index',
      title: role === 'admin' ? 'Overview' : role === 'teacher' ? 'Dashboard' : 'Home',
      icon: 'home-outline',
      focusedIcon: 'home',
      visible: visible.index,
    },
    practice: {
      name: 'practice',
      title: 'Practice',
      icon: 'library-outline',
      focusedIcon: 'library',
      visible: visible.practice,
    },
    library: {
      name: 'library',
      title: 'Library',
      icon: 'folder-open-outline',
      focusedIcon: 'folder-open',
      visible: visible.library,
    },
    profile: {
      name: 'profile',
      title: 'Profile',
      icon: 'person-outline',
      focusedIcon: 'person',
      visible: visible.profile,
    },
  };

  return {
    role,
    tabs: Object.values(tabs),
    visibleTabs: visible,
  };
}
