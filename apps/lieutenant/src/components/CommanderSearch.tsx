'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useCommanderAutocomplete } from '@/hooks/useCommanderAutocomplete';

interface CommanderSearchProps {
  onSelect: (name: string) => void;
  autoFocus?: boolean;
}

export function CommanderSearch({ onSelect, autoFocus }: CommanderSearchProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);

  const { data: suggestions = [], status, error, debouncedQuery } = useCommanderAutocomplete(query);
  const listRef = useRef<HTMLUListElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Open/close based on query status
  useEffect(() => {
    setIsOpen(status === 'success' && suggestions.length > 0);
    setActiveIndex(-1);
  }, [status, suggestions]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[activeIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const select = useCallback(
    (name: string) => {
      setQuery(name);
      setIsOpen(false);
      setActiveIndex(-1);
      onSelect(name);
    },
    [onSelect],
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen && e.key !== 'ArrowDown') return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % Math.max(suggestions.length, 1));
        if (!isOpen && suggestions.length > 0) setIsOpen(true);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
        break;
      case 'Enter':
        e.preventDefault();
        if (suggestions.length > 0) {
          select(suggestions[activeIndex >= 0 ? activeIndex : 0]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setActiveIndex(-1);
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  }

  function handleBlur() {
    blurTimer.current = setTimeout(() => setIsOpen(false), 150);
  }

  function handleFocus() {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  }

  const is429 = status === 'error' && (error as (Error & { status?: number }) | null)?.status === 429;

  return (
    <div className="relative w-full">
      <input
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls="commander-listbox"
        aria-activedescendant={activeIndex >= 0 ? `option-${activeIndex}` : undefined}
        aria-label="Search for a commander"
        type="text"
        value={query}
        autoFocus={autoFocus}
        placeholder="Search for a commander…"
        className="w-full bg-white/10 rounded-xl px-4 py-3 text-base placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-white/20 transition"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        onFocus={handleFocus}
      />

      {/* Status messages */}
      {status === 'pending' && debouncedQuery.length >= 2 && (
        <p className="mt-2 text-sm text-white/40">Searching…</p>
      )}
      {is429 && (
        <p className="mt-2 text-sm text-amber-400">Too many searches — please slow down.</p>
      )}
      {status === 'error' && !is429 && (
        <p className="mt-2 text-sm text-red-400/80">Search unavailable. Try again shortly.</p>
      )}
      {query.length === 1 && (
        <p className="mt-2 text-sm text-white/30">Type at least 2 characters.</p>
      )}

      {/* Suggestions dropdown */}
      {isOpen && (
        <ul
          ref={listRef}
          id="commander-listbox"
          role="listbox"
          aria-label="Commander suggestions"
          className="absolute z-50 w-full mt-1 bg-[#1a1d27] border border-white/10 rounded-xl shadow-xl overflow-hidden max-h-72 overflow-y-auto"
        >
          {suggestions.map((name, i) => (
            <li
              key={name}
              id={`option-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={() => select(name)}
              onMouseEnter={() => setActiveIndex(i)}
              className={`px-4 py-2.5 text-sm cursor-pointer transition-colors ${
                i === activeIndex ? 'bg-white/15' : 'hover:bg-white/10'
              }`}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
