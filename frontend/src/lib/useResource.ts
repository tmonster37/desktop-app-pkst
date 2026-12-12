"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { OPERATIONS_CHANGED } from "./useOperationsRealtime";
export function useResource<T>(
  path: string | null,
  poll = false,
  continuePolling?: (value: T) => boolean,
  realtimeTopics: readonly string[] = [],
  pollDelayMs = 3000,
) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState<ApiError | null>(null),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const predicate = useRef(continuePolling);
  predicate.current = continuePolling;
  const topics = useRef(realtimeTopics);
  topics.current = realtimeTopics;
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    let stopped = false,
      busy = false,
      queued = false,
      latest: T | null = null,
      timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;
    const run = async () => {
      if (stopped || busy || document.hidden) return;
      busy = true;
      controller = new AbortController();
      try {
        const value = await api<T>(path, { signal: controller.signal });
        if (!stopped) {
          latest = value;
          setData(value);
          setError(null);
        }
      } catch (e) {
        if (!stopped && e instanceof Error && e.name !== "AbortError")
          setError(e as ApiError);
      } finally {
        busy = false;
        if (!stopped) {
          setLoading(false);
          if (queued) {
            queued = false;
            if (!document.hidden) {
              void run();
              return;
            }
          }
          if (
            poll &&
            (!latest || !predicate.current || predicate.current(latest))
          )
            timer = setTimeout(run, pollDelayMs);
        }
      }
    };
    const visible = () => {
      if (timer) clearTimeout(timer);
      if (!document.hidden) void run();
    };
    const changed = (event: Event) => {
      const prefixes = topics.current;
      const changes = (event as CustomEvent<string[] | null>).detail;
      if (!prefixes.length || document.hidden || (changes && !changes.some((change) =>
        prefixes.some((prefix) => change.startsWith(prefix))))) return;
      if (timer) clearTimeout(timer);
      if (busy) queued = true;
      else void run();
    };
    window.addEventListener(OPERATIONS_CHANGED, changed);
    setLoading(true);
    void run();
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true;
      controller?.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener(OPERATIONS_CHANGED, changed);
    };
  }, [path, poll, pollDelayMs, version]);
  return { data, error, loading, refresh };
}
