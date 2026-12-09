import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import Metrics from "./Metrics.jsx";
import SourceList from "./SourceList.jsx";
import { bodyMuted, card } from "../styles.js";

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
    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-wrap">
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
            className="mx-0.5 inline-flex h-5 min-w-5 -translate-y-0.5 items-center justify-center rounded-sm bg-light-primary-container/15 dark:bg-dark-primary-container/30 px-gutter-xs font-mono text-mono-sm text-light-primary dark:text-dark-primary ring-1 ring-light-primary/30 dark:ring-dark-primary/30 transition-colors duration-150 ease-out hover:bg-light-primary-container/30 focus-visible:outline-none focus-visible:ring-2"
          >
            {number}
          </button>
        );
      })}
    </p>
  );
}

function Skeleton() {
  const bar =
    "animate-pulse rounded-sm bg-light-surface-container-high dark:bg-dark-surface-container-high";

  return (
    <div className="flex w-full flex-col gap-gutter-md" role="status">
      <div className={`h-3 w-24 ${bar}`} />
      <div className={`h-5 w-3/4 ${bar}`} />
      <div className="flex flex-col gap-gutter-sm">
        <div className={`h-3 w-full ${bar}`} />
        <div className={`h-3 w-11/12 ${bar}`} />
        <div className={`h-3 w-2/3 ${bar}`} />
      </div>
      <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Searching, reranking and writing the answer...
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-md text-center">
      <div className="rounded-lg bg-light-primary-container/10 dark:bg-dark-primary-container/10 p-gutter-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs">
          <Icon
            name="search"
            className="text-headline-lg text-light-primary dark:text-dark-primary"
          />
        </div>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance">
          Your answer will appear here
        </h3>
        <p className={bodyMuted}>
          Ask a question or pick an example. You will see the answer, its
          citations, and the passages it came from.
        </p>
      </div>
    </div>
  );
}

function ErrorState({ message }) {
  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-lg items-start gap-gutter-md rounded-base border border-light-error/30 dark:border-dark-error/30 bg-light-error-container dark:bg-dark-error-container p-gutter-md"
    >
      <Icon
        name="error"
        className="text-headline-md shrink-0 text-light-error dark:text-dark-error"
      />
      <div className="flex flex-col gap-gutter-xs">
        <p className="font-title text-title-md text-light-on-error-container dark:text-dark-on-error-container">
          Something went wrong
        </p>
        <p className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
          {message}
        </p>
      </div>
    </div>
  );
}

export default function AnswerCard({ result, loading, error, onClear }) {
  const [active, setActive] = useState(null);

  useEffect(() => {
    setActive(null);
  }, [result]);

  const handleCite = (number) => {
    setActive({ number, tick: Date.now() });
  };

  const showResult = Boolean(!loading && !error && result);
  const answered = showResult && result.status === "answered";

  return (
    <>
      <article
        className={`${card} flex-1 min-h-[280px] p-gutter-xl flex flex-col ${
          showResult ? "" : "justify-center"
        }`}
        aria-live="polite"
        aria-busy={loading}
      >
        {loading && <Skeleton />}
        {!loading && error && <ErrorState message={error} />}
        {!loading && !error && !result && <EmptyState />}

        {showResult && (
          <div className="animate-enter flex flex-col gap-gutter-lg text-left">
            <div className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-gutter-md">
              <div className="flex min-w-0 flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                    Answer
                  </span>
                  {answered ? (
                    <span className="inline-flex items-center gap-gutter-xs rounded-full bg-success/15 px-gutter-sm py-0.5 font-label text-label-sm text-on-success dark:text-success">
                      <Icon name="check_circle" filled className="text-label-lg" />
                      Answered
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-tertiary-container/15 dark:bg-dark-tertiary/15 px-gutter-sm py-0.5 font-label text-label-sm text-light-tertiary dark:text-dark-tertiary">
                      <Icon name="warning" filled className="text-label-lg" />
                      No answer found
                    </span>
                  )}
                  <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
                    {result.model
                      ? `via ${result.model}`
                      : "language model not called"}
                  </span>
                </div>
                <h3 className="break-words font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {result.query}
                </h3>
              </div>

              <button
                type="button"
                onClick={onClear}
                aria-label="Clear answer"
                className="inline-flex shrink-0 items-center gap-gutter-xs rounded-base bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors duration-150 ease-out hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <Icon name="close" className="text-label-lg" />
                <span className="font-label text-label-md">Clear</span>
              </button>
            </div>

            {answered ? (
              <AnswerText
                text={result.answer}
                sources={result.sources}
                onCite={handleCite}
              />
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {result.answer}
                </p>
                {REASONS[result.reason] && (
                  <p className={bodyMuted}>{REASONS[result.reason]}</p>
                )}
              </div>
            )}

            <SourceList
              sources={result.sources}
              active={active}
              answered={answered}
            />
          </div>
        )}
      </article>

      {showResult && <Metrics result={result} />}
    </>
  );
}