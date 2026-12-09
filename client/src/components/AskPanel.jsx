import { useState } from "react";
import Icon, { Spinner } from "./Icon.jsx";
import { card, inputBase, primaryButton } from "../styles.js";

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

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      submit(query);
    }
  };

  const handleExample = (example) => {
    setQuery(example);
    submit(example);
  };

  return (
    <section className={card}>
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/20 text-sm font-semibold text-violet-300">
          2
        </span>
        <h2 className="text-lg font-semibold text-white">Ask a question</h2>
      </div>

      <form className="mt-4" onSubmit={handleSubmit}>
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <textarea
          id="question"
          rows={3}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_CHARS}
          placeholder="Ask something about your documents..."
          className={`${inputBase} resize-none text-base`}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">Ctrl + Enter to send</span>
          <button
            type="submit"
            className={primaryButton}
            disabled={loading || !query.trim()}
          >
            {loading ? (
              <>
                <Spinner />
                Working...
              </>
            ) : (
              <>
                Ask
                <Icon name="arrow" />
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Try an example
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              disabled={loading}
              onClick={() => handleExample(example.query)}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}