import { ArrowRight, ExternalLink, Play, Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { DialoguePillar, EditorialPost, NmaVideo } from '../types';
import { EJPHCM_MASTHEAD, PILLAR_LABELS, SECTION_LABELS } from '../types';
import { useAppAuth } from './AuthBridge';
import { DocumentaryImage, formatEditorialDate } from './ArticleReaderView';
import type { NavDestination } from './TopBar';

const DIALOGUE_PILLARS: Array<{ id: 'all' | DialoguePillar; label: string }> = [
  { id: 'all', label: 'All Pillars' },
  { id: 'community_engagement', label: 'Community Engagement' },
  { id: 'advocacy', label: 'Advocacy' },
  { id: 'dialogue', label: 'Dialogue' },
  { id: 'community_mobilization', label: 'Community Mobilization' },
];

interface EditorialMagazineProps {
  posts: EditorialPost[];
  videos: NmaVideo[];
  activeView: Exclude<NavDestination, 'journal'>;
  onSelectPost: (post: EditorialPost) => void;
  onOpenJournal: (initialTab?: 'archive' | 'submit') => void;
  onNavigate: (dest: NavDestination) => void;
}

export function EditorialMagazine({
  posts,
  videos,
  activeView,
  onSelectPost,
  onOpenJournal,
  onNavigate,
}: EditorialMagazineProps) {
  const { user, openBecomeAuthor } = useAppAuth();
  const [selectedPillar, setSelectedPillar] = useState<'all' | DialoguePillar>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const leadPost = useMemo(
    () => posts.find((p) => p.featured) || posts[0] || null,
    [posts]
  );

  const dialoguePosts = useMemo(() => {
    return posts.filter((p) => {
      if (p.section !== 'dialogue') return false;
      if (selectedPillar !== 'all' && p.subPillar !== selectedPillar) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, selectedPillar, searchQuery]);

  const lecturePosts = useMemo(() => posts.filter((p) => p.section === 'lectures'), [posts]);
  const healthDayPosts = useMemo(
    () => posts.filter((p) => p.section === 'health_days'),
    [posts]
  );

  const showAllSections = activeView === 'home';

  return (
    <div>
      {/* 1. Lead Documentary Hero (visible on Home or Dialogue) */}
      {(showAllSections || activeView === 'dialogue') && leadPost && (
        <section className="border-b border-[#D6CEBE] bg-[#F7F4EE]">
          <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
              {/* Dominant Lead Documentary Story */}
              <div className="lg:col-span-8 flex flex-col justify-between">
                <button
                  type="button"
                  onClick={() => onSelectPost(leadPost)}
                  className="group block text-left"
                >
                  <DocumentaryImage
                    src={leadPost.imageUrl}
                    alt={leadPost.title}
                    aspectClass="aspect-[16/9]"
                  />
                  <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-medium text-[#57534E]">
                    <span className="text-[#9A3412]">{SECTION_LABELS[leadPost.section]}</span>
                    {leadPost.subPillar && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{PILLAR_LABELS[leadPost.subPillar]}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatEditorialDate(leadPost.publishedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{leadPost.readingTime}</span>
                  </div>
                  <h1 className="mt-2.5 font-serif text-3xl font-semibold leading-[1.15] text-[#1C1917] group-hover:text-[#9A3412] transition-colors sm:text-4xl lg:text-[2.65rem]">
                    {leadPost.title}
                  </h1>
                  <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#57534E]">
                    {leadPost.excerpt}
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#9A3412]">
                    <span>Read Full Dispatch</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
              </div>

              {/* Right Column: Editorial Mission + EJPHCM Journal Spotlight */}
              <aside className="lg:col-span-4 flex flex-col justify-between border border-[#D6CEBE] bg-[#FCFBF8] p-6 sm:p-8">
                <div>
                  <p className="text-xs font-semibold tracking-wider uppercase text-[#9A3412]">
                    Editorial Broadsheet &amp; Journal
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917]">
                    Public Health Dialogue &amp; Voices
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                    Documenting community engagement, health advocacy, public lectures, and
                    commemorative health days alongside broadcast voices from NMA TV.
                  </p>

                  <div className="mt-6 border-t border-[#D6CEBE] pt-6">
                    <p className="text-xs font-medium text-[#57534E]">Official Scholarly Journal</p>
                    <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-[#1C1917]">
                      {EJPHCM_MASTHEAD.journalName}
                    </h3>
                    <p className="mt-1.5 text-xs italic text-[#57534E]">
                      {EJPHCM_MASTHEAD.tagline}
                    </p>
                    <dl className="mt-4 space-y-1.5 text-xs text-[#57534E]">
                      <div>
                        <dt className="inline font-medium text-[#1C1917]">Department: </dt>
                        <dd className="inline">{EJPHCM_MASTHEAD.address}</dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-[#1C1917]">Editor-in-Chief: </dt>
                        <dd className="inline">{EJPHCM_MASTHEAD.editorInChief}</dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-[#1C1917]">Tel: </dt>
                        <dd className="inline tabular-nums">{EJPHCM_MASTHEAD.phone}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <div className="mt-6 space-y-2.5 border-t border-[#D6CEBE] pt-5">
                  <button
                    type="button"
                    onClick={() => onOpenJournal('archive')}
                    className="flex w-full items-center justify-between border border-[#1C1917] bg-[#1C1917] px-4 py-2.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#292524] transition-colors"
                  >
                    <span>Browse EJPHCM Archive</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => (user ? onOpenJournal('submit') : openBecomeAuthor())}
                    className="flex w-full items-center justify-between border border-[#D6CEBE] bg-[#F7F4EE] px-4 py-2.5 text-xs font-medium text-[#1C1917] hover:border-[#9A3412] hover:text-[#9A3412] transition-colors"
                  >
                    <span>{user ? 'Submit a Manuscript' : 'Become An Author'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </aside>
            </div>
          </div>
        </section>
      )}

      {/* 2. Public Health Dialogue & Pillars */}
      {(showAllSections || activeView === 'dialogue') && (
        <section className="border-b border-[#D6CEBE] bg-[#F7F4EE] py-12 lg:py-16">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-5 border-b border-[#D6CEBE] pb-6 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-medium text-[#9A3412]">Editorial Pillar Series</p>
                <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
                  Public Health Dialogue
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
                  Field reflections across community engagement, policy advocacy, multi-stakeholder
                  dialogue, and neighborhood mobilization.
                </p>
              </div>

              <div className="relative w-full md:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter dialogue essays..."
                  aria-label="Filter dialogue essays"
                  className="w-full border border-[#D6CEBE] bg-[#FCFBF8] py-2 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#57534E] focus:border-[#9A3412] focus:outline-none"
                />
              </div>
            </div>

            {/* Interactive Pillar Segmented Filter */}
            <div
              className="mt-6 flex flex-wrap items-center gap-1.5 bg-[#EBE6DF] p-1 w-fit max-w-full"
              role="tablist"
              aria-label="Dialogue sub-pillars"
            >
              {DIALOGUE_PILLARS.map((pillar) => {
                const active = selectedPillar === pillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedPillar(pillar.id)}
                    className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#FCFBF8] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {pillar.label}
                  </button>
                );
              })}
            </div>

            {dialoguePosts.length === 0 ? (
              <div className="mt-8 border border-[#D6CEBE] bg-[#FCFBF8] p-10 text-center">
                <p className="font-serif text-lg text-[#1C1917]">
                  No dialogue dispatches match your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPillar('all');
                    setSearchQuery('');
                  }}
                  className="mt-3 text-xs font-semibold text-[#9A3412] hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                {dialoguePosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onSelectPost(post)}
                    className="group flex flex-col justify-between border border-[#D6CEBE] bg-[#FCFBF8] p-6 text-left transition-colors hover:border-[#9A3412]"
                  >
                    <div>
                      {post.imageUrl ? (
                        <div className="mb-5">
                          <DocumentaryImage
                            src={post.imageUrl}
                            alt={post.title}
                            aspectClass="aspect-[4/3]"
                          />
                        </div>
                      ) : (
                        <div className="mb-5 border-b border-[#D6CEBE] pb-3 text-xs font-medium text-[#9A3412]">
                          {post.subPillar ? PILLAR_LABELS[post.subPillar] : 'Dialogue Essay'}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                        <span className="text-[#9A3412] font-medium">
                          {post.subPillar ? PILLAR_LABELS[post.subPillar] : 'Dialogue'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{post.readingTime}</span>
                      </div>

                      <h3 className="mt-2 font-serif text-xl font-semibold leading-snug text-[#1C1917] group-hover:text-[#9A3412] transition-colors">
                        {post.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#57534E] line-clamp-3">
                        {post.excerpt}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-[#D6CEBE] pt-4 text-xs text-[#57534E]">
                      <span className="font-medium text-[#1C1917]">{post.authorName}</span>
                      <span className="tabular-nums">{formatEditorialDate(post.publishedAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. Public Health Lectures & Celebration of Public Health Days */}
      {(showAllSections || activeView === 'lectures' || activeView === 'health_days') && (
        <section className="border-b border-[#D6CEBE] bg-[#EBE6DF]/45 py-12 lg:py-16">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div
              className={`grid gap-12 ${
                showAllSections ? 'lg:grid-cols-2' : 'lg:grid-cols-1 max-w-4xl mx-auto'
              }`}
            >
              {/* Public Health Lectures */}
              {(showAllSections || activeView === 'lectures') && (
                <div>
                  <div className="flex items-baseline justify-between border-b border-[#D6CEBE] pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#9A3412]">Academic &amp; Grand Rounds</p>
                      <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                        Public Health Lectures
                      </h2>
                    </div>
                    {showAllSections && (
                      <button
                        type="button"
                        onClick={() => onNavigate('lectures')}
                        className="text-xs font-semibold text-[#9A3412] hover:underline whitespace-nowrap shrink-0"
                      >
                        All Lectures
                      </button>
                    )}
                  </div>

                  <div className="mt-6 space-y-6">
                    {lecturePosts.map((lecture, idx) => (
                      <button
                        key={lecture.id}
                        type="button"
                        onClick={() => onSelectPost(lecture)}
                        className="group block w-full border border-[#D6CEBE] bg-[#FCFBF8] p-6 text-left transition-colors hover:border-[#9A3412]"
                      >
                        {lecture.imageUrl && (
                          <div className="mb-5">
                            <DocumentaryImage
                              src={lecture.imageUrl}
                              alt={lecture.title}
                              aspectClass="aspect-[4/3]"
                            />
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-xs text-[#57534E]">
                          <span className="font-semibold text-[#9A3412] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="tabular-nums">
                            {formatEditorialDate(lecture.publishedAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{lecture.readingTime}</span>
                        </div>
                        <h3 className="mt-2 font-serif text-xl font-semibold text-[#1C1917] group-hover:text-[#9A3412] transition-colors">
                          {lecture.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                          {lecture.excerpt}
                        </p>
                        <p className="mt-3 text-xs font-medium text-[#1C1917]">
                          {lecture.authorName} —{' '}
                          <span className="font-normal text-[#57534E]">
                            {lecture.authorCredentials}
                          </span>
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Celebration of Public Health Days */}
              {(showAllSections || activeView === 'health_days') && (
                <div>
                  <div className="flex items-baseline justify-between border-b border-[#D6CEBE] pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#9A3412]">
                        Commemorative Campaigns &amp; Screening
                      </p>
                      <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                        Celebration of Public Health Days
                      </h2>
                    </div>
                    {showAllSections && (
                      <button
                        type="button"
                        onClick={() => onNavigate('health_days')}
                        className="text-xs font-semibold text-[#9A3412] hover:underline whitespace-nowrap shrink-0"
                      >
                        All Observances
                      </button>
                    )}
                  </div>

                  <div className="mt-6 space-y-6">
                    {healthDayPosts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectPost(item)}
                        className="group block w-full border border-[#D6CEBE] bg-[#FCFBF8] p-6 text-left transition-colors hover:border-[#9A3412]"
                      >
                        {item.imageUrl && (
                          <div className="mb-5">
                            <DocumentaryImage
                              src={item.imageUrl}
                              alt={item.title}
                              aspectClass="aspect-[4/3]"
                            />
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-xs text-[#57534E]">
                          <span className="font-medium text-[#9A3412]">Observance Dispatch</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatEditorialDate(item.publishedAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.readingTime}</span>
                        </div>
                        <h3 className="mt-2 font-serif text-xl font-semibold text-[#1C1917] group-hover:text-[#9A3412] transition-colors">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                          {item.excerpt}
                        </p>
                        <p className="mt-3 text-xs font-medium text-[#1C1917]">
                          {item.authorName}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4. NMA TV Broadcast Hub (High-contrast warm charcoal stone documentary band) */}
      {(showAllSections || activeView === 'nma_tv') && (
        <section className="bg-[#1C1917] py-14 text-[#F7F4EE] lg:py-20">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 border-b border-[#F7F4EE]/15 pb-8 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider uppercase text-[#FDBA74]">
                  Official Broadcast Media Partner
                </p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F7F4EE] sm:text-4xl">
                  NMA TV — Nigerian Medical Association Media
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D6CEBE]">
                  Watch presidential health policy addresses, televised community roundtables, and
                  preventive medicine interviews directly on the official NMA TV channel.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href={EJPHCM_MASTHEAD.nmaTvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#9A3412] px-5 py-2.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                >
                  <span>Visit NMA TV Channel</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={EJPHCM_MASTHEAD.nmaWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border border-[#F7F4EE]/25 px-4 py-2.5 text-xs font-medium text-[#F7F4EE] hover:border-[#F7F4EE] transition-colors whitespace-nowrap"
                >
                  <span>thenma.ng</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {videos.length > 0 && (
              <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-stretch">
                {/* Featured Lead Broadcast */}
                <a
                  href={videos[0].videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group lg:col-span-7 flex flex-col justify-between border border-[#F7F4EE]/15 bg-[#292524] p-6 transition-colors hover:border-[#FDBA74]/50"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1C1917]">
                      {videos[0].thumbnailUrl ? (
                        <img
                          src={videos[0].thumbnailUrl}
                          alt={videos[0].title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-6 text-center">
                          <span className="font-serif text-xl text-[#D6CEBE]">
                            NMA TV Broadcast
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-[#FCFBF8]">
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Watch on NMA TV
                        </span>
                        <span className="text-xs font-mono text-[#F7F4EE] tabular-nums">
                          {videos[0].duration}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-2 text-xs text-[#D6CEBE]">
                      <span className="text-[#FDBA74]">{videos[0].series}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{videos[0].airedAt}</span>
                    </div>
                    <h3 className="mt-2 font-serif text-2xl font-semibold text-[#F7F4EE] group-hover:text-[#FDBA74] transition-colors">
                      {videos[0].title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#D6CEBE]">
                      {videos[0].description}
                    </p>
                  </div>
                </a>

                {/* Secondary Broadcast Program List */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                  {videos.slice(1).map((vid) => (
                    <a
                      key={vid.id}
                      href={vid.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex flex-1 flex-col justify-between border border-[#F7F4EE]/15 bg-[#292524] p-6 transition-colors hover:border-[#FDBA74]/50"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#D6CEBE]">
                          <span className="text-[#FDBA74]">{vid.series}</span>
                          <span className="font-mono tabular-nums">{vid.duration}</span>
                        </div>
                        <h3 className="mt-2 font-serif text-xl font-semibold text-[#F7F4EE] group-hover:text-[#FDBA74] transition-colors">
                          {vid.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#D6CEBE]">
                          {vid.description}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[#F7F4EE]/10 pt-3 text-xs text-[#D6CEBE]">
                        <span className="tabular-nums">{vid.airedAt}</span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#FDBA74]">
                          Open Broadcast
                          <ExternalLink className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </a>
                  ))}

                  <div className="border border-[#F7F4EE]/15 bg-[#292524]/60 p-6">
                    <p className="text-xs font-medium text-[#FDBA74]">
                      Direct Channel Handle
                    </p>
                    <p className="mt-1 font-mono text-sm text-[#F7F4EE]">
                      @NigerianMedicalAssociationtv
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#D6CEBE]">
                      Subscribe on YouTube for live medical association briefings and public health
                      town halls.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Closing Journal Invitation Band (when on Home) */}
      {showAllSections && (
        <section className="border-b border-[#D6CEBE] bg-[#FCFBF8] py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <p className="text-xs font-semibold tracking-wider uppercase text-[#9A3412]">
                  Call for Manuscripts · Open Access
                </p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
                  {EJPHCM_MASTHEAD.journalName}
                </h2>
                <p className="mt-2 text-base text-[#57534E]">
                  {EJPHCM_MASTHEAD.tagline} Submit original research, field reports, commentaries,
                  and community health reviews for editorial review and publication.
                </p>
                <p className="mt-3 text-xs text-[#57534E]">
                  {EJPHCM_MASTHEAD.address} · Editor-in-Chief: {EJPHCM_MASTHEAD.editorInChief} ·{' '}
                  <span className="tabular-nums">{EJPHCM_MASTHEAD.phone}</span>
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap gap-3 lg:justify-end">
                <button
                  type="button"
                  onClick={() => onOpenJournal('archive')}
                  className="border border-[#1C1917] px-5 py-3 text-xs font-semibold text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FCFBF8] transition-colors whitespace-nowrap"
                >
                  Read Journal Archive
                </button>
                <button
                  type="button"
                  onClick={() => (user ? onOpenJournal('submit') : openBecomeAuthor())}
                  className="bg-[#9A3412] px-5 py-3 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
                >
                  {user ? 'Submit Manuscript' : 'Become An Author'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
