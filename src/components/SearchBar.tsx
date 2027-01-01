'use client';

import { Loader2, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { MAX_QUERY_LENGTH, MIN_QUERY_LENGTH, searchPlaces, type Place } from '@/lib/geocoding';
import Kiesel from './Kiesel';

interface SearchBarProps {
  onSelect: (place: Place) => void;
}

/** Searches on Enter only, because Nominatim does not allow search as you type. */
export default function SearchBar({ onSelect }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const reset = () => {
    requestRef.current?.abort();
    setResults([]);
    setMessage('');
    setLoading(false);
  };

  const search = async () => {
    const text = query.trim();
    reset();
    if (text.length < MIN_QUERY_LENGTH) {
      setMessage(`Type at least ${MIN_QUERY_LENGTH} characters.`);
      return;
    }
    const request = new AbortController();
    requestRef.current = request;
    setLoading(true);
    try {
      const places = await searchPlaces(text, request.signal);
      if (request.signal.aborted) return;
      setResults(places);
      track('search', { found: places.length > 0 });
      setMessage(places.length ? '' : `No places found for “${text}”.`);
    } catch (error) {
      if (request.signal.aborted) return;
      setMessage(error instanceof Error ? error.message : 'Search failed.');
    }
    setLoading(false);
  };

  const moveFocus = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      reset();
      inputRef.current?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = [...(formRef.current?.querySelectorAll<HTMLButtonElement>('[data-result]') ?? [])];
    if (!buttons.length) return;
    event.preventDefault();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
    if (next < 0) inputRef.current?.focus();
    else buttons[Math.min(next, buttons.length - 1)].focus();
  };

  return (
    <form
      ref={formRef}
      role="search"
      className="relative z-10 mx-auto w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        search();
      }}
      onKeyDown={moveFocus}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setResults([]);
        setMessage('');
      }}
    >
      <div className="flex rounded border border-gray-200 bg-white shadow-sm">
        <input
          ref={inputRef}
          type="search"
          value={query}
          maxLength={MAX_QUERY_LENGTH}
          onChange={(event) => {
            reset();
            setQuery(event.target.value);
          }}
          placeholder="Search for a place, then press Enter"
          aria-label="Search for a place"
          className="min-w-0 flex-1 rounded-l px-4 py-3 text-base md:text-sm"
        />
        <button type="submit" aria-label="Search" className="rounded-r px-4 text-slate-600 hover:text-black">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
        </button>
      </div>

      <div role="status" className="sr-only">
        {loading ? 'Searching' : results.length ? `${results.length} places found` : ''}
      </div>
      {(results.length > 0 || message) && (
        <div
          className="absolute top-full mt-1 w-full overflow-hidden rounded border border-gray-200 bg-white text-sm shadow-xl"
          // Safari does not focus clicked buttons, so the blur would close the list before the click.
          onMouseDown={(event) => event.preventDefault()}
        >
          {message && (
            <div className="flex items-center gap-3 px-4 py-3 text-slate-600">
              <Kiesel mood="thinking" className="w-10 shrink-0" />
              <p role="alert" className="min-w-0 break-words">{message}</p>
            </div>
          )}
          {results.length > 0 && (
            <ul aria-label="Search results">
              {results.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    data-result
                    className="w-full px-4 py-3 text-left text-slate-700 hover:bg-gray-50 focus:bg-gray-50"
                    onClick={() => {
                      onSelect(place);
                      setQuery('');
                      reset();
                    }}
                  >
                    {place.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-gray-100 px-4 py-2 text-xs text-slate-500">
            Search by Nominatim, © OpenStreetMap contributors
          </p>
        </div>
      )}
    </form>
  );
}
