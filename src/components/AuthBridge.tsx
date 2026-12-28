import {
  ClerkProvider,
  SignIn,
  SignUp,
  useAuth as useClerkAuth,
  useClerk,
  useUser as useClerkUser,
} from '@clerk/clerk-react';
import { X } from 'lucide-react';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPreviewSession, fetchCurrentUser } from '../lib/api';
import type { DbUser, IntegrationStatus } from '../types';
import { EJPHCM_MASTHEAD } from '../types';

interface AuthContextValue {
  user: DbUser | null;
  loading: boolean;
  clerkEnabled: boolean;
  getToken: () => Promise<string | null>;
  openBecomeAuthor: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAppAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAppAuth must be used inside AuthBridge');
  return ctx;
}

const CLERK_EDITORIAL_APPEARANCE = {
  variables: {
    colorPrimary: '#9A3412',
    colorPrimaryForeground: '#FCFBF8',
    colorBackground: '#FCFBF8',
    colorInputBackground: '#F7F4EE',
    colorInputText: '#1C1917',
    colorText: '#1C1917',
    colorTextSecondary: '#57534E',
    colorNeutral: '#57534E',
    colorDanger: '#9A3412',
    borderRadius: '0px',
    fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontFamilyButtons:
      '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  layout: {
    socialButtonsPlacement: 'bottom' as const,
    socialButtonsVariant: 'blockButton' as const,
    shimmer: false,
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'shadow-none border-0 rounded-none bg-transparent w-full max-w-full',
    card: 'shadow-none border-0 rounded-none bg-transparent p-0 gap-4',
    headerTitle: 'font-serif text-2xl font-semibold text-[#1C1917] tracking-tight',
    headerSubtitle: 'text-xs leading-relaxed text-[#57534E]',
    formFieldLabel: 'text-xs font-medium text-[#1C1917]',
    formFieldInput:
      'rounded-none border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1C1917] shadow-none focus:border-[#9A3412] focus:outline-none',
    formButtonPrimary:
      'rounded-none bg-[#9A3412] hover:bg-[#7C2D12] text-[#FCFBF8] text-xs font-semibold py-3 px-5 shadow-none transition-colors normal-case tracking-normal',
    socialButtonsBlockButton:
      'rounded-none border border-[#D6CEBE] bg-[#F7F4EE] hover:bg-[#EBE6DF] text-[#1C1917] text-xs font-medium py-2.5 shadow-none transition-colors',
    dividerLine: 'bg-[#D6CEBE]',
    dividerText: 'text-xs text-[#57534E]',
    otpCodeFieldInput:
      'rounded-none border border-[#D6CEBE] bg-[#F7F4EE] text-[#1C1917] font-mono tabular-nums',
    identityPreview: 'rounded-none border border-[#D6CEBE] bg-[#F7F4EE]',
    formResendCodeLink: 'text-xs font-semibold text-[#9A3412] hover:text-[#7C2D12]',
    alert: 'rounded-none border border-[#9A3412]/30 bg-[#9A3412]/5 text-xs text-[#1C1917]',
    footer: 'bg-transparent pt-2',
    footerAction: 'hidden',
  },
};

const CLERK_EDITORIAL_LOCALIZATION = {
  formButtonPrimary: 'Continue',
  signUp: {
    start: {
      title: 'Create Author Profile',
      subtitle: 'Register once to submit manuscripts and track peer review with EJPHCM.',
      actionText: 'Already registered as an author?',
      actionLink: 'Sign in',
    },
    emailCode: {
      title: 'Verify Institutional Email',
      subtitle: 'Enter the verification code sent to activate your EJPHCM author account.',
    },
  },
  signIn: {
    start: {
      title: 'Author & Editorial Sign In',
      subtitle: 'Access your submitted manuscripts, fee receipts, and editorial desk.',
      actionText: 'New contributor to EJPHCM?',
      actionLink: 'Become An Author',
    },
  },
};

function clearClerkHashRoute() {
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#/')) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`
    );
  }
}

function EditorialOnboardingSidebar() {
  return (
    <div className="lg:col-span-5 flex flex-col justify-between border-b border-[#D6CEBE] bg-[#F7F4EE] p-6 sm:p-8 lg:border-b-0 lg:border-r">
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-[#9A3412]">
            {EJPHCM_MASTHEAD.shortName} · Author Onboarding
          </p>
          <h2 className="mt-2 font-serif text-2xl font-semibold leading-snug text-[#1C1917]">
            {EJPHCM_MASTHEAD.journalName}
          </h2>
          <p className="mt-1.5 font-serif text-sm italic text-[#57534E]">
            {EJPHCM_MASTHEAD.tagline}
          </p>
        </div>

        <ol className="divide-y divide-[#D6CEBE] border-y border-[#D6CEBE] text-xs">
          <li className="py-3.5">
            <p className="font-semibold text-[#1C1917]">01. One-Time Author Profile</p>
            <p className="mt-1 leading-relaxed text-[#57534E]">
              Your contributor account links directly to the EJPHCM manuscript archive and fee
              ledger.
            </p>
          </li>
          <li className="py-3.5">
            <p className="font-semibold text-[#1C1917]">02. Private R2 Manuscript Upload</p>
            <p className="mt-1 leading-relaxed text-[#57534E]">
              Submit PDF or Word manuscripts straight to encrypted journal storage with live upload
              progress.
            </p>
          </li>
          <li className="py-3.5">
            <p className="font-semibold text-[#1C1917]">03. Paystack Settlement &amp; Review</p>
            <p className="mt-1 leading-relaxed text-[#57534E]">
              Complete article processing fees in NGN or USD and track editorial publication
              decisions.
            </p>
          </li>
        </ol>
      </div>

      <div className="mt-6 space-y-1 text-xs leading-relaxed text-[#57534E]">
        <p className="font-semibold text-[#1C1917]">Editorial Correspondence</p>
        <p>{EJPHCM_MASTHEAD.address}</p>
        <p className="tabular-nums">
          Editor-in-Chief: {EJPHCM_MASTHEAD.editorInChief} · {EJPHCM_MASTHEAD.phone}
        </p>
      </div>
    </div>
  );
}

function ClerkInnerProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut: clerkSignOut } = useClerkAuth();
  const { user: clerkUser } = useClerkUser();
  const { openSignUp, openSignIn } = useClerk();
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');

  const syncUser = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setDbUser(null);
      return;
    }
    setSyncing(true);
    try {
      const token = await getToken();
      if (token) {
        const res = await fetchCurrentUser(token);
        setDbUser(res.user);
      }
    } catch (err) {
      console.error('Failed to sync Clerk user:', err);
    } finally {
      setSyncing(false);
    }
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    void syncUser();
  }, [syncUser, clerkUser?.id]);

  // Close the custom author modal cleanly as soon as Clerk completes sign-up or sign-in
  useEffect(() => {
    if (isSignedIn && modalOpen) {
      setModalOpen(false);
      clearClerkHashRoute();
    }
  }, [isSignedIn, modalOpen]);

  // Support Escape key to close the modal
  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        clearClerkHashRoute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    clearClerkHashRoute();
  }, []);

  const switchAuthMode = useCallback((nextMode: 'signup' | 'signin') => {
    clearClerkHashRoute();
    setAuthMode(nextMode);
  }, []);

  const openBecomeAuthor = useCallback(() => {
    clearClerkHashRoute();
    setAuthMode('signup');
    setModalOpen(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    await clerkSignOut();
    setDbUser(null);
  }, [clerkSignOut]);

  const redirectUrl =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/';

  return (
    <AuthContext.Provider
      value={{
        user: dbUser,
        loading: !isLoaded || syncing,
        clerkEnabled: true,
        getToken: async () => (await getToken()) || null,
        openBecomeAuthor,
        signOut: handleSignOut,
      }}
    >
      {children}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/65 px-4 py-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clerk-author-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >
          <div className="my-auto w-full max-w-4xl border border-[#D6CEBE] bg-[#FCFBF8] shadow-2xl grid lg:grid-cols-12">
            <EditorialOnboardingSidebar />

            <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-8 bg-[#FCFBF8]">
              <div>
                <div className="flex items-center justify-between gap-3 border-b border-[#D6CEBE] pb-4">
                  <div
                    id="clerk-author-modal-title"
                    className="flex items-center gap-1 bg-[#EBE6DF] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => switchAuthMode('signup')}
                      className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        authMode === 'signup'
                          ? 'bg-[#FCFBF8] text-[#1C1917]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      Become An Author
                    </button>
                    <button
                      type="button"
                      onClick={() => switchAuthMode('signin')}
                      className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        authMode === 'signin'
                          ? 'bg-[#FCFBF8] text-[#1C1917]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      Returning Author Sign In
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="Close author modal"
                    className="p-2 text-[#57534E] hover:text-[#1C1917] transition-colors shrink-0"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-6 clerk-editorial-embed">
                  {!isLoaded ? (
                    <div className="py-12 text-center text-sm text-[#57534E]">
                      Preparing secure author authentication...
                    </div>
                  ) : authMode === 'signup' ? (
                    <SignUp
                      routing="hash"
                      fallbackRedirectUrl={redirectUrl}
                      appearance={CLERK_EDITORIAL_APPEARANCE}
                    />
                  ) : (
                    <SignIn
                      routing="hash"
                      fallbackRedirectUrl={redirectUrl}
                      appearance={CLERK_EDITORIAL_APPEARANCE}
                    />
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#D6CEBE] pt-4 text-[11px] text-[#57534E]">
                <span>
                  {authMode === 'signup'
                    ? 'Already have an EJPHCM contributor account?'
                    : 'Submitting for the first time?'}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => switchAuthMode(authMode === 'signup' ? 'signin' : 'signup')}
                    className="font-semibold text-[#9A3412] hover:underline"
                  >
                    {authMode === 'signup' ? 'Switch to Sign In' : 'Create Author Account'}
                  </button>
                  <span aria-hidden="true" className="text-[#D6CEBE]">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      closeModal();
                      if (authMode === 'signup' && openSignUp) {
                        openSignUp({ appearance: CLERK_EDITORIAL_APPEARANCE });
                      } else {
                        openSignIn({ appearance: CLERK_EDITORIAL_APPEARANCE });
                      }
                    }}
                    className="text-[#57534E] hover:text-[#1C1917] underline underline-offset-4"
                  >
                    Standalone Window
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

function PreviewAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<DbUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<'author' | 'admin'>('author');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleAuthorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await createPreviewSession({
        mode: 'author',
        fullName,
        email,
        affiliation,
      });
      setUser(res.user);
      setToken(res.token);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register author profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminPreview = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await createPreviewSession({ mode: 'admin' });
      setUser(res.user);
      setToken(res.token);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start editorial session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading: false,
        clerkEnabled: false,
        getToken: async () => token,
        openBecomeAuthor: () => {
          setError('');
          setModalOpen(true);
        },
        signOut: async () => {
          setUser(null);
          setToken(null);
        },
      }}
    >
      {children}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/65 px-4 py-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="become-author-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setModalOpen(false);
            }
          }}
        >
          <div className="my-auto w-full max-w-4xl border border-[#D6CEBE] bg-[#FCFBF8] shadow-2xl grid lg:grid-cols-12">
            <EditorialOnboardingSidebar />

            <div className="lg:col-span-7 p-6 sm:p-8 bg-[#FCFBF8]">
              <div className="flex items-start justify-between gap-4 border-b border-[#D6CEBE] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#9A3412]">
                    {EJPHCM_MASTHEAD.shortName} · Author Onboarding
                  </p>
                  <h2
                    id="become-author-title"
                    className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]"
                  >
                    Become An Author
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close author modal"
                  className="p-2 text-[#57534E] hover:text-[#1C1917] transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex gap-1 bg-[#EBE6DF] p-1">
                <button
                  type="button"
                  onClick={() => setTab('author')}
                  className={`flex-1 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'author'
                      ? 'bg-[#FCFBF8] text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Author Account
                </button>
                <button
                  type="button"
                  onClick={() => setTab('admin')}
                  className={`flex-1 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === 'admin'
                      ? 'bg-[#FCFBF8] text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Editorial Desk (Admin)
                </button>
              </div>

              {tab === 'author' ? (
                <form onSubmit={handleAuthorSubmit} className="mt-5 space-y-4">
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    Register as an EJPHCM author to upload manuscripts and pay publication fees.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917]">
                      Full Name &amp; Title
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Adaora Nwankwo"
                      className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917]">
                      Institutional Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="adaora.nwankwo@hospital.org"
                      className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917]">
                      Department / Institution
                    </label>
                    <input
                      type="text"
                      value={affiliation}
                      onChange={(e) => setAffiliation(e.target.value)}
                      placeholder="Department of Community Medicine, ISTH"
                      className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>

                  {error && <p className="text-xs font-medium text-[#9A3412]">{error}</p>}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="bg-[#9A3412] px-5 py-2.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      {submitting ? 'Creating Author Profile...' : 'Continue as Author'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-5 space-y-4">
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    In preview mode, enter as Editor-in-Chief{' '}
                    <strong className="text-[#1C1917]">{EJPHCM_MASTHEAD.editorInChief}</strong> to
                    manage blog articles, verify fee-paid manuscripts, and publish issues.
                  </p>
                  {error && <p className="text-xs font-medium text-[#9A3412]">{error}</p>}
                  <div className="border border-[#D6CEBE] bg-[#F7F4EE] p-4 text-xs text-[#57534E] space-y-1">
                    <p className="font-semibold text-[#1C1917]">
                      Editor-in-Chief: {EJPHCM_MASTHEAD.editorInChief}
                    </p>
                    <p>{EJPHCM_MASTHEAD.address}</p>
                  </div>
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleAdminPreview}
                      className="bg-[#1C1917] px-5 py-2.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#292524] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      {submitting ? 'Opening Desk...' : 'Enter Editorial Desk'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function AuthBridge({
  integrations,
  children,
}: {
  integrations: IntegrationStatus;
  children: React.ReactNode;
}) {
  const publishableKey =
    integrations.clerkPublishableKey || import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '';

  if (integrations.clerkEnabled && publishableKey) {
    return (
      <ClerkProvider
        publishableKey={publishableKey}
        appearance={CLERK_EDITORIAL_APPEARANCE}
        localization={CLERK_EDITORIAL_LOCALIZATION}
      >
        <ClerkInnerProvider>{children}</ClerkInnerProvider>
      </ClerkProvider>
    );
  }

  return <PreviewAuthProvider>{children}</PreviewAuthProvider>;
}
