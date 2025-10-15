import axios from 'axios';
import type { 
  LoginData, 
  RegisterData, 
  CreatePollData, 
  VoteData,
  AuthResponse,
  User,
  Poll,
  PollResult
} from '../types';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const sessionId = localStorage.getItem('poll_session_id');
    if (sessionId) {
      config.headers['X-Session-Id'] = sessionId;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
export const authAPI = {
  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', data);
    return response.data;
  },
  login: async (data: LoginData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', data);
    return response.data;
  },
  getMe: async (): Promise<{ user: User }> => {
    const response = await api.get<{ user: User }>('/auth/me');
    return response.data;
  },
};
export const pollsAPI = {
  getAll: async (status?: 'active' | 'inactive'): Promise<{ count: number; polls: Poll[] }> => {
    const response = await api.get<{ count: number; polls: Poll[] }>('/polls', {
      params: { status },
    });
    return response.data;
  },
  getByShareToken: async (token: string): Promise<{ poll: Poll; hasVoted: boolean; votedAnswers: string[] }> => {
    const response = await api.get<{ poll: Poll; hasVoted: boolean; votedAnswers: string[] }>(`/polls/share/${token}`);
    return response.data;
  },
  voteByShareToken: async (token: string, data: VoteData): Promise<{ message: string; sessionId?: string }> => {
    const response = await api.post<{ message: string; sessionId?: string }>(`/polls/share/${token}/vote`, data);
    if (response.data.sessionId) {
      localStorage.setItem('poll_session_id', response.data.sessionId);
    }
    return response.data;
  },
  getResultsByShareToken: async (token: string): Promise<PollResult> => {
    const response = await api.get<PollResult>(`/polls/share/${token}/results`);
    return response.data;
  },
  getById: async (id: string): Promise<{ poll: Poll; hasVoted: boolean; votedOptions: string[] }> => {
    const response = await api.get<{ poll: Poll; hasVoted: boolean; votedOptions: string[] }>(`/polls/${id}`);
    return response.data;
  },
  create: async (data: CreatePollData): Promise<{ message: string; poll: Poll }> => {
    const response = await api.post<{ message: string; poll: Poll }>('/polls', data);
    return response.data;
  },
  vote: async (pollId: string, data: VoteData): Promise<{ message: string; poll: Poll }> => {
    const response = await api.post<{ message: string; poll: Poll }>(`/polls/${pollId}/vote`, data);
    return response.data;
  },
  getResults: async (id: string): Promise<PollResult> => {
    const response = await api.get<PollResult>(`/polls/${id}/results`);
    return response.data;
  },
  getVotesDetails: async (id: string): Promise<any> => {
    const response = await api.get(`/polls/${id}/votes-details`);
    return response.data;
  },
  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete<{ message: string }>(`/polls/${id}`);
    return response.data;
  },
  updateStatus: async (id: string, isActive: boolean): Promise<{ message: string; poll: Poll }> => {
    const response = await api.patch<{ message: string; poll: Poll }>(`/polls/${id}/status`, { isActive });
    return response.data;
  },
};
export default api;
