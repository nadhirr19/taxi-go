import { useContext } from 'react';
import { AuthContext } from '@/contexts/AuthContext';

/**
 * Access the current auth state and actions from anywhere.
 * Prefer this over importing the context directly.
 */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
