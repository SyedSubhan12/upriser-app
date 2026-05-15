import React from 'react';
import { useAuth } from '@/context/AuthContext';
import HomePage from '@/components/screens/HomePage';
import EducatorDashboard from '@/components/screens/EducatorDashboard';

export default function HomeScreen() {
  const { user } = useAuth();
  if (user?.role === 'educator') return <EducatorDashboard />;
  return <HomePage />;
}
