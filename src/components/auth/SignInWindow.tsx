import React from 'react';
import { Sprout } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function GoogleLogoIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export function SignInWindow() {
  const { authReady, signingIn, authError, signInWithGoogle, clearAuthError } = useAuth();

  return (
    <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl bg-white border border-[#E2E8E5] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & FPO Context Panel */}
        <div className="lg:col-span-5 bg-[#0B3224] text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#175E45] flex items-center justify-center shrink-0">
                <Sprout className="w-5 h-5 text-[#D9F2E6]" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">Farmer360</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl font-bold leading-snug tracking-tight text-white">
                Indian Agribusiness FPO Operations Workspace
              </h1>
              <p className="text-sm text-white/75 leading-relaxed">
                Manage member farmers, Kharif &amp; Rabi crop cycles, input procurement, buyer
                sales orders, agronomy support, and dynamic settlement reports.
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-white/12 space-y-3">
            <p className="text-xs font-semibold text-white/95">Malwa Pragati Kisan FPO</p>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-white/55">Cluster Region</p>
                <p className="text-white/90 font-medium mt-0.5">Sehore &amp; Dewas, MP</p>
              </div>
              <div>
                <p className="text-white/55">CRM Modules</p>
                <p className="text-white/90 font-medium mt-0.5">7 Connected Views</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Google Sign-In Panel */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          {!authReady ? (
            <div className="py-10 space-y-3">
              <div className="h-5 w-44 bg-[#EEF2F0] rounded animate-pulse" />
              <div className="h-4 w-64 bg-[#F6F8F7] rounded animate-pulse" />
              <div className="h-11 w-full bg-[#F6F8F7] rounded-lg animate-pulse mt-4" />
            </div>
          ) : (
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#111C17] tracking-tight">
                  Sign in to Farmer360
                </h2>
                <p className="text-sm text-[#5B6E65] mt-1.5 leading-relaxed">
                  Use your Google account to access the FPO workspace and keep your staff session
                  verified.
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] flex items-start justify-between gap-3"
                >
                  <span>{authError}</span>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="text-[#991B1B]/70 hover:text-[#991B1B] text-xs font-semibold shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void signInWithGoogle()}
                  className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#111C17] bg-white hover:bg-[#F6F8F7] border border-[#CBD5D0] rounded-lg transition-colors flex items-center justify-center gap-3 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3224] focus-visible:ring-offset-2 whitespace-nowrap"
                >
                  <GoogleLogoIcon />
                  <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
                </button>
              </div>

              <div className="pt-5 border-t border-[#E2E8E5] space-y-2 text-xs text-[#5B6E65]">
                <p className="font-semibold text-[#33453D]">Workspace Access Summary</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Google Verified Sign-In</span>
                  <span aria-hidden="true">·</span>
                  <span>24 Seeded Farmer Records</span>
                  <span aria-hidden="true">·</span>
                  <span>Local Browser Persistence</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
