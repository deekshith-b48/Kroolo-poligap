import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { ApiResponse, PaginatedResponse } from '@/types';

// Create axios instance with default config
const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
    timeout: 30000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor to add auth token
  client.interceptors.request.use(
    (config) => {
      // Add auth token if available
      if (typeof window !== 'undefined') {
        const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor for error handling
  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401) {
        // Handle unauthorized - redirect to login
        if (typeof window !== 'undefined') {
          if (typeof window !== 'undefined') {
            localStorage.removeItem('auth-token');
          }
          window.location.href = '/auth/signin';
        }
      }
      return Promise.reject(error);
    }
  );

  return client;
};

export const apiClient = createApiClient();

// Generic API methods
export async function apiGet<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  try {
    const response: AxiosResponse<ApiResponse<T>> = await apiClient.get(url, config);
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

export async function apiPost<T>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  try {
    const response: AxiosResponse<ApiResponse<T>> = await apiClient.post(url, data, config);
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

export async function apiPut<T>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  try {
    const response: AxiosResponse<ApiResponse<T>> = await apiClient.put(url, data, config);
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

export async function apiPatch<T>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  try {
    const response: AxiosResponse<ApiResponse<T>> = await apiClient.patch(url, data, config);
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

export async function apiDelete<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  try {
    const response: AxiosResponse<ApiResponse<T>> = await apiClient.delete(url, config);
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

// File upload method
export async function apiUpload<T>(
  url: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<ApiResponse<T>> {
  try {
    const formData = new FormData();
    formData.append('file', file);

    const config: AxiosRequestConfig = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = (progressEvent.loaded / progressEvent.total) * 100;
          onProgress(Math.round(progress));
        }
      },
    };

    const response: AxiosResponse<ApiResponse<T>> = await apiClient.post(url, formData, config);
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

// Paginated request
export async function apiGetPaginated<T>(
  url: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    filters?: Record<string, any>;
  }
): Promise<PaginatedResponse<T>> {
  try {
    const response: AxiosResponse<PaginatedResponse<T>> = await apiClient.get(url, {
      params,
    });
    return response.data;
  } catch (error: any) {
    throw handleApiError(error);
  }
}

// Error handling
function handleApiError(error: any): Error {
  if (error.response) {
    // Server responded with error status
    const message = error.response.data?.error || error.response.data?.message || 'An error occurred';
    const err = new Error(message);
    (err as any).status = error.response.status;
    (err as any).data = error.response.data;
    return err;
  } else if (error.request) {
    // Request was made but no response received
    return new Error('Network error - please check your connection');
  } else {
    // Something else happened
    return new Error(error.message || 'An unexpected error occurred');
  }
}

// Specific API endpoints
export const authApi = {
  login: (credentials: { email: string; password: string }) =>
    apiPost<{ user: any; token: string }>('/auth/login', credentials),
  
  logout: () =>
    apiPost('/auth/logout'),
  
  getUserInfo: () =>
    apiGet<any>('/auth/userinfo'),
  
  refreshToken: () =>
    apiPost<{ token: string }>('/auth/refresh'),
};

export const documentsApi = {
  upload: (file: File, metadata?: any, onProgress?: (progress: number) => void) => {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata));
    }
    
    return apiClient.post<ApiResponse<any>>('/docs/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = (progressEvent.loaded / progressEvent.total) * 100;
          onProgress(Math.round(progress));
        }
      },
    });
  },
  
  list: (params?: { page?: number; limit?: number; search?: string }) =>
    apiGetPaginated<any>('/docs/list', params),
  
  get: (id: string) =>
    apiGet<any>(`/docs/${id}`),
  
  delete: (id: string) =>
    apiDelete(`/docs/${id}`),
  
  parse: (id: string) =>
    apiPost<any>(`/docs/parse`, { documentId: id }),
};

export const complianceApi = {
  analyzeGaps: (data: { documentId: string; framework: string }) =>
    apiPost<any>('/analyze/gap', data),
  
  getGaps: (params?: { documentId?: string; framework?: string; severity?: string }) =>
    apiGetPaginated<any>('/gaps/list', params ? { filters: params } : undefined),
  
  updateGap: (id: string, data: any) =>
    apiPut<any>(`/gaps/${id}`, data),
  
  deleteGap: (id: string) =>
    apiDelete(`/gaps/${id}`),
};

export const remediationApi = {
  generatePlan: (data: { gaps: string[]; title: string; description?: string }) =>
    apiPost<any>('/remediation/generate', data),
  
  getPlans: (params?: { status?: string; priority?: string }) =>
    apiGetPaginated<any>('/remediation/list', params ? { filters: params } : undefined),
  
  getPlan: (id: string) =>
    apiGet<any>(`/remediation/${id}`),
  
  updatePlan: (id: string, data: any) =>
    apiPut<any>(`/remediation/${id}`, data),
  
  deletePlan: (id: string) =>
    apiDelete(`/remediation/${id}`),
};

export const policyApi = {
  generate: (data: {
    orgName: string;
    framework: string;
    industry?: string;
    tone: string;
    requirements: string[];
  }) =>
    apiPost<any>('/policy/generate', data),
  
  list: (params?: { framework?: string; status?: string }) =>
    apiGetPaginated<any>('/policy/list', params ? { filters: params } : undefined),
  
  get: (id: string) =>
    apiGet<any>(`/policy/${id}`),
  
  update: (id: string, data: any) =>
    apiPut<any>(`/policy/${id}`, data),
  
  delete: (id: string) =>
    apiDelete(`/policy/${id}`),
  
  export: (id: string, format: 'pdf' | 'docx') =>
    apiGet<any>(`/policy/${id}/export?format=${format}`),
};

export const tasksApi = {
  create: (data: any) =>
    apiPost<any>('/tasks/create', data),
  
  list: (params?: {
    status?: string;
    assignedTo?: string;
    type?: string;
    priority?: string;
  }) =>
    apiGetPaginated<any>('/tasks/list', params ? { filters: params } : undefined),
  
  get: (id: string) =>
    apiGet<any>(`/tasks/${id}`),
  
  update: (id: string, data: any) =>
    apiPut<any>(`/tasks/${id}`, data),
  
  delete: (id: string) =>
    apiDelete(`/tasks/${id}`),
  
  addComment: (id: string, comment: string) =>
    apiPost<any>(`/tasks/${id}/comments`, { comment }),
};

export const notificationsApi = {
  list: (params?: { read?: boolean; type?: string }) =>
    apiGetPaginated<any>('/notifications/list', params ? { filters: params } : undefined),
  
  markAsRead: (id: string) =>
    apiPut<any>(`/notifications/${id}/read`),
  
  markAllAsRead: () =>
    apiPut<any>('/notifications/read-all'),
  
  send: (data: {
    clientEmails: string[];
    subject: string;
    message: string;
    policyId?: string;
    documentId?: string;
  }) =>
    apiPost<any>('/notify/send', data),
  
  getStatus: (id: string) =>
    apiGet<any>(`/notify/status/${id}`),
};

export const dashboardApi = {
  getStats: () =>
    apiGet<any>('/dashboard/compliance-metrics'),
  
  getTrends: (params?: { period?: string; framework?: string }) =>
    apiGet<any>('/dashboard/trends', { params }),
  
  getActivity: (params?: { limit?: number; type?: string }) =>
    apiGetPaginated<any>('/dashboard/activity', params ? { 
      limit: params.limit,
      filters: { type: params.type }
    } : undefined),
};

export const organizationApi = {
  getCurrent: () =>
    apiGet<any>('/org/current'),
  
  update: (data: any) =>
    apiPut<any>('/org/current', data),
  
  getMembers: () =>
    apiGet<any[]>('/org/members'),
  
  inviteMember: (data: { email: string; role: string }) =>
    apiPost<any>('/org/members/invite', data),
  
  updateMember: (id: string, data: { role: string }) =>
    apiPut<any>(`/org/members/${id}`, data),
  
  removeMember: (id: string) =>
    apiDelete(`/org/members/${id}`),
};

// WebSocket connection helper
export function createWebSocketConnection(
  onMessage: (message: any) => void,
  onError?: (error: any) => void
): WebSocket | null {
  if (typeof window === 'undefined') return null;
  
  const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001';
  const ws = new WebSocket(wsUrl);
  
  ws.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      onMessage(message);
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  };
  
  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    if (onError) onError(error);
  };
  
  ws.onclose = () => {
    console.log('WebSocket connection closed');
  };
  
  return ws;
}
