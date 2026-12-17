import { useCallback, useEffect, useState } from "react";

// Which words the user marked as "known". Saved only in this browser.
const KEY = "speaken_vocab_known";

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function save(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    /* storage blocked (private mode) — progress just isn't kept */
  }
}

export function useKnownWords() {
  const [known, setKnown] = useState(load);

  useEffect(() => {
    const onStorage = (e) => e.key === KEY && setKnown(load());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setWord = useCallback((id, value) => {
    setKnown((prev) => {
      const next = { ...prev };
      if (value) next[id] = true;
      else delete next[id];
      save(next);
      return next;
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
