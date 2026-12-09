import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import Metrics from "./Metrics.jsx";
import SourceList from "./SourceList.jsx";
import { card } from "../styles.js";

const REASONS = {
  empty_index: "Nothing has been indexed yet.",
  low_relevance:
    "The closest passages were not relevant enough to answer confidently.",
  model_declined:
    "The language model found no answer in the retrieved passages.",
  uncited:
    "The model's answer could not be tied to a source, so it was withheld.",
};

function AnswerText({ text, sources, onCite }) {
  const parts = text.split(/(\[\d+\])/g);

  return (
    <p className="text-[15px] leading-7 whitespace-pre-wrap text-slate-200">
      {parts.map((part, index) => {
        const match = part.match(/^\[(\d+)\]$/);
        if (!match) {
          return <span key={index}>{part}</span>;
        }
        const number = Number(match[1]);
        const source = sources.find((item) => item.number === number);
        if (!source) {
          return null;
        }
        return (
          <button
            key={index}
            type="button"
            onClick={() => onCite(number)}
            title={`Source ${number}: ${source.title}`}
            className="mx-0.5 inline-flex h-5 min-w-5 -translate-y-0.5 items-center justify-center rounded-md bg-indigo-500/20 px-1 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-400/30 transition hover:bg-indigo-500/40 focus:outline-none focus:ring-2 focus:ring-indigo-300/60"
          >
            {number}
          </button>
        );
      })}
    </p>
  );
}

function Skeleton() {
  return (
    <div className={card} aria-busy="true">
      <div className="h-4 w-28 animate-pulse rounded bg-white/10" />
      <div className="mt-5 space-y-3">
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-11/12 animate-pulse rounded bg-white/10" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
      </div>
      <p className="mt-5 text-xs text-slate-500">
        Searching, reranking and writing the answer...
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className={`${card} flex flex-col items-center py-12 text-center`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-slate-400">
        <Icon name="search" className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-medium text-slate-200">
        Your answer will appear here
      </h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        Ask a question or pick an example. You will see the answer, its
        citations, and the passages it came from.
      </p>
    </div>
  );
}

export default function AnswerCard({ result, loading, error }) {
  const [active, setActive] = useState(null);

  useEffect(() => {
    setActive(null);
  }, [result]);

  const handleCite = (number) => {
    setActive({ number, tick: Date.now() });
  };

  if (loading) {
    return <Skeleton />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-5 text-sm text-rose-200"
      >
        <p className="flex items-center gap-2 font-medium">
          <Icon name="alert" />
          Something went wrong
        </p>
        <p className="mt-2 text-rose-200/90">{error}</p>
      </div>
    );
  }

  if (!result) {
    return <EmptyState />;
  }

  const answered = result.status === "answered";

  return (
    <div aria-live="polite" className="space-y-6">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {answered ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-400/20">
              <Icon name="check" className="h-3.5 w-3.5" />
              Answered
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-400/20">
              <Icon name="alert" className="h-3.5 w-3.5" />
              No answer found
            </span>
          )}
          <span className="text-xs text-slate-500">
            {result.model ? `via ${result.model}` : "language model not called"}
          </span>
        </div>

        <p className="mt-4 text-sm text-slate-500">
          Q: <span className="text-slate-300">{result.query}</span>
        </p>

        <div className="mt-3 border-t border-white/10 pt-4">
          {answered ? (
            <AnswerText
              text={result.answer}
              sources={result.sources}
              onCite={handleCite}
            />
          ) : (
            <>
              <p className="text-base text-slate-200">{result.answer}</p>
              {REASONS[result.reason] && (
                <p className="mt-2 text-sm text-slate-400">
                  {REASONS[result.reason]}
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <Metrics result={result} />
      <SourceList
        sources={result.sources}
        active={active}
        answered={answered}
      />
    </div>
  );
}