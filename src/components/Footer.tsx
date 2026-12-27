import { ExternalLink } from 'lucide-react';
import React from 'react';
import { EJPHCM_MASTHEAD } from '../types';
import type { NavDestination } from './TopBar';

export function Footer({ onNavigate }: { onNavigate: (dest: NavDestination) => void }) {
  return (
    <footer className="bg-[#F7F4EE] border-t border-[#D6CEBE] py-12">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-serif text-xl font-semibold text-[#1C1917]">
              Public Health Dialogue &amp; Voices
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              {EJPHCM_MASTHEAD.journalName}. {EJPHCM_MASTHEAD.tagline}
            </p>
            <dl className="mt-4 space-y-1 text-xs text-[#57534E]">
              <div>
                <dt className="inline font-semibold text-[#1C1917]">Address: </dt>
                <dd className="inline">{EJPHCM_MASTHEAD.address}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#1C1917]">Editor-in-Chief: </dt>
                <dd className="inline">{EJPHCM_MASTHEAD.editorInChief}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#1C1917]">Phone: </dt>
                <dd className="inline tabular-nums">{EJPHCM_MASTHEAD.phone}</dd>
              </div>
            </dl>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1C1917]">
              Sections
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[#57534E]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('dialogue')}
                  className="hover:text-[#9A3412] transition-colors"
                >
                  Public Health Dialogue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('lectures')}
                  className="hover:text-[#9A3412] transition-colors"
                >
                  Public Health Lectures
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('health_days')}
                  className="hover:text-[#9A3412] transition-colors"
                >
                  Celebration of Public Health Days
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('journal')}
                  className="hover:text-[#9A3412] transition-colors"
                >
                  EJPHCM Journal Archive
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1C1917]">
              Broadcast &amp; Affiliation
            </p>
            <ul className="mt-3 space-y-2.5 text-sm text-[#57534E]">
              <li>
                <a
                  href={EJPHCM_MASTHEAD.nmaTvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#9A3412] transition-colors"
                >
                  <span>NMA TV Official YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a
                  href={EJPHCM_MASTHEAD.nmaWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#9A3412] transition-colors"
                >
                  <span>Nigerian Medical Association</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[#D6CEBE] pt-6 text-xs text-[#57534E] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Public Health Dialogue &amp; Voices · EJPHCM, ISTH.
          </p>
          <p className="tabular-nums">Editorial Desk: {EJPHCM_MASTHEAD.phone}</p>
        </div>
      </div>
    </footer>
  );
}
