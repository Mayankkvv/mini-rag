import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { formatNumber } from "../format.js";

const STATUS = {
  online: {
    label: "API online",
    pulse: true,
    dot: "bg-success",
  },
  offline: {
    label: "API offline, click to retry",
    pulse: false,
    dot: "bg-light-error dark:bg-dark-error",
  },
  checking: {
    label: "Connecting...",
    pulse: false,
    dot: "bg-light-tertiary-container dark:bg-dark-tertiary animate-pulse",
  },
  waking: {
    label: "Waking the free server, about a minute...",
    pulse: false,
    dot: "bg-light-tertiary-container dark:bg-dark-tertiary animate-pulse",
  },
};

export default function Header({ health, stats, onRetry }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (health !== "checking") {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [health]);

  const key = health === "checking" && slow ? "waking" : health;
  const status = STATUS[key] || STATUS.checking;

  return (
    <header className="sticky top-0 z-20 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95">
      <div className="max-w-7xl mx-auto px-gutter-lg lg:px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-10 h-10 rounded-md bg-light-primary-container dark:bg-dark-primary-container flex items-center justify-center shrink-0 ring-4 ring-light-primary-container/15 dark:ring-dark-primary-container/20 shadow-xs">
            <Icon
              name="bolt"
              filled
              className="text-headline-md text-light-on-primary-container dark:text-dark-on-primary-container"
            />
          </div>
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Mini RAG
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Ask your documents. Every answer cites its sources.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-xs transition-colors duration-150 ease-out hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {status.pulse && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${status.dot}`}
              />
            </span>
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              {status.label}
            </span>
          </button>

          <div className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant shadow-xs">
            <Icon
              name="database"
              className="text-label-lg text-light-primary dark:text-dark-primary"
            />
            <span className="font-mono text-mono-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {stats
                ? `${formatNumber(stats.points)} chunks indexed`
                : "Index size unknown"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}