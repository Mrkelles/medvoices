import { Menu, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAppAuth } from './AuthBridge';

export type NavDestination =
  | 'home'
  | 'dialogue'
  | 'lectures'
  | 'health_days'
  | 'nma_tv'
  | 'journal';

interface TopBarProps {
  activeNav: NavDestination;
  onNavigate: (dest: NavDestination) => void;
  onOpenPortal: () => void;
}

const NAV_ITEMS: Array<{ id: NavDestination; label: string }> = [
  { id: 'dialogue', label: 'Dialogue' },
  { id: 'lectures', label: 'Lectures' },
  { id: 'health_days', label: 'Health Days' },
  { id: 'nma_tv', label: 'NMA TV' },
  { id: 'journal', label: 'Journal' },
];

export function TopBar({ activeNav, onNavigate, onOpenPortal }: TopBarProps) {
  const { user, openBecomeAuthor } = useAppAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (dest: NavDestination) => {
    onNavigate(dest);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#D6CEBE] bg-[#F7F4EE]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark (single line, no descriptor tags) */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#1C1917] hover:text-[#9A3412] transition-colors whitespace-nowrap shrink-0 text-left"
        >
          Public Health Voices
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#1C1917] after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:bg-[#9A3412]'
                    : 'hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA ("Become An Author" when unauthenticated, or Author/Editorial Portal) */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onOpenPortal}
              className="bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FCFBF8] hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0"
            >
              {user.isAdmin ? 'Editorial Desk' : 'Author Portal'}
            </button>
          ) : (
            <button
              type="button"
              onClick={openBecomeAuthor}
              className="bg-[#9A3412] px-4 py-2 text-xs font-medium text-[#FCFBF8] hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0"
            >
              Become An Author
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden p-2 text-[#1C1917]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#D6CEBE] bg-[#FCFBF8] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3 text-sm font-medium text-[#1C1917]">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`text-left py-1.5 ${
                  activeNav === item.id ? 'text-[#9A3412] font-semibold' : 'text-[#57534E]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
