import { ClerkProvider, useAuth as useClerkAuth, useClerk, useUser as useClerkUser } from '@clerk/clerk-react';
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

function ClerkInnerProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut: clerkSignOut } = useClerkAuth();
  const { user: clerkUser } = useClerkUser();
  const { openSignUp, openSignIn } = useClerk();
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [syncing, setSyncing] = useState(false);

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

  const openBecomeAuthor = useCallback(() => {
    if (openSignUp) {
      openSignUp({
        appearance: {
          variables: {
            colorPrimary: '#9A3412',
            colorBackground: '#FCFBF8',
            colorText: '#1C1917',
          },
        },
      });
    } else {
      openSignIn();
    }
  }, [openSignUp, openSignIn]);

  const handleSignOut = useCallback(async () => {
    await clerkSignOut();
    setDbUser(null);
  }, [clerkSignOut]);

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="become-author-title"
        >
          <div className="w-full max-w-lg border border-[#D6CEBE] bg-[#FCFBF8] p-6 sm:p-8 shadow-xl">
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
                  Register as an EJPHCM author to upload manuscripts and pay publication fees. When
                  Clerk keys are configured, this connects directly to Clerk and syncs to NeonDB via
                  webhooks.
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
                  In production, the Journal Admin is created directly in the Clerk Dashboard
                  (using <span className="font-mono text-xs">publicMetadata.role = "admin"</span> or{' '}
                  <span className="font-mono text-xs">ADMIN_EMAILS</span>) without Clerk Pro roles.
                  In preview mode, you can enter as Editor-in-Chief{' '}
                  <strong className="text-[#1C1917]">{EJPHCM_MASTHEAD.editorInChief}</strong> to
                  verify fee-paid manuscripts and publish articles.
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
      <ClerkProvider publishableKey={publishableKey}>
        <ClerkInnerProvider>{children}</ClerkInnerProvider>
      </ClerkProvider>
    );
  }

  return <PreviewAuthProvider>{children}</PreviewAuthProvider>;
}
