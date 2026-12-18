import { useCallback, useEffect, useState } from "react";

import { api } from "@/api/client";

// Which words the user marked as "known" — stored in the database (per account).
// One shared copy for all components on the page, loaded once.
let cache = null; // { id: true }
let loading = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(cache || {}));

if (typeof window !== "undefined") {
  window.addEventListener("speaken:auth-changed", () => {
    cache = null;
  });
}

function ensureLoaded() {
  if (cache || loading) return;
  loading = api.vocabulary
    .known()
    .then((ids) => {
      cache = Object.fromEntries((ids || []).map((id) => [id, true]));
      moveOldBrowserProgress();
    })
    .catch(() => {
      cache = {};
    })
    .finally(() => {
      loading = null;
      emit();
    });
}

// Words marked before progress moved to the database were kept in this browser.
// Send them to the server once, then forget the browser copy.
const OLD_KEY = "speaken_vocab_known";
function moveOldBrowserProgress() {
  let old;
  try {
    old = JSON.parse(localStorage.getItem(OLD_KEY) || "null");
  } catch {
    old = null;
  }
  if (!old || typeof old !== "object") return;
  const ids = Object.keys(old).filter((id) => old[id] && !cache[id]);
  ids.forEach((id) => {
    cache = { ...cache, [id]: true };
  });
  Promise.all(ids.map((id) => api.vocabulary.markKnown(id)))
    .then(() => {
      try {
        localStorage.removeItem(OLD_KEY);
      } catch {
        /* ignore */
      }
    })
    .catch(() => {
      /* server not ready — try again next time */
    });
}

export function useKnownWords() {
  const [known, setKnown] = useState(cache || {});

  useEffect(() => {
    listeners.add(setKnown);
    if (cache) setKnown(cache);
    else ensureLoaded();
    return () => listeners.delete(setKnown);
  }, []);

  const setWord = useCallback((id, value) => {
    const before = cache || {};
    const next = { ...before };
    if (value) next[id] = true;
    else delete next[id];
    cache = next;
    emit();
    (value ? api.vocabulary.markKnown(id) : api.vocabulary.unmarkKnown(id)).catch(() => {
      cache = before; // server refused — undo
      emit();
    });
  }, []);

  const countKnown = useCallback((words) => words.filter((w) => known[w.id]).length, [known]);

  return { known, setWord, countKnown };
}

export function speak(text, lang) {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch {
    /* speech not supported */
  }
}
