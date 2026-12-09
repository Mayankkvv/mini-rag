import { useState } from "react";
import Icon, { Spinner } from "./Icon.jsx";
import {
  buttonPrimary,
  cardInteractive,
  chipActive,
  chipBase,
  chipIdle,
  field,
  labelCaps,
  numberBadge,
} from "../styles.js";

const MAX_CHARS = 1000;

const EXAMPLES = [
  {
    label: "Leave carry-forward",
    query:
      "How many unused leave days can I carry forward, and when do the rest expire?",
  },
  {
    label: "Hotel limit",
    query: "What is the hotel limit per night in metro cities?",
  },
  {
    label: "Rollback rule",
    query:
      "If something breaks within 2 hours of a deployment, what should the incident commander do?",
  },
  {
    label: "Page acknowledgement",
    query: "How fast must the primary on-call engineer acknowledge a page?",
  },
  {
    label: "Not in the documents",
    query: "What is the CEO's favourite colour?",
  },
];

export default function AskPanel({ onAsk, loading }) {
  const [query, setQuery] = useState("");
  const [activeExample, setActiveExample] = useState(null);

  const submit = (value) => {
    const trimmed = value.trim();
    if (!trimmed || loading) {
      return;
    }
    onAsk(trimmed);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submit(query);
  };

  const handleChange = (event) => {
    setQuery(event.target.value);
    setActiveExample(null);
  };

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      submit(query);
    }
  };

  const handleExample = (example) => {
    setQuery(example.query);
    setActiveExample(example.label);
    submit(example.query);
  };

  return (
    <article
      className={`${cardInteractive} p-gutter-lg flex flex-col gap-gutter-md`}
    >
      <header className="flex items-center gap-gutter-sm">
        <span className={numberBadge}>2</span>
        <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Ask a question
        </h2>
      </header>

      <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
        <textarea
          id="question-input"
          rows={3}
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          maxLength={MAX_CHARS}
          aria-label="Ask something about your documents"
          placeholder="Ask something about your documents..."
          className={`${field} resize-none p-gutter-md`}
        />

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <kbd className="px-gutter-xs py-0.5 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ctrl + Enter
            </kbd>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              to send
            </span>
          </div>

          <button
            type="submit"
            className={buttonPrimary}
            disabled={loading || !query.trim()}
          >
            <span className="font-label text-label-lg">
              {loading ? "Working..." : "Ask"}
            </span>
            {loading ? <Spinner /> : <Icon name="arrow_forward" />}
          </button>
        </div>
      </form>

      <footer className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
        <span className={labelCaps}>Try an example</span>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              disabled={loading}
              onClick={() => handleExample(example)}
              className={`${chipBase} ${
                activeExample === example.label ? chipActive : chipIdle
              }`}
            >
              {example.label}
            </button>
          ))}
        </div>
      </footer>
    </article>
  );
}