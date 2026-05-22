import { renderHook } from '@testing-library/react-native';
import { useRoleRoutes } from '../useRoleRoutes';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSegments } from 'expo-router';

jest.mock('@/context/AuthContext');
jest.mock('expo-router');

describe('useRoleRoutes', () => {
  const mockUseAuth = useAuth as jest.Mock;
  const mockUseRouter = useRouter as jest.Mock;
  const mockUseSegments = useSegments as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return student routes when user is a student', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'student' } });
    mockUseSegments.mockReturnValue(['(tabs)']);

    const { result } = renderHook(() => useRoleRoutes());

    expect(result.current.some(r => r.name === 'index')).toBe(true);
    expect(result.current.some(r => r.name === 'admin')).toBe(false);
  });

  it('should return teacher routes when user is a teacher', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'teacher' } });
    mockUseSegments.mockReturnValue(['(tabs)']);

    const { result } = renderHook(() => useRoleRoutes());

    expect(result.current.some(r => r.name === 'teacher')).toBe(true);
  });

  it('should return admin routes when user is an admin', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'admin' } });
    mockUseSegments.mockReturnValue(['(tabs)']);

    const { result } = renderHook(() => useRoleRoutes());

    expect(result.current.some(r => r.name === 'admin')).toBe(true);
  });
});
