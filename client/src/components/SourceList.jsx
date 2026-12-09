import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { bodyMuted, labelCaps } from "../styles.js";

function PassageCard({ source, isActive, isOpen, onToggle }) {
  const relevance = source.rerankScore ?? source.vectorScore ?? 0;
  const percent = Math.max(0, Math.min(100, Math.round(relevance * 100)));
  const covers = (
    source.sections && source.sections.length > 0
      ? source.sections
      : [source.section]
  ).filter((name) => name && name !== source.title);

  const border = isActive
    ? "border-light-primary dark:border-dark-primary ring-2 ring-light-primary/20 dark:ring-dark-primary/20"
    : "border-light-outline-variant dark:border-dark-outline-variant";

  return (
    <li
      id={`source-${source.number}`}
      className={`rounded-base bg-light-surface-container-low dark:bg-dark-surface-container border ${border} p-gutter-md flex flex-col gap-gutter-xs transition-colors duration-150 ease-out`}
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <span className="min-w-0 break-words font-label text-label-md text-light-primary dark:text-dark-primary">
          [{source.number}] {source.title}
        </span>
        <span className="shrink-0 font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {percent}% match
        </span>
      </div>

      <p className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
        {source.source} · part {source.position} of {source.totalChunks}
      </p>

      {covers.length > 0 && (
        <p className={bodyMuted}>Covers: {covers.join(" · ")}</p>
      )}

      <p
        className={`${bodyMuted} ${
          isOpen ? "max-h-64 overflow-auto whitespace-pre-wrap" : "line-clamp-3"
        }`}
      >
        {source.text}
      </p>

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="mt-gutter-xs inline-flex items-center gap-gutter-xs self-start font-label text-label-md text-light-primary dark:text-dark-primary transition-opacity duration-150 ease-out hover:opacity-80"
      >
        {isOpen ? "Hide full passage" : "Show full passage"}
        <Icon
          name="expand_more"
          className={`text-label-lg transition-transform duration-150 ease-out ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>
    </li>
  );
}

export default function SourceList({ sources, active, answered }) {
  const [open, setOpen] = useState({});

  useEffect(() => {
    setOpen({});
  }, [sources]);

  useEffect(() => {
    if (!active) {
      return;
    }
    setOpen((current) => ({ ...current, [active.number]: true }));
    const element = document.getElementById(`source-${active.number}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [active]);

  if (!sources || sources.length === 0) {
    return null;
  }

  const toggle = (number) => {
    setOpen((current) => ({ ...current, [number]: !current[number] }));
  };

  const primary = answered ? sources.filter((source) => source.cited) : sources;
  const secondary = answered
    ? sources.filter((source) => !source.cited)
    : [];

  const renderCard = (source) => (
    <PassageCard
      key={source.number}
      source={source}
      isActive={Boolean(active && active.number === source.number)}
      isOpen={Boolean(open[source.number])}
      onToggle={() => toggle(source.number)}
    />
  );

  return (
    <section className="flex flex-col gap-gutter-sm">
      <span className={labelCaps}>
        {answered ? "Cited passages" : "Closest passages (not used)"}
      </span>
      <ul className="grid grid-cols-1 gap-gutter-sm">
        {primary.map(renderCard)}
      </ul>

      {secondary.length > 0 && (
        <details className="mt-gutter-xs">
          <summary className="cursor-pointer font-label text-label-md text-light-primary dark:text-dark-primary">
            Other retrieved passages ({secondary.length})
          </summary>
          <ul className="mt-gutter-sm grid grid-cols-1 gap-gutter-sm">
            {secondary.map(renderCard)}
          </ul>
        </details>
      )}
    </section>
  );
}