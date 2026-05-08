import { QueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';

export function getApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'web') {
    return '';
  }
  return process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}` : 'http://localhost:5000';
}

async function defaultFetcher(url: string) {
  const fullUrl = url.startsWith('http') ? url : `${getApiUrl()}${url}`;
  const res = await fetch(fullUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function apiRequest(method: string, url: string, body?: unknown) {
  const fullUrl = url.startsWith('http') ? url : `${getApiUrl()}${url}`;
  const res = await fetch(fullUrl, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: ({ queryKey }) => defaultFetcher(queryKey[0] as string),
      retry: 1,
      staleTime: 1000 * 60 * 5,
    },
  },
});
