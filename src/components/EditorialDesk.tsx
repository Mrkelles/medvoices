import { CheckCircle2, Download, FilePlus2, Video } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  createEditorialPost,
  createNmaVideo,
  fetchDownloadUrl,
  updateAdminSubmission,
} from '../lib/api';
import type {
  BlogSection,
  DialoguePillar,
  EditorialPost,
  JournalSubmission,
  NmaVideo,
  SubmissionStatus,
} from '../types';
import { EJPHCM_MASTHEAD } from '../types';
import { useAppAuth } from './AuthBridge';

interface EditorialDeskProps {
  submissions: JournalSubmission[];
  onSubmissionsUpdated: () => Promise<void>;
  onContentCreated: (post?: EditorialPost, video?: NmaVideo) => Promise<void>;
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

export function EditorialDesk({
  submissions,
  onSubmissionsUpdated,
  onContentCreated,
  onNotify,
}: EditorialDeskProps) {
  const { getToken } = useAppAuth();
  const [deskMode, setDeskMode] = useState<'submissions' | 'publish_blog'>('submissions');
  const [filterStatus, setFilterStatus] = useState<'all' | SubmissionStatus>('all');
  const [activeSub, setActiveSub] = useState<JournalSubmission | null>(null);
  const [volume, setVolume] = useState('Vol. 4');
  const [issue, setIssue] = useState('Issue 3');
  const [pages, setPages] = useState('pp. 29–37');
  const [editorNote, setEditorNote] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  // Blog / NMA TV Publisher state
  const [contentKind, setContentKind] = useState<'post' | 'video'>('post');
  const [postTitle, setPostTitle] = useState('');
  const [postSection, setPostSection] = useState<BlogSection>('dialogue');
  const [postPillar, setPostPillar] = useState<DialoguePillar>('community_engagement');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postQuote, setPostQuote] = useState('');
  const [postAuthor, setPostAuthor] = useState('');
  const [postCreds, setPostCreds] = useState('');
  const [postReadTime, setPostReadTime] = useState('5 min read');

  const [vidTitle, setVidTitle] = useState('');
  const [vidSeries, setVidSeries] = useState('NMA TV Policy Roundtable');
  const [vidDuration, setVidDuration] = useState('18:30');
  const [vidAired, setVidAired] = useState('Dec 2026');
  const [vidUrl, setVidUrl] = useState(EJPHCM_MASTHEAD.nmaTvUrl);
  const [vidDesc, setVidDesc] = useState('');
  const [publishingContent, setPublishingContent] = useState(false);

  const filteredSubmissions = useMemo(() => {
    if (filterStatus === 'all') return submissions;
    return submissions.filter((s) => s.status === filterStatus);
  }, [submissions, filterStatus]);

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

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setPublishingContent(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      const res = await createEditorialPost(token, {
        title: postTitle,
        section: postSection,
        subPillar: postSection === 'dialogue' ? postPillar : null,
        excerpt: postExcerpt,
        bodyText: postBody,
        pullQuote: postQuote || undefined,
        authorName: postAuthor || EJPHCM_MASTHEAD.editorInChief,
        authorCredentials: postCreds || EJPHCM_MASTHEAD.address,
        readingTime: postReadTime,
      });
      setPostTitle('');
      setPostExcerpt('');
      setPostBody('');
      setPostQuote('');
      await onContentCreated(res.post, undefined);
      onNotify('New editorial article published to Public Health Dialogue & Voices.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not publish article.');
    } finally {
      setPublishingContent(false);
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setPublishingContent(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Editorial session expired.');
      const res = await createNmaVideo(token, {
        title: vidTitle,
        series: vidSeries,
        duration: vidDuration,
        airedAt: vidAired,
        videoUrl: vidUrl,
        description: vidDesc,
      });
      setVidTitle('');
      setVidDesc('');
      await onContentCreated(undefined, res.video);
      onNotify('Broadcast link added to NMA TV section.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add broadcast.');
    } finally {
      setPublishingContent(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D6CEBE] pb-4">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#1C1917]">
            EJPHCM Editorial Desk
          </h3>
          <p className="mt-1 text-sm text-[#57534E]">
            Review fee-verified submissions, publish articles to the open-access archive, or post
            new magazine dispatches.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#EBE6DF] p-1">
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
          <button
            type="button"
            onClick={() => setDeskMode('publish_blog')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              deskMode === 'publish_blog'
                ? 'bg-[#FCFBF8] text-[#1C1917]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Publish Blog &amp; NMA TV
          </button>
        </div>
      </div>

      {actionError && (
        <div className="border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-xs font-medium text-[#9A3412]">
          {actionError}
        </div>
      )}

      {deskMode === 'submissions' ? (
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
      ) : (
        <div className="border border-[#D6CEBE] bg-[#FCFBF8] p-6 sm:p-8">
          <div className="flex gap-2 border-b border-[#D6CEBE] pb-4">
            <button
              type="button"
              onClick={() => setContentKind('post')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors ${
                contentKind === 'post'
                  ? 'bg-[#1C1917] text-[#FCFBF8]'
                  : 'bg-[#EBE6DF] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>Publish Blog Article</span>
            </button>
            <button
              type="button"
              onClick={() => setContentKind('video')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors ${
                contentKind === 'video'
                  ? 'bg-[#1C1917] text-[#FCFBF8]'
                  : 'bg-[#EBE6DF] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>Link NMA TV Broadcast</span>
            </button>
          </div>

          {contentKind === 'post' ? (
            <form onSubmit={handleCreatePost} className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">Article Title</label>
                <input
                  type="text"
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1917]">Section</label>
                <select
                  value={postSection}
                  onChange={(e) => setPostSection(e.target.value as BlogSection)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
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
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                  >
                    <option value="community_engagement">Community Engagement</option>
                    <option value="advocacy">Advocacy</option>
                    <option value="dialogue">Dialogue</option>
                    <option value="community_mobilization">Community Mobilization</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Reading Time</label>
                  <input
                    type="text"
                    value={postReadTime}
                    onChange={(e) => setPostReadTime(e.target.value)}
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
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
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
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
                  placeholder="Department of Public Health and Community Medicine, ISTH"
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">
                  Editorial Deck / Excerpt
                </label>
                <textarea
                  rows={2}
                  required
                  value={postExcerpt}
                  onChange={(e) => setPostExcerpt(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] p-3 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">
                  Full Essay Text (separate paragraphs with blank lines)
                </label>
                <textarea
                  rows={5}
                  required
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] p-3 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">
                  Pull Quote (Optional)
                </label>
                <input
                  type="text"
                  value={postQuote}
                  onChange={(e) => setPostQuote(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>

              <div className="md:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={publishingContent}
                  className="bg-[#9A3412] px-6 py-2.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-60"
                >
                  {publishingContent ? 'Publishing...' : 'Publish to Magazine'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCreateVideo} className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">Broadcast Title</label>
                <input
                  type="text"
                  required
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1C1917]">Program Series</label>
                <input
                  type="text"
                  value={vidSeries}
                  onChange={(e) => setVidSeries(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Duration</label>
                  <input
                    type="text"
                    value={vidDuration}
                    onChange={(e) => setVidDuration(e.target.value)}
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Aired Date</label>
                  <input
                    type="text"
                    value={vidAired}
                    onChange={(e) => setVidAired(e.target.value)}
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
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
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#1C1917]">Summary</label>
                <textarea
                  rows={3}
                  required
                  value={vidDesc}
                  onChange={(e) => setVidDesc(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#F7F4EE] p-3 text-sm"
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
          )}
        </div>
      )}
    </div>
  );
}
