"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef } from "react";

type Report = (source: string, unsaved: boolean) => void;

const UnsavedContext = createContext<Report>(() => {});

/** Wraps the task panel's content so its forms can report unsaved input. */
export const UnsavedProvider = UnsavedContext.Provider;

/** Owned by the task panel: which forms inside it hold input that hasn't been saved yet. */
export function useUnsavedTracker() {
  const sources = useRef(new Set<string>());
  const report = useCallback<Report>((source, unsaved) => {
    if (unsaved) sources.current.add(source);
    else sources.current.delete(source);
  }, []);
  // Read in event handlers only (closing the panel), never while rendering.
  const hasUnsaved = useCallback(() => sources.current.size > 0, []);
  const clear = useCallback(() => sources.current.clear(), []);
  return { report, hasUnsaved, clear };
}

/**
 * Call from a form inside the task panel with whether it holds unsaved input.
 * The panel then asks before closing, and the browser asks before the tab is closed or reloaded.
 */
export function useReportUnsaved(unsaved: boolean) {
  const report = useContext(UnsavedContext);
  const id = useId();
  useEffect(() => {
    if (!unsaved) return;
    report(id, true);
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      report(id, false);
      window.removeEventListener("beforeunload", warn);
    };
  }, [report, id, unsaved]);
}
