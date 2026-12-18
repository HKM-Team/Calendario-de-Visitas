import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Moon, Sun, User } from 'lucide-react';
import {
  FAMILY_PROFILES,
  translateAuthError,
  useAuth,
  type FamilyProfileId,
} from '../context/AuthContext';

export function LoginScreen() {
  const { signInAsProfile } = useAuth();
  const [selectedProfile, setSelectedProfile] = useState<FamilyProfileId>('hindley');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeProfile = FAMILY_PROFILES[selectedProfile];

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');

    if (!password.trim()) {
      setErrorMsg(`Digite a senha de ${activeProfile.name} para entrar.`);
      return;
    }

    setSubmitting(true);
    try {
      await signInAsProfile(selectedProfile, password.trim());
    } catch (err) {
      setErrorMsg(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const profiles: FamilyProfileId[] = ['hindley', 'laine'];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      <div className="max-w-md w-full mx-auto my-auto">
        <div className="mb-8 text-center">
          <div
            className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-slate-900 text-white mb-5"
            aria-hidden="true"
          >
            <div className="flex items-center gap-0.5">
              <Sun className="w-4 h-4 text-amber-300" />
              <Moon className="w-4 h-4 text-blue-300" />
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Convivência
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
            Calendário privado de guarda compartilhada com horários de retirada, entrega e cálculo automático.
          </p>
        </div>

        <main className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 mb-6">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Acesso privado familiar</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Login obrigatório</span>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <fieldset>
              <legend className="block text-sm font-medium text-slate-700 mb-2">
                Quem está acessando?
              </legend>
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Selecionar responsável">
                {profiles.map((id) => {
                  const profile = FAMILY_PROFILES[id];
                  const isSelected = selectedProfile === id;
                  const isFather = id === 'hindley';
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setSelectedProfile(id);
                        setPassword('');
                        if (errorMsg) setErrorMsg('');
                      }}
                      className={`flex flex-col items-start gap-1 p-3.5 rounded-xl border text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                        isSelected
                          ? isFather
                            ? 'border-blue-600 bg-blue-50/60 text-slate-900 focus-visible:ring-blue-600'
                            : 'border-teal-600 bg-teal-50/60 text-slate-900 focus-visible:ring-teal-600'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 focus-visible:ring-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 w-full">
                        <User
                          className={`w-4 h-4 shrink-0 ${
                            isSelected
                              ? isFather
                                ? 'text-blue-700'
                                : 'text-teal-700'
                              : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-bold text-slate-900">{profile.name}</span>
                      </div>
                      <span
                        className={`text-xs font-medium pl-6 ${
                          isSelected
                            ? isFather
                              ? 'text-blue-800'
                              : 'text-teal-800'
                            : 'text-slate-500'
                        }`}
                      >
                        {profile.roleLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Senha de {activeProfile.name}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Digite sua senha"
                  className="w-full h-11 pl-3.5 pr-11 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Verificando acesso...' : `Entrar como ${activeProfile.name}`}
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 text-center leading-relaxed">
            Uso exclusivo de Hindley e Laine. Acesso validado com segurança pelo Firebase.
          </p>
        </main>
      </div>

      <footer className="mt-8 text-center text-xs text-slate-400">
        Convivência · Protegido por Firebase Authentication e Firestore Security Rules
      </footer>
    </div>
  );
}
