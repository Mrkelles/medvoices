import {
  CheckCircle2,
  Download,
  FilePlus2,
  ImagePlus,
  Pencil,
  Search,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  createEditorialPost,
  createNmaVideo,
  deleteEditorialPost,
  deleteNmaVideo,
  fetchDownloadUrl,
  requestBlogImageUploadUrl,
  updateAdminSubmission,
  updateEditorialPost,
  uploadBlogImageFile,
} from '../lib/api';
import {
  type BlogSection,
  type DialoguePillar,
  type EditorialPost,
  EJPHCM_MASTHEAD,
  type JournalSubmission,
  type NmaVideo,
  PILLAR_LABELS,
  SECTION_LABELS,
  type SubmissionStatus,
} from '../types';
import { formatEditorialDate } from './ArticleReaderView';
import { useAppAuth } from './AuthBridge';
import { RichTextEditor } from './RichTextEditor';
import { blocksToEditorHtml } from './SafeRichContent';

interface EditorialDeskProps {
  submissions: JournalSubmission[];
  posts: EditorialPost[];
  videos: NmaVideo[];
  onSubmissionsUpdated: () => Promise<void>;
  onContentUpdated: () => Promise<void>;
  onNotify: (msg: string) => void;
}

function formatMoney(minor: number, currency: 'NGN' | 'USD') {
  if (currency === 'NGN') return `₦${(minor / 100).toLocaleString('en-NG')}`;
  return `$${(minor / 100).toFixed(2)}`;
}

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  awaiting_payment: 'Awaiting Payment',
  under_review: 'Under Review (Paid)',
  revision_requested: 'Revision Requested',
  published: 'Published',
};

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function resolveImageMime(file: File): string {
  if (file.type && ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return file.type;
}

function hasTextInHtml(html: string): boolean {
  return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0;
}

export function EditorialDesk({
  submissions,
  posts,
  videos,
  onSubmissionsUpdated,
  onContentUpdated,
  onNotify,
}: EditorialDeskProps) {
  const { getToken } = useAppAuth();
  const [deskMode, setDeskMode] = useState<'submissions' | 'blog_admin' | 'nma_tv'>('blog_admin');

  // Manuscript queue state
  const [filterStatus, setFilterStatus] = useState<'all' | SubmissionStatus>('all');
  const [activeSub, setActiveSub] = useState<JournalSubmission | null>(null);
  const [volume, setVolume] = useState('Vol. 4');
  const [issue, setIssue] = useState('Issue 3');
  const [pages, setPages] = useState('pp. 29–37');
  const [editorNote, setEditorNote] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  // Blog Management library state
  const [blogFilterSection, setBlogFilterSection] = useState<'all' | BlogSection>('all');
  const [blogSearch, setBlogSearch] = useState('');
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<number | null>(null);
  const [busyPostId, setBusyPostId] = useState<number | null>(null);

  // Blog WYSIWYG composer state
  const [postTitle, setPostTitle] = useState('');
  const [postSection, setPostSection] = useState<BlogSection>('dialogue');
  const [postPillar, setPostPillar] = useState<DialoguePillar>('community_engagement');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postBodyHtml, setPostBodyHtml] = useState('');
  const [postQuote, setPostQuote] = useState('');
  const [postAuthor, setPostAuthor] = useState(EJPHCM_MASTHEAD.editorInChief);
  const [postCreds, setPostCreds] = useState(EJPHCM_MASTHEAD.address);
  const [postReadTime, setPostReadTime] = useState('4 min read');
  const [manualReadTime, setManualReadTime] = useState(false);
  const [postFeatured, setPostFeatured] = useState(false);
  const [postImageUrl, setPostImageUrl] = useState<string>('');
  const [postImageCaption, setPostImageCaption] = useState<string>('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadPct, setImageUploadPct] = useState(0);
  const [publishingContent, setPublishingContent] = useState(false);

  // NMA TV Broadcast state
  const [vidTitle, setVidTitle] = useState('');
  const [vidSeries, setVidSeries] = useState('NMA TV Policy Roundtable');
  const [vidDuration, setVidDuration] = useState('18:30');
  const [vidAired, setVidAired] = useState('Dec 2026');
  const [vidUrl, setVidUrl] = useState(EJPHCM_MASTHEAD.nmaTvUrl);
  const [vidDesc, setVidDesc] = useState('');
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<number | null>(null);
  const [busyVideoId, setBusyVideoId] = useState<number | null>(null);

  const filteredSubmissions = useMemo(() => {
    if (filterStatus === 'all') return submissions;
    return submissions.filter((s) => s.status === filterStatus);
  }, [submissions, filterStatus]);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (blogFilterSection !== 'all' && post.section !== blogFilterSection) return false;
      if (blogSearch.trim()) {
        const q = blogSearch.toLowerCase();
        return (
          post.title.toLowerCase().includes(q) ||
          post.authorName.toLowerCase().includes(q) ||
          post.excerpt.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, blogFilterSection, blogSearch]);

  const resetBlogForm = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostSection('dialogue');
    setPostPillar('community_engagement');
    setPostExcerpt('');
    setPostBodyHtml('');
    setPostQuote('');
    setPostAuthor(EJPHCM_MASTHEAD.editorInChief);
    setPostCreds(EJPHCM_MASTHEAD.address);
    setPostReadTime('4 min read');
    setManualReadTime(false);
    setPostFeatured(false);
    setPostImageUrl('');
    setPostImageCaption('');
    setImageUploadPct(0);
    setActionError('');
  };

  const loadPostIntoEditor = (post: EditorialPost) => {
    setActionError('');
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostSection(post.section);
    setPostPillar(post.subPillar || 'dialogue');
    setPostExcerpt(post.excerpt);
    setPostBodyHtml(blocksToEditorHtml(post.bodyParagraphs));
    setPostQuote(post.pullQuote || '');
    setPostAuthor(post.authorName);
    setPostCreds(post.authorCredentials);
    setPostReadTime(post.readingTime || '4 min read');
    setManualReadTime(true);
    setPostFeatured(post.featured);
    setPostImageUrl(post.imageUrl || '');
    setPostImageCaption(post.imageCaption || '');
    setImageUploadPct(0);
  };

  const handleEditorChange = (html: string, wordCount: number) => {
    setPostBodyHtml(html);
    if (!manualReadTime) {
      const minutes = Math.max(1, Math.round(wordCount / 200));
      setPostReadTime(`${minutes} min read`);
    }
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setActionError('');
    const mime = resolveImageMime(file);
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
      setActionError('Cover image must be a JPG, PNG, or WebP file.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setActionError('Cover image exceeds the 5 MB limit.');
      return;
    }

    setImageUploading(true);
    setImageUploadPct(10);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired. Please sign in again.');
      const signed = await requestBlogImageUploadUrl(token, mime, file.size);
      await uploadBlogImageFile(signed.uploadUrl, file, setImageUploadPct);
      setPostImageUrl(signed.publicUrl);
      onNotify('Cover image uploaded and attached to draft.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to upload cover image.');
      setImageUploadPct(0);
    } finally {
      setImageUploading(false);
    }
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');

    if (!postTitle.trim() || !postExcerpt.trim() || !hasTextInHtml(postBodyHtml)) {
      setActionError('Please enter an article title, editorial deck, and article body.');
      return;
    }

    setPublishingContent(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');

      const payload = {
        title: postTitle.trim(),
        section: postSection,
        subPillar: postSection === 'dialogue' ? postPillar : null,
        excerpt: postExcerpt.trim(),
        bodyHtml: postBodyHtml,
        pullQuote: postQuote.trim() || null,
        authorName: postAuthor.trim() || EJPHCM_MASTHEAD.editorInChief,
        authorCredentials: postCreds.trim() || EJPHCM_MASTHEAD.address,
        imageUrl: postImageUrl.trim() ? postImageUrl.trim() : null,
        imageCaption: postImageCaption.trim() || null,
        readingTime: postReadTime.trim() || '4 min read',
        featured: postFeatured,
      };

      if (editingPostId !== null) {
        await updateEditorialPost(token, editingPostId, payload);
        await onContentUpdated();
        onNotify(`Updated article "${payload.title}".`);
      } else {
        await createEditorialPost(token, payload);
        await onContentUpdated();
        resetBlogForm();
        onNotify(`Published "${payload.title}" to Public Health Dialogue & Voices.`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save editorial article.');
    } finally {
      setPublishingContent(false);
    }
  };

  const handleToggleFeatured = async (post: EditorialPost) => {
    setActionError('');
    setBusyPostId(post.id);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      await updateEditorialPost(token, post.id, { featured: !post.featured });
      if (editingPostId === post.id) {
        setPostFeatured(!post.featured);
      }
      await onContentUpdated();
      onNotify(
        !post.featured
          ? `"${post.title}" set as homepage lead story.`
          : `"${post.title}" removed from homepage lead slot.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update featured status.');
    } finally {
      setBusyPostId(null);
    }
  };

  const handleDeletePost = async (post: EditorialPost) => {
    setActionError('');
    setBusyPostId(post.id);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      await deleteEditorialPost(token, post.id);
      if (editingPostId === post.id) {
        resetBlogForm();
      }
      setConfirmDeletePostId(null);
      await onContentUpdated();
      onNotify(`Deleted article "${post.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete article.');
    } finally {
      setBusyPostId(null);
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setPublishingContent(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      await createNmaVideo(token, {
        title: vidTitle,
        series: vidSeries,
        duration: vidDuration,
        airedAt: vidAired,
        videoUrl: vidUrl,
        description: vidDesc,
      });
      setVidTitle('');
      setVidDesc('');
      await onContentUpdated();
      onNotify('Broadcast link added to NMA TV section.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add broadcast.');
    } finally {
      setPublishingContent(false);
    }
  };

  const handleDeleteVideo = async (video: NmaVideo) => {
    setActionError('');
    setBusyVideoId(video.id);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      await deleteNmaVideo(token, video.id);
      setConfirmDeleteVideoId(null);
      await onContentUpdated();
      onNotify(`Removed NMA TV broadcast "${video.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete broadcast.');
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleDownload = async (submissionId: number) => {
    try {
      const token = await getToken();
      const { downloadUrl } = await fetchDownloadUrl(submissionId, token);
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to download manuscript.');
    }
  };

  const handleStatusUpdate = async (
    submission: JournalSubmission,
    nextStatus: SubmissionStatus
  ) => {
    setActionError('');
    setSavingId(submission.id);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      await updateAdminSubmission(token, submission.id, {
        status: nextStatus,
        editorNote: editorNote.trim() || submission.editorNote,
        volume: nextStatus === 'published' ? volume.trim() : submission.volume,
        issue: nextStatus === 'published' ? issue.trim() : submission.issue,
        pages: nextStatus === 'published' ? pages.trim() : submission.pages,
      });
      await onSubmissionsUpdated();
      setActiveSub(null);
      setEditorNote('');
      onNotify(
        nextStatus === 'published'
          ? `${submission.accessionCode} published to the EJPHCM archive.`
          : `${submission.accessionCode} updated to ${STATUS_LABELS[nextStatus]}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update submission.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D6CEBE] pb-4">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#1C1917]">
            EJPHCM Admin &amp; Editorial Desk
          </h3>
          <p className="mt-1 text-sm text-[#57534E]">
            Manage magazine blog posts with rich formatting and cover uploads, curate NMA TV
            broadcasts, or adjudicate journal manuscripts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-[#EBE6DF] p-1">
          <button
            type="button"
            onClick={() => setDeskMode('blog_admin')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              deskMode === 'blog_admin'
                ? 'bg-[#FCFBF8] text-[#1C1917]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Blog Management ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setDeskMode('nma_tv')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              deskMode === 'nma_tv'
                ? 'bg-[#FCFBF8] text-[#1C1917]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            NMA TV ({videos.length})
          </button>
          <button
            type="button"
            onClick={() => setDeskMode('submissions')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              deskMode === 'submissions'
                ? 'bg-[#FCFBF8] text-[#1C1917]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Manuscript Queue ({submissions.length})
          </button>
        </div>
      </div>

      {actionError && (
        <div className="border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-xs font-medium text-[#9A3412]">
          {actionError}
        </div>
      )}

      {/* TAB 1: BLOG MANAGEMENT (LIST + WYSIWYG + IMAGE UPLOADER) */}
      {deskMode === 'blog_admin' && (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Column: Published Blog Inventory */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
                Published Dispatches
              </h4>
              <button
                type="button"
                onClick={resetBlogForm}
                className="inline-flex items-center gap-1.5 bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] transition-colors"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>New Article</span>
              </button>
            </div>

            <div className="space-y-2.5 border border-[#D6CEBE] bg-[#FCFBF8] p-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#57534E]" />
                <input
                  type="search"
                  value={blogSearch}
                  onChange={(e) => setBlogSearch(e.target.value)}
                  placeholder="Search articles by title or author..."
                  aria-label="Search blog articles"
                  className="w-full border border-[#D6CEBE] bg-[#F7F4EE] py-2 pl-8 pr-3 text-xs text-[#1C1917] placeholder:text-[#57534E] focus:border-[#9A3412] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1 bg-[#EBE6DF] p-1">
                {(
                  [
                    ['all', 'All'],
                    ['dialogue', 'Dialogue'],
                    ['lectures', 'Lectures'],
                    ['health_days', 'Health Days'],
                  ] as const
                ).map(([secKey, label]) => (
                  <button
                    key={secKey}
                    type="button"
                    onClick={() => setBlogFilterSection(secKey)}
                    className={`flex-1 px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      blogFilterSection === secKey
                        ? 'bg-[#FCFBF8] text-[#1C1917]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredPosts.length === 0 ? (
              <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-8 text-center text-xs text-[#57534E]">
                No blog posts match your filter.
              </div>
            ) : (
              <div className="divide-y divide-[#D6CEBE] border border-[#D6CEBE] bg-[#FCFBF8] max-h-[820px] overflow-y-auto">
                {filteredPosts.map((post) => {
                  const isEditing = editingPostId === post.id;
                  const isConfirmingDelete = confirmDeletePostId === post.id;
                  const isBusy = busyPostId === post.id;

                  return (
                    <div
                      key={post.id}
                      className={`p-4 transition-colors ${
                        isEditing ? 'bg-[#EBE6DF]/70' : 'hover:bg-[#F7F4EE]/70'
                      }`}
                    >
                      <div className="flex gap-3">
                        {post.imageUrl ? (
                          <img
                            src={post.imageUrl}
                            alt={post.title}
                            referrerPolicy="no-referrer"
                            className="h-14 w-20 shrink-0 border border-[#D6CEBE] object-cover bg-[#EBE6DF]"
                          />
                        ) : (
                          <div className="flex h-14 w-20 shrink-0 items-center justify-center border border-[#D6CEBE] bg-[#EBE6DF] text-[10px] font-mono uppercase text-[#57534E]">
                            Text
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#57534E]">
                            <span className="font-semibold text-[#1C1917]">
                              {SECTION_LABELS[post.section]}
                            </span>
                            {post.subPillar && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{PILLAR_LABELS[post.subPillar]}</span>
                              </>
                            )}
                            {post.featured && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[#9A3412]">Lead Story</span>
                              </>
                            )}
                          </div>

                          <h5 className="mt-1 font-serif text-base font-semibold leading-snug text-[#1C1917] line-clamp-2">
                            {post.title}
                          </h5>

                          <p className="mt-1 text-[11px] text-[#57534E] tabular-nums">
                            {post.authorName} · {post.readingTime} ·{' '}
                            {formatEditorialDate(post.publishedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D6CEBE]/70 pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => loadPostIntoEditor(post)}
                            className={`inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              isEditing
                                ? 'border-[#1C1917] bg-[#1C1917] text-[#FCFBF8]'
                                : 'border-[#D6CEBE] bg-[#F7F4EE] text-[#1C1917] hover:border-[#9A3412]'
                            }`}
                          >
                            <Pencil className="h-3 w-3" />
                            <span>{isEditing ? 'Editing' : 'Edit'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleFeatured(post)}
                            title={
                              post.featured
                                ? 'Remove from homepage hero slot'
                                : 'Set as homepage lead story'
                            }
                            className={`inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                              post.featured
                                ? 'border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412]'
                                : 'border-[#D6CEBE] bg-[#F7F4EE] text-[#57534E] hover:text-[#1C1917]'
                            }`}
                          >
                            <Star className="h-3 w-3" />
                            <span>{post.featured ? 'Featured' : 'Set Lead'}</span>
                          </button>
                        </div>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeletePost(post)}
                              className="bg-[#9A3412] px-2.5 py-1 text-[11px] font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-50"
                            >
                              {isBusy ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeletePostId(null)}
                              className="px-2 py-1 text-[11px] text-[#57534E] hover:text-[#1C1917]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(post.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#57534E] hover:text-[#9A3412]"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: WYSIWYG Composer & Image Uploader */}
          <div className="lg:col-span-7 border border-[#D6CEBE] bg-[#FCFBF8] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CEBE] pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9A3412]">
                  {editingPostId !== null ? 'Editing Published Article' : 'New Editorial Dispatch'}
                </p>
                <h4 className="mt-0.5 font-serif text-xl font-semibold text-[#1C1917]">
                  {editingPostId !== null
                    ? postTitle || 'Untitled Article'
                    : 'Compose & Publish Blog Article'}
                </h4>
              </div>

              {editingPostId !== null && (
                <button
                  type="button"
                  onClick={resetBlogForm}
                  className="inline-flex items-center gap-1 border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:border-[#9A3412]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel Edit</span>
                </button>
              )}
            </div>

            <form onSubmit={handleSavePost} className="mt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1C1917]">Article Title</label>
                  <input
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Headline for Public Health Dialogue & Voices"
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Section</label>
                  <select
                    value={postSection}
                    onChange={(e) => setPostSection(e.target.value as BlogSection)}
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  >
                    <option value="dialogue">Public Health Dialogue</option>
                    <option value="lectures">Public Health Lectures</option>
                    <option value="health_days">Celebration of Public Health Days</option>
                  </select>
                </div>

                {postSection === 'dialogue' ? (
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917]">
                      Dialogue Sub-Pillar
                    </label>
                    <select
                      value={postPillar}
                      onChange={(e) => setPostPillar(e.target.value as DialoguePillar)}
                      className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                    >
                      <option value="community_engagement">Community Engagement</option>
                      <option value="advocacy">Advocacy</option>
                      <option value="dialogue">Dialogue</option>
                      <option value="community_mobilization">Community Mobilization</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917]">
                      Reading Time
                    </label>
                    <input
                      type="text"
                      value={postReadTime}
                      onChange={(e) => {
                        setManualReadTime(true);
                        setPostReadTime(e.target.value);
                      }}
                      className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Author Name</label>
                  <input
                    type="text"
                    value={postAuthor}
                    onChange={(e) => setPostAuthor(e.target.value)}
                    placeholder={EJPHCM_MASTHEAD.editorInChief}
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Author Credentials / Unit
                  </label>
                  <input
                    type="text"
                    value={postCreds}
                    onChange={(e) => setPostCreds(e.target.value)}
                    placeholder={EJPHCM_MASTHEAD.address}
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  />
                </div>

                {postSection === 'dialogue' && (
                  <div>
                    <label className="block text-xs font-medium text-[#1C1917]">Reading Time</label>
                    <input
                      type="text"
                      value={postReadTime}
                      onChange={(e) => {
                        setManualReadTime(true);
                        setPostReadTime(e.target.value);
                      }}
                      className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#1C1917]">
                    <input
                      type="checkbox"
                      checked={postFeatured}
                      onChange={(e) => setPostFeatured(e.target.checked)}
                      className="h-4 w-4 accent-[#9A3412]"
                    />
                    <span>Feature as Homepage Lead Story</span>
                  </label>
                </div>
              </div>

              {/* Cover Image Upload & Preview */}
              <div className="border border-[#D6CEBE] bg-[#F7F4EE] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1C1917]">
                      Cover Photograph / Editorial Image
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      JPG, PNG, or WebP up to 5 MB · Stored securely in Cloudflare R2
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#1C1917] px-3 py-2 text-xs font-medium text-[#FCFBF8] hover:bg-[#9A3412] transition-colors">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>
                        {imageUploading
                          ? `Uploading ${imageUploadPct}%...`
                          : postImageUrl
                            ? 'Replace Image'
                            : 'Upload Cover Image'}
                      </span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        disabled={imageUploading}
                        onChange={handleImageFileSelect}
                        className="sr-only"
                      />
                    </label>

                    {postImageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setPostImageUrl('');
                          setPostImageCaption('');
                          setImageUploadPct(0);
                        }}
                        className="border border-[#D6CEBE] bg-[#FCFBF8] px-2.5 py-2 text-xs font-medium text-[#57534E] hover:text-[#9A3412]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {imageUploading && (
                  <div className="h-1.5 w-full bg-[#EBE6DF]">
                    <div
                      className="h-full bg-[#9A3412] transition-all duration-150"
                      style={{ width: `${imageUploadPct}%` }}
                    />
                  </div>
                )}

                {postImageUrl && (
                  <div className="grid gap-4 sm:grid-cols-12 items-start pt-1">
                    <div className="sm:col-span-5">
                      <img
                        src={postImageUrl}
                        alt={postImageCaption || postTitle || 'Cover preview'}
                        referrerPolicy="no-referrer"
                        className="aspect-[16/10] w-full border border-[#D6CEBE] object-cover bg-[#EBE6DF]"
                      />
                    </div>
                    <div className="sm:col-span-7 space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[#57534E]">
                          Photograph Caption / Credit (Optional)
                        </label>
                        <input
                          type="text"
                          value={postImageCaption}
                          onChange={(e) => setPostImageCaption(e.target.value)}
                          placeholder="e.g., Community dialogue briefing at ISTH outreach clinic"
                          className="mt-1 w-full border border-[#D6CEBE] bg-[#FCFBF8] px-3 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                        />
                      </div>
                      <p className="font-mono text-[11px] text-[#57534E] truncate">
                        Asset: {postImageUrl}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917]">
                  Editorial Deck / Summary Excerpt
                </label>
                <textarea
                  rows={2}
                  required
                  value={postExcerpt}
                  onChange={(e) => setPostExcerpt(e.target.value)}
                  placeholder="Concise 1–2 sentence lead summary displayed on cards and below the headline..."
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] p-3 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#1C1917]">
                  Article Body (WYSIWYG Rich Editor)
                </label>
                <RichTextEditor valueHtml={postBodyHtml} onChange={handleEditorChange} />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917]">
                  Featured Pull Quote (Optional)
                </label>
                <input
                  type="text"
                  value={postQuote}
                  onChange={(e) => setPostQuote(e.target.value)}
                  placeholder="Highlighted editorial quotation for the reader view"
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D6CEBE] pt-4">
                <p className="text-xs text-[#57534E]">
                  {editingPostId !== null
                    ? 'Changes update the live magazine immediately.'
                    : 'Article will appear immediately on the magazine and section feeds.'}
                </p>
                <button
                  type="submit"
                  disabled={publishingContent || imageUploading}
                  className="inline-flex items-center gap-2 bg-[#9A3412] px-6 py-2.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-60 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {publishingContent
                      ? editingPostId !== null
                        ? 'Saving Changes...'
                        : 'Publishing...'
                      : editingPostId !== null
                        ? 'Save Article Changes'
                        : 'Publish to Magazine'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: NMA TV BROADCAST MANAGEMENT */}
      {deskMode === 'nma_tv' && (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
              NMA TV Broadcasts ({videos.length})
            </h4>

            {videos.length === 0 ? (
              <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-8 text-center text-xs text-[#57534E]">
                No broadcasts linked yet.
              </div>
            ) : (
              <div className="divide-y divide-[#D6CEBE] border border-[#D6CEBE] bg-[#FCFBF8]">
                {videos.map((video) => {
                  const isConfirming = confirmDeleteVideoId === video.id;
                  const isBusy = busyVideoId === video.id;
                  return (
                    <div key={video.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#57534E] tabular-nums">
                        <span className="font-semibold text-[#9A3412]">{video.series}</span>
                        <span>
                          {video.duration} · {video.airedAt}
                        </span>
                      </div>
                      <h5 className="font-serif text-base font-semibold text-[#1C1917]">
                        {video.title}
                      </h5>
                      <p className="text-xs text-[#57534E] line-clamp-2">{video.description}</p>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D6CEBE]/70">
                        <a
                          href={video.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-medium text-[#1C1917] underline underline-offset-4 hover:text-[#9A3412]"
                        >
                          Open Broadcast URL
                        </a>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteVideo(video)}
                              className="bg-[#9A3412] px-2.5 py-1 text-[11px] font-semibold text-[#FCFBF8] hover:bg-[#7C2D12]"
                            >
                              {isBusy ? 'Removing...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteVideoId(null)}
                              className="px-2 py-1 text-[11px] text-[#57534E]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteVideoId(video.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#57534E] hover:text-[#9A3412]"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 border border-[#D6CEBE] bg-[#FCFBF8] p-6">
            <div className="flex items-center gap-2 border-b border-[#D6CEBE] pb-4">
              <Video className="h-4 w-4 text-[#9A3412]" />
              <h4 className="font-serif text-xl font-semibold text-[#1C1917]">
                Link NMA TV Broadcast
              </h4>
            </div>

            <form onSubmit={handleCreateVideo} className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">Broadcast Title</label>
                <input
                  type="text"
                  required
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1C1917]">Program Series</label>
                <input
                  type="text"
                  value={vidSeries}
                  onChange={(e) => setVidSeries(e.target.value)}
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Duration</label>
                  <input
                    type="text"
                    value={vidDuration}
                    onChange={(e) => setVidDuration(e.target.value)}
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Aired Date</label>
                  <input
                    type="text"
                    value={vidAired}
                    onChange={(e) => setVidAired(e.target.value)}
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">NMA TV Video URL</label>
                <input
                  type="url"
                  required
                  value={vidUrl}
                  onChange={(e) => setVidUrl(e.target.value)}
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">Summary</label>
                <textarea
                  rows={3}
                  required
                  value={vidDesc}
                  onChange={(e) => setVidDesc(e.target.value)}
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#F7F4EE] p-3 text-sm"
                />
              </div>
              <div className="md:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={publishingContent}
                  className="bg-[#9A3412] px-6 py-2.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-60"
                >
                  {publishingContent ? 'Adding...' : 'Add Broadcast to NMA TV'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: MANUSCRIPT QUEUE */}
      {deskMode === 'submissions' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#EBE6DF] p-1 w-fit">
            {(
              [
                ['all', 'All'],
                ['under_review', 'Paid & Under Review'],
                ['awaiting_payment', 'Awaiting Payment'],
                ['revision_requested', 'Revision Requested'],
                ['published', 'Published'],
              ] as const
            ).map(([statusKey, label]) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setFilterStatus(statusKey)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterStatus === statusKey
                    ? 'bg-[#FCFBF8] text-[#1C1917]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-8 text-center text-sm text-[#57534E]">
              No manuscripts in this queue.
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#D6CEBE] bg-[#FCFBF8]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#D6CEBE] bg-[#F7F4EE] text-xs font-semibold text-[#57534E]">
                  <tr>
                    <th className="px-4 py-3">Accession</th>
                    <th className="px-4 py-3">Manuscript &amp; Author</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEBE]">
                  {filteredSubmissions.map((sub) => {
                    const paid = sub.latestPayment?.status === 'paid';
                    return (
                      <React.Fragment key={sub.id}>
                        <tr className="hover:bg-[#F7F4EE]/60">
                          <td className="px-4 py-4 align-top font-mono text-xs text-[#1C1917] tabular-nums whitespace-nowrap">
                            {sub.accessionCode}
                          </td>
                          <td className="px-4 py-4 align-top max-w-md">
                            <p className="font-serif font-semibold text-[#1C1917]">{sub.title}</p>
                            <p className="mt-1 text-xs text-[#57534E]">
                              {sub.authorsList} · {sub.articleType}
                            </p>
                          </td>
                          <td className="px-4 py-4 align-top text-xs tabular-nums whitespace-nowrap">
                            {sub.latestPayment ? (
                              <div>
                                <span
                                  className={
                                    paid ? 'font-semibold text-[#14532D]' : 'text-[#57534E]'
                                  }
                                >
                                  {paid ? 'Verified Paid' : 'Pending'} ·{' '}
                                  {formatMoney(
                                    sub.latestPayment.amountMinor,
                                    sub.latestPayment.currency
                                  )}
                                </span>
                                <p className="mt-0.5 font-mono text-[11px] text-[#57534E]">
                                  {sub.latestPayment.reference}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[#57534E]">
                                {sub.status === 'published' ? 'Archived' : 'Unpaid'}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 align-top text-xs font-medium text-[#1C1917] whitespace-nowrap">
                            {STATUS_LABELS[sub.status]}
                          </td>
                          <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDownload(sub.id)}
                                className="inline-flex items-center gap-1 border border-[#D6CEBE] bg-[#F7F4EE] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:border-[#9A3412]"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>File</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSub(activeSub?.id === sub.id ? null : sub);
                                  setEditorNote(sub.editorNote || '');
                                  setVolume(sub.volume || 'Vol. 4');
                                  setIssue(sub.issue || 'Issue 3');
                                  setPages(sub.pages || 'pp. 29–37');
                                }}
                                className="bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#9A3412] transition-colors"
                              >
                                Review
                              </button>
                            </div>
                          </td>
                        </tr>

                        {activeSub?.id === sub.id && (
                          <tr className="bg-[#F7F4EE]">
                            <td colSpan={5} className="px-6 py-6">
                              <div className="grid gap-6 lg:grid-cols-12">
                                <div className="lg:col-span-7 space-y-3">
                                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9A3412]">
                                    Abstract &amp; File
                                  </p>
                                  <p className="text-sm leading-relaxed text-[#1C1917]">
                                    {sub.abstract}
                                  </p>
                                  <p className="text-xs text-[#57534E]">
                                    Affiliations: {sub.affiliations} · Keywords: {sub.keywords}
                                  </p>
                                  <p className="text-xs font-mono text-[#57534E]">
                                    R2 Key: {sub.r2ObjectKey} ({sub.fileName})
                                  </p>
                                </div>

                                <div className="lg:col-span-5 space-y-3 border-t border-[#D6CEBE] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                                  <div className="grid grid-cols-3 gap-2">
                                    <div>
                                      <label className="block text-[11px] font-medium text-[#57534E]">
                                        Volume
                                      </label>
                                      <input
                                        type="text"
                                        value={volume}
                                        onChange={(e) => setVolume(e.target.value)}
                                        className="mt-1 w-full border border-[#D6CEBE] bg-[#FCFBF8] px-2.5 py-1.5 text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-medium text-[#57534E]">
                                        Issue
                                      </label>
                                      <input
                                        type="text"
                                        value={issue}
                                        onChange={(e) => setIssue(e.target.value)}
                                        className="mt-1 w-full border border-[#D6CEBE] bg-[#FCFBF8] px-2.5 py-1.5 text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-medium text-[#57534E]">
                                        Pages
                                      </label>
                                      <input
                                        type="text"
                                        value={pages}
                                        onChange={(e) => setPages(e.target.value)}
                                        className="mt-1 w-full border border-[#D6CEBE] bg-[#FCFBF8] px-2.5 py-1.5 text-xs"
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <label className="block text-[11px] font-medium text-[#57534E]">
                                      Editorial Decision Note
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={editorNote}
                                      onChange={(e) => setEditorNote(e.target.value)}
                                      placeholder="Notes for the author or archive record..."
                                      className="mt-1 w-full border border-[#D6CEBE] bg-[#FCFBF8] p-2.5 text-xs"
                                    />
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      disabled={savingId === sub.id || !paid}
                                      onClick={() => handleStatusUpdate(sub, 'published')}
                                      className="inline-flex items-center gap-1.5 bg-[#9A3412] px-4 py-2 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>
                                        {paid ? 'Publish to EJPHCM' : 'Awaiting Fee Payment'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingId === sub.id}
                                      onClick={() => handleStatusUpdate(sub, 'revision_requested')}
                                      className="border border-[#D6CEBE] bg-[#FCFBF8] px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:border-[#9A3412]"
                                    >
                                      Request Revision
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
