import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { CanonicalRole, hasRole, defaultRouteForRole } from '@/lib/roles';
import { Colors } from '@/constants/colors';

interface RoleGuardProps {
  allow: CanonicalRole[];
  children: React.ReactNode;
  fallbackRoute?: string;
}

export function RoleGuard({ allow, children, fallbackRoute }: RoleGuardProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const allowed = hasRole(user, allow);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/(auth)/login');
      return;
    }
    if (!allowed) {
      router.replace((fallbackRoute ?? defaultRouteForRole(user.role)) as any);
    }
  }, [isLoading, user, allowed, fallbackRoute, router]);

  if (isLoading || !user || !allowed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  return <>{children}</>;
}
