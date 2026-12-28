import { ArrowLeft } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { EditorialPost } from '../types';
import { PILLAR_LABELS, SECTION_LABELS } from '../types';
import { SafeRichBlock } from './SafeRichContent';

export function DocumentaryImage({
  src,
  alt,
  caption,
  aspectClass = 'aspect-[16/9]',
}: {
  src: string | null;
  alt: string;
  caption?: string | null;
  aspectClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className="w-full">
      <div className={`relative w-full overflow-hidden bg-[#EBE6DF] ${aspectClass}`}>
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between border border-[#D6CEBE] bg-[#EBE6DF] p-6">
            <span className="text-xs font-medium tracking-widest uppercase text-[#57534E]">
              Public Health Dialogue &amp; Voices
            </span>
            <p className="font-serif text-lg text-[#1C1917] max-w-sm">{alt}</p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 font-serif text-xs italic text-[#57534E]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function formatEditorialDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function ArticleReaderView({
  post,
  relatedPosts,
  onBack,
  onSelectPost,
}: {
  post: EditorialPost;
  relatedPosts: EditorialPost[];
  onBack: () => void;
  onSelectPost: (post: EditorialPost) => void;
}) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setProgress(100);
        return;
      }
      setProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100))));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [post.id]);

  return (
    <article className="pb-20">
      {/* Subtle reading progress indicator */}
      <div className="fixed left-0 right-0 top-[57px] z-30 h-[2px] bg-transparent pointer-events-none">
        <div
          className="h-full bg-[#9A3412] transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      <div className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Public Health Voices
        </button>

        <header className="mx-auto mt-8 max-w-3xl border-b border-[#D6CEBE] pb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#57534E]">
            <span className="text-[#9A3412]">{SECTION_LABELS[post.section]}</span>
            {post.subPillar && (
              <>
                <span aria-hidden="true">·</span>
                <span>{PILLAR_LABELS[post.subPillar]}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatEditorialDate(post.publishedAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{post.readingTime}</span>
          </div>

          <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight text-[#1C1917] sm:text-4xl lg:text-5xl">
            {post.title}
          </h1>

          <p className="mt-4 text-lg leading-relaxed text-[#57534E]">{post.excerpt}</p>

          <div className="mt-6 flex flex-wrap items-baseline gap-2 text-sm">
            <span className="font-semibold text-[#1C1917]">{post.authorName}</span>
            <span aria-hidden="true" className="text-[#D6CEBE]">
              /
            </span>
            <span className="text-[#57534E]">{post.authorCredentials}</span>
          </div>
        </header>

        {post.imageUrl && (
          <div className="mx-auto mt-8 max-w-4xl">
            <DocumentaryImage
              src={post.imageUrl}
              alt={post.title}
              caption={post.imageCaption}
              aspectClass="aspect-[16/9]"
            />
          </div>
        )}

        <div className="mx-auto mt-10 max-w-2xl space-y-6 text-[17px] leading-[1.8] text-[#1C1917]">
          {post.bodyParagraphs.map((paragraph, idx) => (
            <React.Fragment key={idx}>
              <SafeRichBlock block={paragraph} dropCap={idx === 0} />
              {idx === 0 && post.pullQuote && (
                <blockquote className="my-10 border-y border-[#D6CEBE] py-6 text-center font-serif text-2xl italic leading-snug text-[#1C1917]">
                  “{post.pullQuote}”
                </blockquote>
              )}
            </React.Fragment>
          ))}
        </div>

        {relatedPosts.length > 0 && (
          <section className="mx-auto mt-16 max-w-4xl border-t border-[#D6CEBE] pt-10">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              Further Voices &amp; Dispatches
            </h2>
            <div className="mt-6 grid gap-8 md:grid-cols-2">
              {relatedPosts.slice(0, 2).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPost(item)}
                  className="group border border-[#D6CEBE] bg-[#FCFBF8] p-6 text-left transition-colors hover:border-[#9A3412]"
                >
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span className="text-[#9A3412]">
                      {item.subPillar ? PILLAR_LABELS[item.subPillar] : SECTION_LABELS[item.section]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.readingTime}</span>
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-[#1C1917] group-hover:text-[#9A3412] transition-colors">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#57534E] line-clamp-2">{item.excerpt}</p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
