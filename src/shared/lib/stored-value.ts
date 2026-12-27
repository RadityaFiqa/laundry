"use client";
import { useSyncExternalStore } from "react";

/** A small value kept on this phone. Unreadable or outdated content counts as empty. */
export function createStoredValue<T>(key: string, parse: (value: unknown) => T | null) {
  const listeners = new Set<() => void>();
  let raw: string | null | undefined;
  let value: T | null = null;

  const read = () => {
    let next: string | null = null;
    try {
      next = window.localStorage.getItem(key);
    } catch {
      // Storage can be switched off. The value then lasts until the page closes.
      next = raw ?? null;
    }
    if (next !== raw) {
      raw = next;
      try {
        value = next === null ? null : parse(JSON.parse(next));
      } catch {
        value = null;
      }
    }
    return value;
  };
  const write = (next: T | null) => {
    const text = next === null ? null : JSON.stringify(next);
    try {
      if (text === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, text);
    } catch {
      raw = text;
      value = next;
    }
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };
  return { read, write, subscribe };
}

/** Undefined until the browser has taken over from the server-rendered page. */
export const useStoredValue = <T>(store: {
  read: () => T | null;
  subscribe: (listener: () => void) => () => void;
}): T | null | undefined => useSyncExternalStore(store.subscribe, store.read, () => undefined);
