import React from 'react';
import { useAuth } from '@/context/AuthContext';
import HomePage from '@/components/screens/HomePage';
import EducatorDashboard from '@/components/screens/EducatorDashboard';
import AdminOverview from '@/components/screens/AdminOverview';
import { canonicalRole } from '@/lib/roles';

export default function HomeScreen() {
  const { user } = useAuth();
  const role = canonicalRole(user?.role);
  if (role === 'admin') return <AdminOverview />;
  if (role === 'teacher') return <EducatorDashboard />;
  return <HomePage />;
}
