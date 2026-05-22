import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, LoginResponse, ApiUser } from '@/lib/api';

export type UserRole = 'student' | 'educator' | 'teacher' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  username?: string;
  bio?: string;
  isApproved?: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string, role?: UserRole) => Promise<void>;
  loginWithGoogle: (idToken?: string, accessToken?: string) => Promise<void>;
  register: (name: string, email: string, password: string, role?: UserRole) => Promise<{ requiresEmailVerification?: boolean; message?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function mapRole(role: string): UserRole {
  if (role === 'teacher') return 'educator';
  if (role === 'admin') return 'admin';
  return 'student';
}

async function persistUser(data: LoginResponse): Promise<User> {
  await AsyncStorage.setItem('examsvalley_token', data.token);
  const mapped: User = {
    id: data.id,
    name: data.name,
    email: data.email,
    role: mapRole(data.role),
    avatar: data.avatar,
    username: data.username,
    bio: data.bio,
    isApproved: data.isApproved,
  };
  await AsyncStorage.setItem('examsvalley_user', JSON.stringify(mapped));
  return mapped;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadUser();
  }, []);

  async function loadUser() {
    try {
      const stored = await AsyncStorage.getItem('examsvalley_user');
      const token = await AsyncStorage.getItem('examsvalley_token');
      if (stored && token) {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        try {
          const fresh = await api.get<ApiUser>('/api/auth/me');
          const mapped: User = {
            id: fresh.id,
            name: fresh.name,
            email: fresh.email,
            role: mapRole(fresh.role),
            avatar: fresh.avatar,
            username: fresh.username,
            bio: fresh.bio,
            isApproved: fresh.isApproved,
          };
          setUser(mapped);
          await AsyncStorage.setItem('examsvalley_user', JSON.stringify(mapped));
        } catch {
          await AsyncStorage.removeItem('examsvalley_user');
          await AsyncStorage.removeItem('examsvalley_token');
          setUser(null);
        }
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }

  async function login(email: string, password: string, _role?: UserRole) {
    const data = await api.post<LoginResponse>('/api/auth/login', { email, password });
    if (!data.token) throw new Error('No token received from server');
    const mapped = await persistUser(data);
    setUser(mapped);
  }

  async function loginWithGoogle(idToken?: string, accessToken?: string) {
    if (!idToken && !accessToken) {
      throw new Error('Google sign-in did not return a valid token');
    }
    const data = await api.post<LoginResponse>('/api/auth/google/mobile', { idToken, accessToken });
    if (!data.token) throw new Error('No token received from server');
    const mapped = await persistUser(data);
    setUser(mapped);
  }

  async function register(name: string, email: string, password: string, role?: UserRole): Promise<{ requiresEmailVerification?: boolean; message?: string }> {
    const backendRole = (role === 'educator') ? 'teacher' : 'student';
    const data = await api.post<any>('/api/auth/register', { name, email, password, role: backendRole });

    if (data.requiresEmailVerification) {
      return { requiresEmailVerification: true, message: data.message };
    }

    if (data.token) {
      const mapped = await persistUser(data);
      setUser(mapped);
    }

    return {};
  }

  async function logout() {
    await AsyncStorage.removeItem('examsvalley_user');
    await AsyncStorage.removeItem('examsvalley_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, loginWithGoogle, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
