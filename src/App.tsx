import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CustodyWorkspace } from './components/CustodyWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';

function AppGate() {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div
        className="min-h-screen bg-slate-50 flex items-center justify-center p-6"
        aria-busy="true"
        aria-label="Verificando sessão"
      >
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600 font-medium">Verificando acesso...</p>
        </div>
      </div>
    );
  }

  // Zero calendar data or components are rendered before authentication is confirmed
  if (!user) {
    return <LoginScreen />;
  }

  return <CustodyWorkspace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
