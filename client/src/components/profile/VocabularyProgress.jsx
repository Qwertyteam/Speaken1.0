import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight } from "lucide-react";
import { LEVEL_INFO, LEVEL_ORDER, getLevelWords } from "@/data/vocabulary";
import { useKnownWords } from "@/lib/vocabProgress";

const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0);

// Profile block: how many Vocabulary words the user has marked as known.
export default function VocabularyProgress() {
  const { countKnown } = useKnownWords();

  const levels = LEVEL_ORDER.map((level) => {
    const words = getLevelWords(level);
    return { level, total: words.length, known: countKnown(words) };
  }).filter((l) => l.total > 0);

  const total = levels.reduce((sum, l) => sum + l.total, 0);
  const known = levels.reduce((sum, l) => sum + l.known, 0);
  const current = levels.find((l) => l.known < l.total) || levels[levels.length - 1];

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-heading text-xl font-semibold text-foreground">Vocabulary</h2>
        <Link
          to={current ? `/vocabulary/${current.level}` : "/vocabulary"}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          {known === 0 ? "Start learning" : "Continue learning"} <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="font-heading text-2xl font-semibold text-foreground">
              {known} <span className="text-base font-normal text-stone-500">of {total} words learned</span>
            </p>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct(known, total)}%` }} />
            </div>
          </div>
          <span className="shrink-0 font-heading text-lg font-semibold text-foreground">{pct(known, total)}%</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {levels.map((l) => (
            <Link
              key={l.level}
              to={`/vocabulary/${l.level}`}
              className="rounded-2xl border border-border p-3 transition hover:border-primary/40"
            >
              <div className="mb-2 flex items-baseline justify-between">
                <span className="font-heading font-semibold text-foreground">
                  {l.level} <span className="text-xs font-normal text-stone-400">{LEVEL_INFO[l.level].name}</span>
                </span>
                <span className="text-xs text-stone-500">
                  {l.known}/{l.total}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct(l.known, l.total)}%` }} />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
