import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

function getBaseUrl(): string {
  if (Platform.OS !== 'web') {
    return 'http://localhost:3001';
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:3001';
    }
    const port3001Host = host.replace(/-00-/, '-3001-00-');
    return `https://${port3001Host}`;
  }
  return 'http://localhost:3001';
}

export let API_BASE = getBaseUrl();

async function getToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem('examsvalley_token');
  } catch {
    return null;
  }
}

export async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE}${path}`;
  const res = await fetch(url, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body?.error || body?.message || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export interface LoginResponse {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  token: string;
  isApproved?: boolean;
  isEmailVerified?: boolean;
}

export interface RegisterResponse {
  id?: string;
  name?: string;
  email: string;
  role: string;
  token?: string;
  requiresEmailVerification?: boolean;
  message?: string;
}

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  isApproved?: boolean;
}

export interface Subject {
  id: string;
  subjectName: string;
  name: string;
  subjectCode?: string;
  code?: string;
  isActive?: boolean;
}

export interface Board {
  id: string;
  name: string;
  shortName?: string;
  isEnabled?: boolean;
}

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  subjectId?: string;
  creatorId?: string;
  timeLimit?: number;
  isPublished?: boolean;
  isActive?: boolean;
  duration?: number;
  createdAt?: string;
  questionCount?: number;
}

export interface McqQuestion {
  id: string;
  questionText: string;
  options: { label: string; text: string }[];
  difficulty?: string;
  marks?: number;
  tags?: string[];
  bloomsLevel?: string;
}

export interface McqSession {
  id: string;
  userId: string;
  subjectId: string;
  mode: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  completedAt?: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  type?: string;
  priority?: string;
  authorId?: string;
  authorName?: string;
  createdAt?: string;
  isPublished?: boolean;
}

export interface McqSessionResult {
  session: McqSession;
  questions: McqQuestion[];
}

export interface AnswerResult {
  isCorrect: boolean;
  correctOptionIndex: number;
  explanation?: string;
  aiFeedback?: string;
}

export interface QuizQuestion {
  id: string;
  quizId: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
  order?: number;
  marks?: number;
}

export interface Material {
  id: string;
  title: string;
  description?: string;
  type?: string;
  fileUrl?: string;
  fileSize?: number;
  subjectId?: string;
  uploaderId?: string;
  status?: string;
  createdAt?: string;
}

export interface Assignment {
  id: string;
  title: string;
  description?: string;
  boardId: string;
  subjectId: string;
  topicId?: string;
  dueDate?: string;
  totalMarks?: number;
  creatorId?: string;
  attachmentUrl?: string;
  isActive?: boolean;
  createdAt?: string;
  submission?: Submission | null;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  status: 'pending' | 'submitted' | 'graded';
  submittedAt?: string;
  grade?: number;
  feedback?: string;
}
