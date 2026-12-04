"use client";

import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

interface SearchInputProps {
  /** The search currently applied (from the URL). */
  value: string;
  /** Called 300 ms after typing stops, with "" or at least 3 characters (4.3 / 14.3). */
  onSearch: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
  controlClassName?: string;
}

/** The text lives here (not in the page), so typing re-renders only this input. */
export function SearchInput({ value, onSearch, placeholder, label, className, controlClassName }: SearchInputProps) {
  const [text, setText] = useState(value);
  const [applied, setApplied] = useState(value);
  const trimmed = text.trim();
  const tooShort = trimmed.length > 0 && trimmed.length < 3;

  // The URL changed from outside (e.g. "Clear filters"): show that value.
  if (value !== applied) {
    setApplied(value);
    if (value !== trimmed) setText(value);
  }

  useEffect(() => {
    if (tooShort || trimmed === value) return;
    const timer = setTimeout(() => onSearch(trimmed), 300);
    return () => clearTimeout(timer);
  }, [trimmed, tooShort, value, onSearch]);

  return (
    <div className={cn("relative flex flex-col", className)}>
      <label
        className={cn(
          "flex h-[38px] items-center gap-2 rounded-lg border bg-white px-3 text-zinc-500 transition-colors focus-within:ring-3 focus-within:ring-accent/15",
          "border-zinc-300 hover:border-zinc-400 focus-within:border-accent",
          controlClassName,
        )}
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">{label}</span>
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={placeholder}
          aria-describedby={tooShort ? "search-hint" : undefined}
          className="min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button
            type="button"
            onClick={() => setText("")}
            className="-mr-1 rounded p-1 hover:bg-zinc-100"
            aria-label="Clear search"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </label>
      {tooShort && (
        <p id="search-hint" className="absolute top-full left-1 mt-1 text-xs text-zinc-500">
          Type at least 3 characters
        </p>
      )}
    </div>
  );
}