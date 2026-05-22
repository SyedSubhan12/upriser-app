import React from 'react';
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/RoleGuard';

export default function TeacherLayout() {
  return (
    <RoleGuard allow={['teacher', 'admin']}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="materials/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="quizzes/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="assignments/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="submissions" />
        <Stack.Screen name="tutor-registration" />
      </Stack>
    </RoleGuard>
  );
}
