import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Lexend_400Regular, Lexend_600SemiBold, Lexend_700Bold } from '@expo-google-fonts/lexend';
import { SourceSans3_400Regular, SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { queryClient } from '@/lib/query-client';
import { isPendingTeacher } from '@/lib/roles';
import { studentRegistrationApi } from '@/lib/api';
import StudentPersonalizationModal, { isStudentPersonalizationComplete } from '@/components/student/StudentPersonalizationModal';

SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const isStudent = user?.role === 'student';

  const { data: registrationCheck, isLoading: registrationLoading } = useQuery({
    queryKey: ['student-registration-check', user?.id],
    queryFn: studentRegistrationApi.check,
    enabled: !!user && isStudent && !isPendingTeacher(user),
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    const onPending = segments[0] === 'pending-approval';

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    } else if (user && isPendingTeacher(user) && !onPending) {
      router.replace('/pending-approval');
    } else if (user && !isPendingTeacher(user) && onPending) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading, segments]);

  const showStudentSetup = !!(
    user &&
    isStudent &&
    !isPendingTeacher(user) &&
    !registrationLoading &&
    !isStudentPersonalizationComplete(registrationCheck?.registration)
  );

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="pending-approval" />
        <Stack.Screen name="admin" />
        <Stack.Screen name="quiz/[id]" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="quiz/mcq" options={{ presentation: 'modal' }} />
        <Stack.Screen name="quiz/mcq-session" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="announcements" />
        <Stack.Screen name="curriculum/index" />
        <Stack.Screen name="curriculum/[boardKey]" />
        <Stack.Screen name="curriculum/[boardKey]/[qualId]" />
        <Stack.Screen name="curriculum/subject/[subjectId]" />
        <Stack.Screen name="curriculum/subject/[subjectId]/[resourceKey]" />
        <Stack.Screen name="curriculum/subject/[subjectId]/topics" />
      </Stack>
      <StudentPersonalizationModal visible={showStudentSetup} userName={user?.name || 'Student'} />
    </>
  );
}

import { NotificationProvider } from '@/components/NotificationToast';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Lexend_400Regular,
    Lexend_600SemiBold,
    Lexend_700Bold,
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <NotificationProvider>
              <AuthProvider>
                <RootLayoutNav />
                <StatusBar style="dark" />
              </AuthProvider>
            </NotificationProvider>
          </QueryClientProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
