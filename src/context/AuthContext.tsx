import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, testFirestoreConnection } from '../firebase';

export type FamilyProfileId = 'hindley' | 'laine';

export interface FamilyProfile {
  id: FamilyProfileId;
  name: string;
  roleLabel: string;
  email: string;
}

export const FAMILY_PROFILES: Record<FamilyProfileId, FamilyProfile> = {
  hindley: {
    id: 'hindley',
    name: 'Hindley',
    roleLabel: 'Pai',
    email: 'hindley@convivencia.app',
  },
  laine: {
    id: 'laine',
    name: 'Laine',
    roleLabel: 'Mãe',
    email: 'laine@convivencia.app',
  },
};

export function getActiveProfileLabel(email?: string | null): string {
  if (!email) return '';
  const normalized = email.trim().toLowerCase();
  const match = Object.values(FAMILY_PROFILES).find((p) => p.email === normalized);
  return match ? `${match.name} (${match.roleLabel})` : email;
}

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  signInAsProfile: (profileId: FamilyProfileId, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Senha incorreta ou conta ainda não cadastrada no painel do Firebase.';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada no painel do Firebase.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.';
    case 'auth/operation-not-allowed':
      return 'O login por E-mail e Senha ainda precisa ser ativado no Console do Firebase (Authentication > Sign-in method).';
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet. Verifique sua rede e tente novamente.';
    default:
      return 'Não foi possível entrar agora. Tente novamente em instantes.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (firebaseUser) {
        void testFirestoreConnection();
      }
    });
    return unsubscribe;
  }, []);

  const signInAsProfile = async (
    profileId: FamilyProfileId,
    password: string,
  ): Promise<void> => {
    const profile = FAMILY_PROFILES[profileId];
    await signInWithEmailAndPassword(auth, profile.email, password);
  };

  const logout = async (): Promise<void> => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, authLoading, signInAsProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return ctx;
}
