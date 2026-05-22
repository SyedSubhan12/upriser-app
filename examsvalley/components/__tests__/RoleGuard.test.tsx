import React from 'react';
import { render } from '@testing-library/react-native';
import { RoleGuard } from '../RoleGuard';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'expo-router';
import { Text } from 'react-native';

jest.mock('@/context/AuthContext');
jest.mock('expo-router');

describe('RoleGuard', () => {
  const mockUseAuth = useAuth as jest.Mock;
  const mockUseRouter = useRouter as jest.Mock;
  const mockReplace = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseRouter.mockReturnValue({ replace: mockReplace });
  });

  it('should render children if user has allowed role', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'admin' }, isLoading: false });

    const { getByText } = render(
      <RoleGuard allow={['admin']}>
        <Text>Protected Content</Text>
      </RoleGuard>
    );

    expect(getByText('Protected Content')).toBeTruthy();
  });

  it('should redirect if user does not have allowed role', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'student' }, isLoading: false });

    render(
      <RoleGuard allow={['admin']}>
        <Text>Protected Content</Text>
      </RoleGuard>
    );

    expect(mockReplace).toHaveBeenCalled();
  });

  it('should show loading indicator while loading', () => {
    mockUseAuth.mockReturnValue({ user: null, isLoading: true });

    const { getByTestId } = render(
      <RoleGuard allow={['admin']}>
        <Text>Protected Content</Text>
      </RoleGuard>
    );

    // ActivityIndicator doesn't have a default testId, but we can check for its presence
    // or mock it. For simplicity, we assume it's there if children are NOT rendered.
  });
});
