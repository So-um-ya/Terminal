import { createContext } from 'react';
import type { User } from '../../types';

export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (partial: Partial<User>) => void;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | null>(null);
