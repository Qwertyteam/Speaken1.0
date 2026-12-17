import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, BookOpen, Briefcase, Check, ChevronRight, Cpu, GraduationCap, Landmark, Layers, Leaf, Lock,
  MessageSquareQuote, Plane, RotateCcw, ShoppingBag, Sparkles, Sun, Users, UtensilsCrossed, Volume2, X,
} from "lucide-react";
import TopNav from "@/components/TopNav";
import { Button } from "@/components/ui/button";
import {
  LEVEL_INFO, LEVEL_ORDER, SPEECH_LANG, getLevelWords, getTopic, getTopics,
} from "@/data/vocabulary";
import { speak, useKnownWords } from "@/lib/vocabProgress";

const ICONS = {
  Users, Sun, UtensilsCrossed, ShoppingBag, Plane, Briefcase, Leaf, Cpu, Landmark, GraduationCap, Sparkles,
  MessageSquareQuote,
};

const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0);

/* ---------- small building blocks ---------- */

function ProgressRing({ value, size = 56 }) {
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (value / 100) * c}
          className="stroke-primary transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-foreground">
        {value}%
      </span>
    </div>
  );
}

function ProgressBar({ value }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

function LevelBadge({ level, className = "" }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-accent font-heading font-bold text-accent-foreground ${className}`}
    >
      {level}
    </span>
  );
}

function Breadcrumbs({ items }) {
  return (
    <nav className="mb-6 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      {items.map((item, i) => (
        <React.Fragment key={item.label}>
          {i > 0 && <ChevronRight className="h-4 w-4 opacity-60" />}
          {item.to ? (
            <Link to={item.to} className="transition hover:text-foreground">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-foreground">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

/* ---------- view 1: all levels ---------- */

function LevelsView({ countKnown }) {
  const allWords = LEVEL_ORDER.flatMap((lvl) => getLevelWords(lvl));
  const knownTotal = countKnown(allWords);

  return (
    <>
      <div className="mb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-primary">
            <BookOpen className="h-4 w-4" /> Vocabulary
          </p>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">Build your words, level by level</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Pick your level, learn words by topic, then use them in your next speaking practice.
          </p>
        </div>
      </div>

      <div className="mb-8 flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
        <ProgressRing value={pct(knownTotal, allWords.length)} size={64} />
        <div className="flex-1">
          <p className="font-semibold text-foreground">
            You know {knownTotal} of {allWords.length} words
          </p>
          <p className="text-sm text-muted-foreground">Mark words as known while you study — your progress is saved here.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LEVEL_ORDER.map((level) => {
          const topics = getTopics(level);
          const words = topics.flatMap((t) => t.words);
          const available = topics.length > 0;
          const progress = pct(countKnown(words), words.length);
          const info = LEVEL_INFO[level];

          const body = (
            <>
              <div className="mb-4 flex items-start justify-between gap-3">
                <LevelBadge level={level} className="h-12 w-12 text-lg" />
                {available ? <ProgressRing value={progress} size={48} /> : <Lock className="h-5 w-5 text-muted-foreground" />}
              </div>
              <h2 className="font-heading text-lg font-semibold text-foreground">{info.name}</h2>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{info.canDo}</p>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-sm">
                {available ? (
                  <>
                    <span className="text-muted-foreground">
                      {topics.length} topics · {words.length} words
                    </span>
                    <ChevronRight className="h-4 w-4 text-primary transition group-hover:translate-x-0.5" />
                  </>
                ) : (
                  <span className="text-muted-foreground">Coming soon</span>
                )}
              </div>
            </>
          );

          return available ? (
            <Link
              key={level}
              to={`/vocabulary/${level}`}
              className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"
            >
              {body}
            </Link>
          ) : (
            <div key={level} className="flex flex-col rounded-2xl border border-dashed border-border bg-card/60 p-5 opacity-70">
              {body}
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---------- view 2: topics of one level ---------- */

function TopicsView({ level, countKnown }) {
  const topics = getTopics(level);
  const info = LEVEL_INFO[level];
  const words = topics.flatMap((t) => t.words);

  return (
    <>
      <Breadcrumbs items={[{ label: "Vocabulary", to: "/vocabulary" }, { label: `${level} · ${info.name}` }]} />

      <div className="mb-8 flex items-center gap-5">
        <LevelBadge level={level} className="h-16 w-16 text-2xl" />
        <div className="flex-1">
          <h1 className="font-heading text-2xl font-bold text-foreground">{info.name}</h1>
          <p className="text-muted-foreground">{info.canDo}</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="max-w-xs flex-1">
              <ProgressBar value={pct(countKnown(words), words.length)} />
            </div>
            <span className="text-sm text-muted-foreground">
              {countKnown(words)}/{words.length} known
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {topics.map((topic) => {
          const Icon = ICONS[topic.icon] || Layers;
          const known = countKnown(topic.words);
          return (
            <Link
              key={topic.id}
              to={`/vocabulary/${level}/${topic.id}`}
              className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-sm"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-foreground">{topic.title}</h2>
                <p className="mb-2 text-sm text-muted-foreground">
                  {topic.words.length} words · {known} known
                </p>
                <ProgressBar value={pct(known, topic.words.length)} />
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          );
        })}
      </div>
    </>
  );
}

/* ---------- view 3: words of one topic ---------- */

function WordCard({ item, isKnown, onToggle }) {
  return (
    <div
      className={`rounded-2xl border bg-card p-5 transition ${isKnown ? "border-primary/40" : "border-border"}`}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-lg font-semibold text-foreground">{item.word}</h3>
            <button
              onClick={() => speak(item.word, SPEECH_LANG)}
              title="Listen"
              aria-label={`Listen to ${item.word}`}
              className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-primary"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.pos}</span>
        </div>
        <button
          onClick={() => onToggle(item.id, !isKnown)}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            isKnown ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
          }`}
        >
          <Check className="h-3.5 w-3.5" /> {isKnown ? "Known" : "Mark known"}
        </button>
      </div>
      <p className="text-foreground">{item.meaning}</p>
      <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm italic text-foreground">“{item.example}”</p>
    </div>
  );
}

function Flashcards({ words, setWord, onClose }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState({ known: 0, learning: 0 });
  const done = index >= words.length;
  const item = words[index];

  const answer = (isKnown) => {
    setWord(item.id, isKnown);
    setResults((r) => ({ ...r, [isKnown ? "known" : "learning"]: r[isKnown ? "known" : "learning"] + 1 }));
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">
          {done ? "Finished" : `Card ${index + 1} of ${words.length}`}
        </span>
        <button onClick={onClose} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" /> Close
        </button>
      </div>
      <div className="mb-6">
        <ProgressBar value={pct(index, words.length)} />
      </div>

      {done ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <h2 className="font-heading text-2xl font-bold text-foreground">Nice work!</h2>
          <p className="mt-2 text-muted-foreground">
            {results.known} known · {results.learning} still learning
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setIndex(0);
                setResults({ known: 0, learning: 0 });
              }}
            >
              <RotateCcw className="h-4 w-4" /> Again
            </Button>
            <Button onClick={onClose}>Back to words</Button>
          </div>
        </div>
      ) : (
        <>
          <button
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-sm transition hover:border-primary/40"
          >
            {!flipped ? (
              <>
                <span className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.pos}</span>
                <span className="font-heading text-3xl font-bold text-foreground">{item.word}</span>
                <span className="mt-6 text-sm text-muted-foreground">Tap to see the meaning</span>
              </>
            ) : (
              <>
                <span className="text-lg font-medium text-foreground">{item.meaning}</span>
                <span className="mt-4 text-sm italic text-muted-foreground">“{item.example}”</span>
              </>
            )}
          </button>
          <div className="mt-3 flex justify-center">
            <button
              onClick={() => speak(item.word, SPEECH_LANG)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-primary"
            >
              <Volume2 className="h-4 w-4" /> Listen
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => answer(false)}>Still learning</Button>
            <Button onClick={() => answer(true)}>
              <Check className="h-4 w-4" /> I know it
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function WordsView({ level, topicId, known, setWord, countKnown }) {
  const topic = getTopic(level, topicId);
  const [filter, setFilter] = useState("all");
  const [studying, setStudying] = useState(false);

  const visible = useMemo(() => {
    if (!topic) return [];
    if (filter === "learn") return topic.words.filter((w) => !known[w.id]);
    if (filter === "known") return topic.words.filter((w) => known[w.id]);
    return topic.words;
  }, [topic, filter, known]);

  if (!topic) {
    return (
      <div className="py-24 text-center">
        <p className="mb-4 text-muted-foreground">This topic was not found.</p>
        <Link to={"/vocabulary"}>
          <Button variant="outline">Back to levels</Button>
        </Link>
      </div>
    );
  }

  const knownCount = countKnown(topic.words);
  const toLearn = topic.words.filter((w) => !known[w.id]);

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Vocabulary", to: "/vocabulary" },
          { label: `${level} · ${LEVEL_INFO[level].name}`, to: `/vocabulary/${level}` },
          { label: topic.title },
        ]}
      />

      {studying ? (
        <Flashcards
          words={toLearn.length ? toLearn : topic.words}
          setWord={setWord}
          onClose={() => setStudying(false)}
        />
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground">{topic.title}</h1>
              <p className="text-muted-foreground">
                {knownCount} of {topic.words.length} words known
              </p>
            </div>
            <Button onClick={() => setStudying(true)}>
              <Layers className="h-4 w-4" /> {toLearn.length ? `Study ${toLearn.length} new words` : "Review all words"}
            </Button>
          </div>

          <div className="mb-6 inline-flex gap-1 rounded-xl border border-border bg-card p-1">
            {[
              ["all", `All (${topic.words.length})`],
              ["learn", `To learn (${toLearn.length})`],
              ["known", `Known (${knownCount})`],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  filter === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">
              {filter === "known" ? "No known words yet — start studying!" : "You know every word in this topic 🎉"}
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visible.map((item) => (
                <WordCard key={item.id} item={item} isKnown={!!known[item.id]} onToggle={setWord} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

/* ---------- page ---------- */

export default function Vocabulary() {
  const { level: levelParam, topicId } = useParams();
  const level = LEVEL_ORDER.includes(levelParam) ? levelParam : null;
  const { known, setWord, countKnown } = useKnownWords();

  let content;
  if (level && topicId) {
    content = <WordsView level={level} topicId={topicId} known={known} setWord={setWord} countKnown={countKnown} />;
  } else if (level && getTopics(level).length) {
    content = <TopicsView level={level} countKnown={countKnown} />;
  } else {
    content = <LevelsView countKnown={countKnown} />;
  }

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-5xl px-6 py-10">
        {level && (
          <Link
            to={topicId ? `/vocabulary/${level}` : "/vocabulary"}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        )}
        {content}
      </main>
    </div>
  );
}
