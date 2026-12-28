import {
  Check,
  Copy,
  CreditCard,
  Download,
  FileText,
  LogOut,
  Search,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  completePreviewPayment,
  createJournalSubmission,
  fetchAdminSubmissions,
  fetchDownloadUrl,
  fetchJournalArchive,
  fetchMySubmissions,
  initializePayment,
  requestUploadUrl,
  uploadManuscriptFile,
  verifyPayment,
} from '../lib/api';
import type {
  ArticleType,
  EditorialPost,
  FeeScheduleEntry,
  JournalSubmission,
  NmaVideo,
  PaymentCurrency,
  SubmissionStatus,
} from '../types';
import { EJPHCM_MASTHEAD } from '../types';
import { useAppAuth } from './AuthBridge';
import { formatEditorialDate } from './ArticleReaderView';
import { EditorialDesk } from './EditorialDesk';
import { PaystackPreviewModal } from './PaystackPreviewModal';

export type JournalTab = 'archive' | 'submit' | 'submissions' | 'admin';

interface JournalPortalProps {
  initialTab: JournalTab;
  feeSchedule: FeeScheduleEntry[];
  posts: EditorialPost[];
  videos: NmaVideo[];
  onContentCreated: (post?: EditorialPost, video?: NmaVideo) => Promise<void>;
  onContentUpdated?: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const ARTICLE_TYPES: ArticleType[] = [
  'Original Research',
  'Field Report',
  'Commentary',
  'Review',
];

const SUBMISSION_STATUS_TEXT: Record<SubmissionStatus, string> = {
  awaiting_payment: 'Awaiting Fee Payment',
  under_review: 'Paid · Under Editorial Review',
  revision_requested: 'Revision Requested',
  published: 'Published Open Access',
};

export function JournalPortal({
  initialTab,
  feeSchedule,
  posts,
  videos,
  onContentCreated,
  onContentUpdated,
  onNotify,
}: JournalPortalProps) {
  const { user, getToken, openBecomeAuthor, signOut } = useAppAuth();
  const [tab, setTab] = useState<JournalTab>(initialTab);
  const [archive, setArchive] = useState<JournalSubmission[]>([]);
  const [mySubmissions, setMySubmissions] = useState<JournalSubmission[]>([]);
  const [adminSubmissions, setAdminSubmissions] = useState<JournalSubmission[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(true);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveTypeFilter, setArchiveTypeFilter] = useState<'all' | ArticleType>('all');
  const [selectedArticle, setSelectedArticle] = useState<JournalSubmission | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Submission wizard state
  const [title, setTitle] = useState('');
  const [articleType, setArticleType] = useState<ArticleType>('Original Research');
  const [authorsList, setAuthorsList] = useState('');
  const [affiliations, setAffiliations] = useState('');
  const [abstract, setAbstract] = useState('');
  const [keywords, setKeywords] = useState('');
  const [conflictOfInterest, setConflictOfInterest] = useState('None declared');
  const [file, setFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [currency, setCurrency] = useState<PaymentCurrency>('NGN');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Paystack Preview Checkout modal state
  const [previewCheckout, setPreviewCheckout] = useState<{
    open: boolean;
    reference: string;
    displayAmount: string;
    currency: PaymentCurrency;
    articleTitle: string;
  } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadArchive = useCallback(async () => {
    setLoadingArchive(true);
    try {
      const res = await fetchJournalArchive();
      setArchive(res.articles);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingArchive(false);
    }
  }, []);

  const loadAuthorData = useCallback(async () => {
    if (!user) {
      setMySubmissions([]);
      setAdminSubmissions([]);
      return;
    }
    const token = await getToken();
    if (!token) return;
    try {
      const mine = await fetchMySubmissions(token);
      setMySubmissions(mine.submissions);
      if (user.isAdmin) {
        const all = await fetchAdminSubmissions(token);
        setAdminSubmissions(all.submissions);
      }
    } catch (err) {
      console.error(err);
    }
  }, [user, getToken]);

  useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  useEffect(() => {
    void loadAuthorData();
  }, [loadAuthorData]);

  // Verify Paystack return callback (?paystack_ref=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('paystack_ref') || params.get('reference');
    if (!ref || !user) return;

    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        await verifyPayment(token, ref);
        await loadAuthorData();
        setTab('submissions');
        onNotify(`Payment verified (${ref}). Your manuscript is now under editorial review.`);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Unable to verify Paystack transaction.');
      } finally {
        params.delete('paystack_ref');
        params.delete('reference');
        params.delete('trxref');
        const nextUrl = `${window.location.pathname}${
          params.toString() ? `?${params.toString()}` : ''
        }`;
        window.history.replaceState({}, '', nextUrl);
      }
    })();
  }, [user, getToken, loadAuthorData, onNotify]);

  const filteredArchive = useMemo(() => {
    return archive.filter((art) => {
      if (archiveTypeFilter !== 'all' && art.articleType !== archiveTypeFilter) return false;
      if (archiveSearch.trim()) {
        const q = archiveSearch.toLowerCase();
        return (
          art.title.toLowerCase().includes(q) ||
          art.authorsList.toLowerCase().includes(q) ||
          art.keywords.toLowerCase().includes(q) ||
          art.accessionCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [archive, archiveSearch, archiveTypeFilter]);

  const currentFee = useMemo(
    () => feeSchedule.find((f) => f.articleType === articleType) || feeSchedule[0],
    [feeSchedule, articleType]
  );

  const handleDownloadArticle = async (submissionId: number) => {
    try {
      const token = user ? await getToken() : null;
      const { downloadUrl } = await fetchDownloadUrl(submissionId, token);
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to download PDF.');
    }
  };

  const handleCopyCitation = async (art: JournalSubmission) => {
    const year = art.publishedAt ? new Date(art.publishedAt).getFullYear() : 2026;
    const citation = `${art.authorsList} (${year}). ${art.title}. ${EJPHCM_MASTHEAD.journalName}, ${art.volume} ${art.issue}, ${art.pages}. [${art.accessionCode}]`;
    await navigator.clipboard.writeText(citation);
    setCopiedId(art.id);
    onNotify('Citation copied to clipboard.');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const startPaystackCheckout = async (
    submission: JournalSubmission,
    chosenCurrency: PaymentCurrency
  ) => {
    const token = await getToken();
    if (!token) throw new Error('Please sign in first.');
    const init = await initializePayment(token, submission.id, chosenCurrency);

    if (init.mode === 'paystack' && init.authorizationUrl) {
      window.location.href = init.authorizationUrl;
      return;
    }

    setPreviewCheckout({
      open: true,
      reference: init.reference,
      displayAmount: init.displayAmount,
      currency: init.currency,
      articleTitle: submission.title,
    });
  };

  const handleSubmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!user) {
      openBecomeAuthor();
      return;
    }
    if (!file) {
      setSubmitError('Please attach your manuscript file (.pdf or .docx).');
      return;
    }

    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const resolvedMime =
      file.type ||
      (file.name.toLowerCase().endsWith('.docx')
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : file.name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : '');

    if (!allowedTypes.includes(resolvedMime)) {
      setSubmitError('Only PDF (.pdf) or Word (.docx) files are accepted.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setSubmitError('Manuscript exceeds the 15 MB limit.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(5);
    try {
      const token = await getToken();
      if (!token) throw new Error('Author session required.');

      // 1. Request signed R2 upload URL
      const uploadMeta = await requestUploadUrl(token, resolvedMime, file.size);
      // 2. Upload directly to R2 (or confined preview endpoint)
      await uploadManuscriptFile(uploadMeta.uploadUrl, file, setUploadProgress);
      // 3. Persist manuscript record in NeonDB
      const { submission } = await createJournalSubmission(token, {
        title,
        articleType,
        authorsList: authorsList || user.fullName,
        affiliations: affiliations || user.affiliation || EJPHCM_MASTHEAD.address,
        abstract,
        keywords,
        conflictOfInterest,
        r2ObjectKey: uploadMeta.objectKey,
        fileName: file.name,
        fileMime: resolvedMime,
        fileSize: file.size,
      });

      await loadAuthorData();
      setTitle('');
      setAuthorsList('');
      setAffiliations('');
      setAbstract('');
      setKeywords('');
      setFile(null);
      setUploadProgress(0);
      setTab('submissions');

      // 4. Launch Paystack Checkout immediately
      await startPaystackCheckout(submission, currency);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit manuscript.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewPaystackConfirm = async (channel: string) => {
    if (!previewCheckout) return;
    const token = await getToken();
    if (!token) return;
    await completePreviewPayment(token, previewCheckout.reference, channel);
    setPreviewCheckout(null);
    await loadAuthorData();
    setTab('submissions');
    onNotify(
      `Publication fee confirmed (${previewCheckout.reference}). Manuscript moved to Under Review.`
    );
  };

  return (
    <div className="bg-[#F7F4EE] pb-20">
      {/* EJPHCM Institutional Masthead */}
      <section className="border-b border-[#D6CEBE] bg-[#FCFBF8] py-10">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold tracking-wider uppercase text-[#9A3412]">
                Peer-Published Open Access Journal
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight text-[#1C1917] sm:text-4xl">
                {EJPHCM_MASTHEAD.journalName}
              </h1>
              <p className="mt-2 font-serif text-lg italic text-[#57534E]">
                {EJPHCM_MASTHEAD.tagline}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                <span>
                  <strong className="text-[#1C1917]">Address:</strong> {EJPHCM_MASTHEAD.address}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#1C1917]">Editor-in-Chief:</strong>{' '}
                  {EJPHCM_MASTHEAD.editorInChief}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <strong className="text-[#1C1917]">Phone:</strong> {EJPHCM_MASTHEAD.phone}
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col items-start lg:items-end gap-3">
              {user ? (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="text-left lg:text-right">
                    <p className="font-semibold text-[#1C1917]">{user.fullName}</p>
                    <p className="text-[#57534E]">
                      {user.isAdmin ? 'Editor-in-Chief / Admin' : 'Registered Author'} ·{' '}
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={signOut}
                    title="Sign out"
                    className="inline-flex items-center gap-1.5 border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-xs font-medium text-[#1C1917] hover:border-[#9A3412]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openBecomeAuthor}
                  className="bg-[#9A3412] px-5 py-2.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                >
                  Become An Author
                </button>
              )}
            </div>
          </div>

          {/* Journal Portal Tabs */}
          <div className="mt-8 flex flex-wrap items-center gap-1.5 bg-[#EBE6DF] p-1 w-fit max-w-full">
            <button
              type="button"
              onClick={() => setTab('archive')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'archive'
                  ? 'bg-[#FCFBF8] text-[#1C1917]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Published Archive ({archive.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('submit')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'submit'
                  ? 'bg-[#FCFBF8] text-[#1C1917]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Submit Manuscript
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setTab('submissions')}
                className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'submissions'
                    ? 'bg-[#FCFBF8] text-[#1C1917]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                My Submissions ({mySubmissions.length})
              </button>
            )}
            {user?.isAdmin && (
              <button
                type="button"
                onClick={() => setTab('admin')}
                className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'admin'
                    ? 'bg-[#1C1917] text-[#FCFBF8]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Editorial Desk ({adminSubmissions.length})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Journal Workspace */}
      <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6 lg:px-8">
        {/* TAB 1: Published Archive */}
        {tab === 'archive' && (
          <div className="space-y-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5 bg-[#EBE6DF] p-1 w-fit">
                <button
                  type="button"
                  onClick={() => setArchiveTypeFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    archiveTypeFilter === 'all'
                      ? 'bg-[#FCFBF8] text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  All Types
                </button>
                {ARTICLE_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setArchiveTypeFilter(type)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      archiveTypeFilter === type
                        ? 'bg-[#FCFBF8] text-[#1C1917]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
                <input
                  type="search"
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  placeholder="Search title, author, keyword..."
                  aria-label="Search EJPHCM archive"
                  className="w-full border border-[#D6CEBE] bg-[#FCFBF8] py-2 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#57534E] focus:border-[#9A3412] focus:outline-none"
                />
              </div>
            </div>

            {loadingArchive ? (
              <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-10 text-center text-sm text-[#57534E]">
                Loading EJPHCM published issues...
              </div>
            ) : filteredArchive.length === 0 ? (
              <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-10 text-center text-sm text-[#57534E]">
                No published journal articles match your search.
              </div>
            ) : (
              <div className="divide-y divide-[#D6CEBE] border border-[#D6CEBE] bg-[#FCFBF8]">
                {filteredArchive.map((art) => {
                  const isOpen = selectedArticle?.id === art.id;
                  return (
                    <article key={art.id} className="p-6 sm:p-8">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                        <span className="font-semibold text-[#9A3412]">{art.articleType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{art.accessionCode}</span>
                        {(art.volume || art.issue) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {[art.volume, art.issue, art.pages].filter(Boolean).join(' ')}
                            </span>
                          </>
                        )}
                        {art.publishedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatEditorialDate(art.publishedAt)}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917]">
                        {art.title}
                      </h2>
                      <p className="mt-2 text-sm font-medium text-[#1C1917]">{art.authorsList}</p>
                      <p className="text-xs text-[#57534E]">{art.affiliations}</p>

                      {isOpen ? (
                        <div className="mt-5 space-y-4 border-t border-[#D6CEBE] pt-5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                            Abstract
                          </p>
                          <p className="max-w-3xl text-sm leading-relaxed text-[#1C1917]">
                            {art.abstract}
                          </p>
                          <p className="text-xs text-[#57534E]">
                            <strong className="text-[#1C1917]">Keywords:</strong> {art.keywords}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#57534E] line-clamp-2">
                          {art.abstract}
                        </p>
                      )}

                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedArticle(isOpen ? null : art)}
                          className="text-xs font-semibold text-[#9A3412] hover:underline"
                        >
                          {isOpen ? 'Hide Abstract' : 'Read Full Abstract'}
                        </button>
                        <span aria-hidden="true" className="text-[#D6CEBE]">
                          |
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadArticle(art.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C1917] hover:text-[#9A3412]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download PDF</span>
                        </button>
                        <span aria-hidden="true" className="text-[#D6CEBE]">
                          |
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCitation(art)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                        >
                          {copiedId === art.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#14532D]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Cite Article</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Submit Manuscript */}
        {tab === 'submit' && (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8 border border-[#D6CEBE] bg-[#FCFBF8] p-6 sm:p-8">
              {!user ? (
                <div className="space-y-5 py-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9A3412]">
                    Author Submission Portal
                  </p>
                  <h2 className="font-serif text-3xl font-semibold text-[#1C1917]">
                    Publish with {EJPHCM_MASTHEAD.shortName}
                  </h2>
                  <p className="max-w-xl text-sm leading-relaxed text-[#57534E]">
                    Authors register once through our editorial author onboarding to upload
                    manuscripts directly to secure storage, pay the publication processing fee via
                    Paystack, and track publication status.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={openBecomeAuthor}
                      className="bg-[#9A3412] px-6 py-3 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] transition-colors"
                    >
                      Become An Author
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmissionSubmit} className="space-y-5">
                  <div className="border-b border-[#D6CEBE] pb-4">
                    <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                      Submit Manuscript to EJPHCM
                    </h2>
                    <p className="mt-1 text-xs text-[#57534E]">
                      Submitting as <strong className="text-[#1C1917]">{user.fullName}</strong> (
                      {user.email})
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Manuscript Title
                      </label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Full scholarly title of your manuscript"
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Article Category
                      </label>
                      <select
                        value={articleType}
                        onChange={(e) => setArticleType(e.target.value as ArticleType)}
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      >
                        {ARTICLE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Payment Currency (Paystack)
                      </label>
                      <div className="mt-1.5 flex gap-1 bg-[#EBE6DF] p-1">
                        <button
                          type="button"
                          onClick={() => setCurrency('NGN')}
                          className={`flex-1 py-2 text-xs font-medium transition-colors ${
                            currency === 'NGN'
                              ? 'bg-[#FCFBF8] text-[#1C1917]'
                              : 'text-[#57534E]'
                          }`}
                        >
                          Nigerian Naira (NGN)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrency('USD')}
                          className={`flex-1 py-2 text-xs font-medium transition-colors ${
                            currency === 'USD'
                              ? 'bg-[#FCFBF8] text-[#1C1917]'
                              : 'text-[#57534E]'
                          }`}
                        >
                          International (USD)
                        </button>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Authors (comma-separated in publication order)
                      </label>
                      <input
                        type="text"
                        required
                        value={authorsList}
                        onChange={(e) => setAuthorsList(e.target.value)}
                        placeholder={user.fullName}
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Institutional Affiliations
                      </label>
                      <input
                        type="text"
                        required
                        value={affiliations}
                        onChange={(e) => setAffiliations(e.target.value)}
                        placeholder={user.affiliation || EJPHCM_MASTHEAD.address}
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Structured Abstract
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={abstract}
                        onChange={(e) => setAbstract(e.target.value)}
                        placeholder="Background, Methods, Results, and Conclusion..."
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] p-3.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">Keywords</label>
                      <input
                        type="text"
                        required
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        placeholder="Community health, immunization, Nigeria"
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Conflict of Interest Declaration
                      </label>
                      <input
                        type="text"
                        value={conflictOfInterest}
                        onChange={(e) => setConflictOfInterest(e.target.value)}
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Manuscript File (PDF or DOCX, max 15 MB · Cloudflare R2)
                      </label>
                      <label className="mt-1.5 flex cursor-pointer items-center justify-between border border-dashed border-[#D6CEBE] bg-[#F7F4EE] px-4 py-4 hover:border-[#9A3412] transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <Upload className="h-5 w-5 text-[#9A3412] shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#1C1917]">
                              {file ? file.name : 'Choose manuscript file (.pdf or .docx)'}
                            </p>
                            <p className="text-xs text-[#57534E] tabular-nums">
                              {file
                                ? `${(file.size / 1024 / 1024).toFixed(2)} MB ready for upload`
                                : 'Stored securely in private journal object storage'}
                            </p>
                          </div>
                        </div>
                        <input
                          type="file"
                          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          className="sr-only"
                          onChange={(e) => setFile(e.target.files?.[0] || null)}
                        />
                      </label>

                      {uploadProgress > 0 && submitting && (
                        <div className="mt-2 h-1.5 w-full bg-[#EBE6DF]">
                          <div
                            className="h-full bg-[#9A3412] transition-all duration-150"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {submitError && (
                    <p className="text-xs font-medium text-[#9A3412]">{submitError}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D6CEBE] pt-5">
                    <div className="text-xs text-[#57534E]">
                      Publication fee for <strong>{articleType}</strong>:{' '}
                      <strong className="text-[#1C1917] tabular-nums">
                        {currency === 'NGN' ? currentFee?.ngnDisplay : currentFee?.usdDisplay}
                      </strong>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 bg-[#9A3412] px-6 py-3 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-60 transition-colors"
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>
                        {submitting ? 'Uploading & Initializing Paystack...' : 'Upload & Pay Fee'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Publication Fee Schedule Sidebar */}
            <aside className="lg:col-span-4 space-y-6">
              <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9A3412]">
                  Publication Fee Schedule
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-[#1C1917]">
                  Article Processing Charges
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                  Fees support editorial processing, open-access hosting, and long-term archival
                  preservation at ISTH.
                </p>
                <dl className="mt-5 divide-y divide-[#D6CEBE] border-t border-[#D6CEBE] text-xs">
                  {feeSchedule.map((entry) => (
                    <div key={entry.articleType} className="flex items-center justify-between py-3">
                      <dt className="font-medium text-[#1C1917]">{entry.articleType}</dt>
                      <dd className="tabular-nums text-[#57534E]">
                        <strong className="text-[#1C1917]">{entry.ngnDisplay}</strong> /{' '}
                        {entry.usdDisplay}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="border border-[#D6CEBE] bg-[#EBE6DF]/60 p-6 text-xs leading-relaxed text-[#57534E] space-y-2">
                <p className="font-semibold text-[#1C1917]">Editorial Correspondence</p>
                <p>{EJPHCM_MASTHEAD.journalName}</p>
                <p>{EJPHCM_MASTHEAD.address}</p>
                <p>Editor-in-Chief: {EJPHCM_MASTHEAD.editorInChief}</p>
                <p className="tabular-nums">Tel: {EJPHCM_MASTHEAD.phone}</p>
              </div>
            </aside>
          </div>
        )}

        {/* TAB 3: My Submissions */}
        {tab === 'submissions' && user && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-[#D6CEBE] pb-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  My Manuscript Submissions
                </h2>
                <p className="mt-1 text-sm text-[#57534E]">
                  Track payment verification and editorial publishing decisions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className="bg-[#9A3412] px-4 py-2 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12]"
              >
                New Submission
              </button>
            </div>

            {mySubmissions.length === 0 ? (
              <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-10 text-center">
                <FileText className="mx-auto h-8 w-8 text-[#57534E]" />
                <p className="mt-3 font-serif text-lg text-[#1C1917]">
                  You have not submitted a manuscript yet.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('submit')}
                  className="mt-4 bg-[#9A3412] px-5 py-2.5 text-xs font-semibold text-[#FCFBF8]"
                >
                  Submit Your First Manuscript
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {mySubmissions.map((sub) => {
                  const isPaid = sub.latestPayment?.status === 'paid';
                  return (
                    <div
                      key={sub.id}
                      className="border border-[#D6CEBE] bg-[#FCFBF8] p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                          <span className="font-mono font-medium text-[#1C1917] tabular-nums">
                            {sub.accessionCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{sub.articleType}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              sub.status === 'published'
                                ? 'font-semibold text-[#14532D]'
                                : 'font-semibold text-[#9A3412]'
                            }
                          >
                            {SUBMISSION_STATUS_TEXT[sub.status]}
                          </span>
                        </div>
                        <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                          {sub.title}
                        </h3>
                        <p className="text-xs text-[#57534E]">
                          File: {sub.fileName} · Submitted{' '}
                          <span className="tabular-nums">{formatEditorialDate(sub.createdAt)}</span>
                        </p>
                        {sub.editorNote && (
                          <p className="mt-2 border-t border-[#D6CEBE] pt-2 text-xs text-[#1C1917]">
                            <strong>Editor Note:</strong> {sub.editorNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadArticle(sub.id)}
                          className="inline-flex items-center gap-1.5 border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:border-[#9A3412]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Manuscript</span>
                        </button>

                        {!isPaid && sub.status !== 'published' && (
                          <>
                            <button
                              type="button"
                              onClick={() => startPaystackCheckout(sub, 'NGN')}
                              className="bg-[#9A3412] px-4 py-2 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12]"
                            >
                              Pay Fee (NGN)
                            </button>
                            <button
                              type="button"
                              onClick={() => startPaystackCheckout(sub, 'USD')}
                              className="border border-[#9A3412] px-4 py-2 text-xs font-semibold text-[#9A3412] hover:bg-[#9A3412] hover:text-[#FCFBF8] transition-colors"
                            >
                              Pay Fee (USD)
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Editorial Desk (Admin) */}
        {tab === 'admin' && user?.isAdmin && (
          <EditorialDesk
            submissions={adminSubmissions}
            posts={posts}
            videos={videos}
            onSubmissionsUpdated={async () => {
              await loadAuthorData();
              await loadArchive();
            }}
            onContentUpdated={
              onContentUpdated ||
              (async () => {
                await onContentCreated();
              })
            }
            onNotify={onNotify}
          />
        )}
      </div>

      {previewCheckout && (
        <PaystackPreviewModal
          open={previewCheckout.open}
          reference={previewCheckout.reference}
          displayAmount={previewCheckout.displayAmount}
          currency={previewCheckout.currency}
          authorEmail={user?.email || ''}
          articleTitle={previewCheckout.articleTitle}
          onClose={() => setPreviewCheckout(null)}
          onConfirmPayment={handlePreviewPaystackConfirm}
        />
      )}
    </div>
  );
}
