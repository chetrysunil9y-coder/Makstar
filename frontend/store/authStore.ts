import { create } from 'zustand';

interface User {
  _id: string;
  email: string;
  name: string;
  age?: number;
  address?: string;
  profileImage?: string;
  role: 'user' | 'owner' | 'admin' | 'moderator' | 'analyst';
  followers: string[];
  following: string[];
  videoCount: number;
  totalLikes: number;
  totalViews: number;
  isMonetized: boolean;
  walletBalance: number;
  firebaseUid: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  setLoading: (loading) => set({ isLoading: loading }),
  logout: () => set({ user: null, token: null }),
}));