import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

function getBaseUrl(): string {
  // Explicit override — set EXPO_PUBLIC_API_URL in Replit secrets for Expo Go access
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS !== 'web') {
    // Native (Expo Go / standalone): localhost won't work on a real device
    return 'http://localhost:3001';
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:3001';
    }
    return `https://${host}:3001`;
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
    ...(options.headers as Record<string, string>),
  };

  // Only set application/json if we're not sending FormData
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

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
  upload: <T>(path: string, formData: FormData) =>
    request<T>(path, {
      method: 'POST',
      body: formData,
      headers: {}, // Let the browser/native fetch set the boundary
    }),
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
  username?: string;
  bio?: string;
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
  username?: string;
  bio?: string;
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
  boardId?: string;
  subjectId?: string;
  creatorId?: string;
  timeLimit?: number;
  isPublished?: boolean;
  isActive?: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  duration?: number;
  createdAt?: string;
  questionCount?: number;
}

export interface QuizAttempt {
  id?: string;
  quizId: string;
  userId: string;
  score: number;
  totalMarks: number;
  answers: string[];
  startedAt?: string;
  completedAt?: string;
  duration?: number;
}

export interface QuizStats {
  [quizId: string]: {
    count: number;
    latestScore: number;
    latestAt: string | null;
  };
}

export interface McqQuestion {
  id: string;
  questionText: string;
  options: { label: string; text: string }[];
  questionNumber?: number;
  sourceFileId?: string;
  sourceMsFileId?: string;
  parseStatus?: string;
  parseWarnings?: string[];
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
  score?: number;
  settings?: Record<string, unknown>;
  startedAt?: string;
  completedAt?: string;
}

export interface PastPaperSessionPayload {
  subjectId: string;
  year?: number;
  session?: string;
  paper?: number;
  variant?: number;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  source: 'digitized' | 'answer-sheet';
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

export interface CurriculumBoard {
  id: string;
  boardKey: string;
  displayName: string;
  fullName: string;
  description?: string;
  logoUrl?: string;
  sortOrder: number;
  isEnabled: boolean;
}

export interface Qualification {
  id: string;
  boardId: string;
  qualKey: string;
  displayName: string;
  hasBranching: boolean;
  sortOrder: number;
}

export interface Branch {
  id: string;
  qualId: string;
  branchKey: string;
  displayName: string;
}

export interface CurriculumSubject {
  id: string;
  boardId: string;
  qualId: string;
  branchId?: string;
  subjectName: string;
  subjectCode?: string;
  versionTag?: string;
  slug: string;
  sortKey: string;
  description?: string;
  icon?: string;
  isActive: boolean;
  resourceNodeCount?: number;
  resourceFileCount?: number;
}

export interface StudentRegistration {
  id: string;
  userId: string;
  name: string;
  fatherName?: string | null;
  age?: number | null;
  phoneNumber?: string | null;
  board?: string | null;
  qualifications?: string | null;
  subject?: string | null;
  schoolName?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  registrationCompletedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface StudentRegistrationCheck {
  hasRegistration: boolean;
  registration: StudentRegistration | null;
}

export interface StudentOnboardingPayload {
  name: string;
  board: string;
  qualifications: string;
  subject: string;
}

export interface ResourceCategory {
  id: string;
  resourceKey: string;
  displayName: string;
  icon: string;
  sortOrder: number;
}

export interface ResourceNode {
  id: string;
  subjectId: string;
  resourceKey: string;
  parentNodeId?: string;
  title: string;
  nodeType: string;
  meta?: Record<string, unknown>;
  sortOrder: number;
}

export interface FileAsset {
  id: string;
  subjectId: string;
  resourceKey: string;
  nodeId: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
  fileType: string;
  year?: number;
  session?: string;
  paper?: number;
  variant?: number;
  objectKey?: string;
  url?: string;
  isPublic: boolean;
  downloadCount: number;
}

export interface Topic {
  id: string;
  name: string;
  subjectId: string;
  parentId?: string;
  order: number;
  description?: string;
  isActive: boolean;
}

export const curriculumApi = {
  getBoards: (): Promise<CurriculumBoard[]> =>
    api.get<CurriculumBoard[]>('/api/curriculum/boards'),

  getQualifications: (boardKey: string): Promise<Qualification[]> =>
    api.get<Qualification[]>(`/api/curriculum/boards/${boardKey}/qualifications`),

  getBranches: (qualId: string): Promise<Branch[]> =>
    api.get<Branch[]>(`/api/curriculum/qualifications/${qualId}/branches`),

  getSubjects: (qualId: string, branchId?: string): Promise<CurriculumSubject[]> => {
    const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return api.get<CurriculumSubject[]>(`/api/curriculum/qualifications/${qualId}/subjects${qs}`);
  },

  getAllSubjects: (): Promise<CurriculumSubject[]> =>
    api.get<CurriculumSubject[]>('/api/curriculum/subjects'),

  getResourceCategories: (): Promise<ResourceCategory[]> =>
    api.get<ResourceCategory[]>('/api/curriculum/resource-categories'),

  getResourceNodes: (
    subjectId: string,
    resourceKey: string,
    parentNodeId: string | null
  ): Promise<ResourceNode[]> => {
    const qs = parentNodeId ? `?parentNodeId=${encodeURIComponent(parentNodeId)}` : '';
    return api.get<ResourceNode[]>(
      `/api/curriculum/subjects/${subjectId}/resource/${resourceKey}/nodes${qs}`
    );
  },

  getNodeFiles: (nodeId: string): Promise<FileAsset[]> =>
    api.get<FileAsset[]>(`/api/curriculum/nodes/${nodeId}/files`),

  getAllFiles: (subjectId: string, resourceKey: string): Promise<FileAsset[]> =>
    api.get<FileAsset[]>(`/api/curriculum/subjects/${subjectId}/resource/${resourceKey}/files`),

  getTopics: (subjectId: string): Promise<Topic[]> =>
    api.get<Topic[]>(`/api/curriculum/topics?subjectId=${encodeURIComponent(subjectId)}`),

  getFileRawUrl: (fileId: string): string =>
    `${API_BASE}/api/curriculum/files/${fileId}/raw`,
};

export const studentRegistrationApi = {
  get: (): Promise<StudentRegistration | null> =>
    api.get<StudentRegistration | null>('/api/student/registration'),

  check: (): Promise<StudentRegistrationCheck> =>
    api.get<StudentRegistrationCheck>('/api/student/registration/check'),

  saveOnboarding: (payload: StudentOnboardingPayload): Promise<StudentRegistration> =>
    api.post<StudentRegistration>('/api/student/registration', payload),
};
