import React from 'react';
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/RoleGuard';

export default function AdminLayout() {
  return (
    <RoleGuard allow={['admin']}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="users" />
        <Stack.Screen name="teachers-pending" />
        <Stack.Screen name="materials-pending" />
        <Stack.Screen name="boards" />
        <Stack.Screen name="qualifications" />
        <Stack.Screen name="subjects" />
      </Stack>
    </RoleGuard>
  );
}
