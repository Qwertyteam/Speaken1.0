import React from "react";
import { useNavigate } from "react-router-dom";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer,
} from "recharts";
import {
  Sparkles,
  Quote,
  Lightbulb,
  RotateCcw,
  History as HistoryIcon,
  Download,
  CheckCircle2,
  BookOpen,
  Wand2,
  ArrowRight,
  Gauge,
  Mic,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { scoreTextColor } from "@/lib/scoreColor";

function downloadTextSummary(evaluation, session) {
  const lines = [
    `SpeaKen — session summary`,
    `Topic: ${session?.topic || ""}`,
    `Scale: ${evaluation.scale || "100-point"}`,
    "",
    "Summary:",
    evaluation.feedback_summary || evaluation.summary || "",
    "",
  ];

  if (evaluation.improvements?.length > 0) {
    lines.push(
      "Recommendations:",
      ...evaluation.improvements.map((r) => `- ${r}`),
      ""
    );
  }

  if (evaluation.grammar?.length > 0) {
    lines.push(
      "Grammar & Phrasing Fixes:",
      ...evaluation.grammar.map(
        (g) => `- "${g.original}" -> "${g.correction}" (${g.explanation})`
      ),
      ""
    );
  }

  if (evaluation.vocabulary?.length > 0) {
    lines.push(
      "Vocabulary Upgrades:",
      ...evaluation.vocabulary.map(
        (v) =>
          `- "${v.original}" -> "${v.suggestion}" (${v.reason})${
            v.example ? ` | Example: "${v.example}"` : ""
          }`
      ),
      ""
    );
  }

  if (evaluation.improved_example) {
    lines.push("Improved Response Example:", evaluation.improved_example, "");
  }

  if (evaluation.words_per_minute) {
    lines.push("Speaking pace:", `${evaluation.words_per_minute} words per minute`, "");
  }

  if (evaluation.filler_words_notes) {
    lines.push("Filler Words & Pauses:", evaluation.filler_words_notes, "");
  }

  if (evaluation.transcription_notes) {
    lines.push("Speech-to-Text Notes:", evaluation.transcription_notes, "");
  }

  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "speaken-summary.txt";
  a.style.display = "none";
  // The link must be in the page for Firefox/Safari, and the URL must live
  // until the browser has started the download.
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

function Breakdown100({ evaluation }) {
  const rows = [
    ["Content", evaluation.content_score],
    ["Fluency", evaluation.fluency_score],
    ["Vocabulary", evaluation.vocabulary_score],
    ["Grammar", evaluation.grammar_score],
  ];
  const radarData = rows.map(([label, val]) => ({ label, value: val || 0 }));

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold text-foreground">Performance breakdown</h3>
      <div className="mx-auto h-64 w-full max-w-sm">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} outerRadius="70%">
            <PolarGrid stroke="hsl(var(--border))" />
            <PolarAngleAxis dataKey="label" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
            <Radar dataKey="value" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.25} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 space-y-2">
        {rows.map(([label, val]) => (
          <div
            key={label}
            className="flex items-center justify-between rounded-xl bg-muted px-4 py-3"
          >
            <span className="text-sm font-medium text-foreground">{label}</span>
            <span className={`text-lg font-bold ${scoreTextColor(val || 0, 25)}`}>
              {Math.round(val || 0)}
              <span className="text-sm font-normal text-stone-400">/25</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BreakdownIelts({ evaluation }) {
  const ielts = evaluation.ielts || {};
  const rows = [
    [
      "Fluency & Coherence",
      ielts.fluency_and_coherence?.band ?? evaluation.fluency_band ?? evaluation.fluency_score,
      ielts.fluency_and_coherence?.comment,
    ],
    [
      "Lexical Resource",
      ielts.lexical_resource?.band ?? evaluation.lexical_band ?? evaluation.vocabulary_score,
      ielts.lexical_resource?.comment,
    ],
    [
      "Grammatical Range & Accuracy",
      ielts.grammatical_range_and_accuracy?.band ?? evaluation.grammar_band ?? evaluation.grammar_score,
      ielts.grammatical_range_and_accuracy?.comment,
    ],
    [
      "Pronunciation",
      ielts.pronunciation?.band ?? evaluation.pronunciation_band ?? evaluation.pronunciation_score,
      ielts.pronunciation?.comment,
    ],
  ];

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold text-foreground">Band breakdown</h3>
      <div className="space-y-2.5">
        {rows.map(([label, val, comment]) => (
          <div key={label} className="rounded-xl bg-muted px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">{label}</span>
              <span className={`text-lg font-bold ${scoreTextColor(val || 0, 9)}`}>
                {(val || 0).toFixed(1)}
              </span>
            </div>
            {comment && (
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">{comment}</p>
            )}
          </div>
        ))}
      </div>

      {ielts.examiner_tips?.length > 0 && (
        <div className="mt-4 rounded-xl border border-border/70 bg-background/60 p-3.5">
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500">
            Examiner tips for the next 0.5 band
          </div>
          <ul className="space-y-1">
            {ielts.examiner_tips.map((tip, idx) => (
              <li key={idx} className="flex gap-2 text-xs text-stone-600">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const PACE_NOTES = {
  slow: "Slow. Try to make shorter pauses. A comfortable pace is 100–160 words per minute.",
  normal: "Comfortable pace (100–160 words per minute).",
  fast: "Fast. Slow down a little so that listeners can follow you. A comfortable pace is 100–160 words per minute.",
};

function SpeechMetrics({ evaluation }) {
  const { words_per_minute: wpm, pace, pronunciation_percent: pronunciation } = evaluation;
  if (!wpm && pronunciation == null) return null;
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {wpm ? (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Gauge className="h-4 w-4" /> Speaking pace
          </div>
          <div className="mt-1 text-2xl font-bold text-foreground">
            {wpm} <span className="text-sm font-normal text-stone-500">words per minute</span>
          </div>
          <p className="mt-1 text-sm text-stone-500">{PACE_NOTES[pace]}</p>
        </div>
      ) : null}
      {pronunciation != null && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Mic className="h-4 w-4" /> Pronunciation
          </div>
          <div className={`mt-1 text-2xl font-bold ${scoreTextColor(pronunciation, 100)}`}>
            {pronunciation} <span className="text-sm font-normal text-stone-500">/ 100</span>
          </div>
          <p className="mt-1 text-sm text-stone-500">Shown for information. It is not part of the total score.</p>
        </div>
      )}
    </div>
  );
}

function Corrections({ title, icon: Icon, items, to }) {
  if (!items?.length) return null;
  return (
    <div className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
        <Icon className="h-4 w-4" /> {title}
      </div>
      <ul className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="text-sm">
            <span className="text-stone-500 line-through">{it.original}</span>
            <ArrowRight className="mx-2 inline h-3.5 w-3.5 text-stone-400" />
            <span className="font-semibold text-foreground">{it[to]}</span>
            <p className="mt-0.5 text-stone-500">{it.explanation || it.reason}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function EvaluationResults({ evaluation, session, onNewSession, newSessionLabel = "New practice session" }) {
  const navigate = useNavigate();
  if (!evaluation) return null;

  const isIelts = evaluation.scale === "ielts";
  const overall = isIelts
    ? evaluation.ielts?.overall_band ?? evaluation.overall_band ?? 0
    : evaluation.overall_score ?? 0;
  const max = isIelts ? 9 : 100;

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
          <Sparkles className="h-3.5 w-3.5" /> {isIelts ? "IELTS speaking evaluation" : "Your evaluation"}
        </span>
        <div className={`mt-3 font-heading text-6xl font-bold ${scoreTextColor(overall, max)}`}>
          {isIelts ? overall.toFixed(1) : Math.round(overall)}
        </div>
        <p className="mt-1 text-sm text-stone-500">
          {isIelts ? "Overall band" : "Overall score"} · out of {max.toFixed(isIelts ? 1 : 0)}
        </p>
      </div>

      <div className="mt-6">
        {isIelts ? <BreakdownIelts evaluation={evaluation} /> : <Breakdown100 evaluation={evaluation} />}
      </div>

      <SpeechMetrics evaluation={evaluation} />

      {evaluation.feedback_summary && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Quote className="h-4 w-4" /> Summary
          </div>
          <p className="text-sm leading-relaxed text-stone-600">{evaluation.feedback_summary}</p>
        </div>
      )}

      {evaluation.improvements?.length > 0 && (
        <div className="mt-4 rounded-2xl bg-accent/60 p-5">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-accent-foreground">
            <Lightbulb className="h-4 w-4" /> Recommendations
          </div>
          <ul className="space-y-1.5">
            {evaluation.improvements.map((it, i) => (
              <li key={i} className="flex gap-2 text-sm text-stone-600">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{it}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Corrections title="Grammar corrections" icon={BookOpen} items={evaluation.grammar} to="correction" />
      <Corrections title="Better words" icon={Wand2} items={evaluation.vocabulary} to="suggestion" />

      <div className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-1 text-sm font-semibold text-foreground">Filler words & pauses</div>
        <p className="text-sm text-stone-500">{evaluation.filler_words_notes || "No notes."}</p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button size="lg" onClick={onNewSession}>
          <RotateCcw className="h-4 w-4" /> {newSessionLabel}
        </Button>
        <Button size="lg" variant="outline" onClick={() => navigate("/history")}>
          <HistoryIcon className="h-4 w-4" /> View progress
        </Button>
      </div>
      <Button
        variant="outline"
        className="mt-3 w-full"
        onClick={() => downloadTextSummary(evaluation, session)}
      >
        <Download className="h-4 w-4" /> Download summary report
      </Button>
    </div>
  );
}
