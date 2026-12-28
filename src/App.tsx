import { CheckCircle2, X } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArticleReaderView } from './components/ArticleReaderView';
import { AuthBridge, useAppAuth } from './components/AuthBridge';
import { EditorialMagazine } from './components/EditorialMagazine';
import { Footer } from './components/Footer';
import { JournalPortal, type JournalTab } from './components/JournalPortal';
import { type NavDestination, TopBar } from './components/TopBar';
import {
  type AppConfigResponse,
  fetchAppConfig,
  fetchNmaVideos,
  fetchPosts,
} from './lib/api';
import {
  type EditorialPost,
  EJPHCM_MASTHEAD,
  type IntegrationStatus,
  type NmaVideo,
} from './types';

const DEFAULT_INTEGRATIONS: IntegrationStatus = {
  clerkEnabled: false,
  clerkPublishableKey: '',
  neonEnabled: false,
  r2Enabled: false,
  paystackEnabled: false,
  paystackPublicKey: '',
};

function MainShell({
  config,
  posts,
  videos,
  loadError,
  onRefreshContent,
}: {
  config: AppConfigResponse;
  posts: EditorialPost[];
  videos: NmaVideo[];
  loadError: string | null;
  onRefreshContent: () => Promise<void>;
}) {
  const { user, openBecomeAuthor } = useAppAuth();
  const [activeNav, setActiveNav] = useState<NavDestination>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'journal') return 'journal';
    return 'home';
  });
  const [journalTab, setJournalTab] = useState<JournalTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    if (t === 'submit' || t === 'submissions' || t === 'admin') return t;
    return 'archive';
  });
  const [readingPost, setReadingPost] = useState<EditorialPost | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleNavigate = (dest: NavDestination) => {
    setReadingPost(null);
    setActiveNav(dest);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenJournal = (tab: 'archive' | 'submit' = 'archive') => {
    setReadingPost(null);
    setJournalTab(tab);
    setActiveNav('journal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPortal = () => {
    setReadingPost(null);
    if (!user) {
      openBecomeAuthor();
      return;
    }
    setJournalTab(user.isAdmin ? 'admin' : 'submissions');
    setActiveNav('journal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const relatedPosts = useMemo(() => {
    if (!readingPost) return [];
    return posts.filter((p) => p.id !== readingPost.id);
  }, [posts, readingPost]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EE] text-[#1C1917]">
      <TopBar
        activeNav={readingPost ? 'dialogue' : activeNav}
        onNavigate={handleNavigate}
        onOpenPortal={handleOpenPortal}
      />

      <main className="flex-1">
        {loadError && (
          <div className="border-b border-[#9A3412]/30 bg-[#9A3412]/5 px-4 py-3">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 sm:px-6 lg:px-8 text-xs">
              <p className="font-medium text-[#9A3412]">
                Unable to load database records: {loadError}
              </p>
              <button
                type="button"
                onClick={() => {
                  void onRefreshContent();
                }}
                className="bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12]"
              >
                Retry
              </button>
            </div>
          </div>
        )}
        {readingPost ? (
          <ArticleReaderView
            post={readingPost}
            relatedPosts={relatedPosts}
            onBack={() => setReadingPost(null)}
            onSelectPost={(post) => setReadingPost(post)}
          />
        ) : activeNav === 'journal' ? (
          <JournalPortal
            initialTab={journalTab}
            feeSchedule={config.feeSchedule}
            posts={posts}
            videos={videos}
            onContentCreated={async () => {
              await onRefreshContent();
            }}
            onContentUpdated={onRefreshContent}
            onNotify={notify}
          />
        ) : (
          <EditorialMagazine
            posts={posts}
            videos={videos}
            activeView={activeNav}
            onSelectPost={(post) => setReadingPost(post)}
            onOpenJournal={handleOpenJournal}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-start gap-3 border border-[#D6CEBE] bg-[#1C1917] px-4 py-3 text-xs text-[#FCFBF8] shadow-xl"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 text-[#FDBA74] shrink-0" />
          <p className="leading-relaxed">{toast}</p>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-[#D6CEBE] hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [config, setConfig] = useState<AppConfigResponse>({
    masthead: EJPHCM_MASTHEAD,
    integrations: DEFAULT_INTEGRATIONS,
    feeSchedule: [
      {
        articleType: 'Original Research',
        ngnMinor: 3500000,
        usdMinor: 2500,
        ngnDisplay: '₦35,000',
        usdDisplay: '$25',
      },
      {
        articleType: 'Review',
        ngnMinor: 3000000,
        usdMinor: 2200,
        ngnDisplay: '₦30,000',
        usdDisplay: '$22',
      },
      {
        articleType: 'Field Report',
        ngnMinor: 2000000,
        usdMinor: 1500,
        ngnDisplay: '₦20,000',
        usdDisplay: '$15',
      },
      {
        articleType: 'Commentary',
        ngnMinor: 2000000,
        usdMinor: 1500,
        ngnDisplay: '₦20,000',
        usdDisplay: '$15',
      },
    ],
  });
  const [posts, setPosts] = useState<EditorialPost[]>([]);
  const [videos, setVideos] = useState<NmaVideo[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [cfgRes, postsRes, vidsRes] = await Promise.all([
        fetchAppConfig(),
        fetchPosts(),
        fetchNmaVideos(),
      ]);
      setConfig(cfgRes);
      setPosts(Array.isArray(postsRes.posts) ? postsRes.posts : []);
      setVideos(Array.isArray(vidsRes.videos) ? vidsRes.videos : []);
    } catch (err) {
      console.error('Failed to load initial data:', err);
      setLoadError(err instanceof Error ? err.message : 'Database API unavailable.');
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-[#1C1917]">
        <p className="font-serif text-xl">Loading Public Health Dialogue &amp; Voices...</p>
      </div>
    );
  }

  return (
    <AuthBridge integrations={config.integrations}>
      <MainShell
        config={config}
        posts={posts}
        videos={videos}
        loadError={loadError}
        onRefreshContent={loadAll}
      />
    </AuthBridge>
  );
}
