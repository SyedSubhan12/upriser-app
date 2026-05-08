import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'student' | 'educator';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string, role?: UserRole) => Promise<void>;
  register: (name: string, email: string, password: string, role?: UserRole) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadUser();
  }, []);

  async function loadUser() {
    try {
      const stored = await AsyncStorage.getItem('examsvalley_user');
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch (e) {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }

  async function login(email: string, _password: string, role: UserRole = 'student') {
    const mockUser: User = {
      id: Date.now().toString(),
      name: role === 'educator' ? 'Dr. Smith' : 'Alex Johnson',
      email,
      role,
    };
    await AsyncStorage.setItem('examsvalley_user', JSON.stringify(mockUser));
    setUser(mockUser);
  }

  async function register(name: string, email: string, _password: string, role: UserRole = 'student') {
    const mockUser: User = {
      id: Date.now().toString(),
      name,
      email,
      role,
    };
    await AsyncStorage.setItem('examsvalley_user', JSON.stringify(mockUser));
    setUser(mockUser);
  }

  async function logout() {
    await AsyncStorage.removeItem('examsvalley_user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
