import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";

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

  const toggle = (number) => {
    setOpen((current) => ({ ...current, [number]: !current[number] }));
  };

  if (!sources || sources.length === 0) {
    return null;
  }

  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold text-slate-200">
        {answered ? "Sources" : "Closest passages (not used)"}
      </h3>
      <ul className="space-y-3">
        {sources.map((source) => {
          const isOpen = Boolean(open[source.number]);
          const isActive = active && active.number === source.number;
          const relevance = source.rerankScore ?? source.vectorScore ?? 0;
          const percent = Math.max(
            0,
            Math.min(100, Math.round(relevance * 100)),
          );
          const covers = (
            source.sections && source.sections.length > 0
              ? source.sections
              : [source.section]
          ).filter((name) => name && name !== source.title);

          return (
            <li
              key={source.number}
              id={`source-${source.number}`}
              className={`rounded-xl border p-4 transition ${
                isActive
                  ? "border-indigo-400/60 bg-indigo-500/10"
                  : "border-white/10 bg-white/0.03"
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                    source.cited
                      ? "bg-indigo-500/20 text-indigo-300"
                      : "bg-white/10 text-slate-400"
                  }`}
                >
                  {source.number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="truncate text-sm font-medium text-slate-100">
                      {source.title}
                    </h4>
                    {source.cited && (
                      <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
                        Cited
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {source.source} · part {source.position} of{" "}
                    {source.totalChunks}
                  </p>
                  {covers.length > 0 && (
                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      Covers: {covers.join(" · ")}
                    </p>
                  )}
                </div>
                <div className="w-20 shrink-0 text-right">
                  <p className="text-xs font-medium text-slate-300">
                    {relevance.toFixed(2)}
                  </p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-indigo-400"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500">
                    relevance
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggle(source.number)}
                aria-expanded={isOpen}
                className="mt-3 inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-slate-200"
              >
                {isOpen ? "Hide passage" : "Show passage"}
                <Icon
                  name="chevron"
                  className={`h-3.5 w-3.5 transition ${isOpen ? "rotate-180" : ""}`}
                />
              </button>

              {isOpen && (
                <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-slate-950/70 p-3 font-sans text-xs leading-5 whitespace-pre-wrap text-slate-300">
                  {source.text}
                </pre>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
