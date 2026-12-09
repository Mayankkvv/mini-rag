import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { formatNumber } from "../format.js";

const STATUS = {
  online: { dot: "bg-emerald-400", label: "API online" },
  offline: { dot: "bg-rose-400", label: "API offline, click to retry" },
  checking: { dot: "bg-amber-400 animate-pulse", label: "Connecting..." },
  waking: {
    dot: "bg-amber-400 animate-pulse",
    label: "Waking the free server, about a minute...",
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
    <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
          <Icon name="zap" className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Mini RAG
          </h1>
          <p className="text-sm text-slate-400">
            Ask your documents. Every answer cites its sources.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 focus:ring-2 focus:ring-indigo-300/30 focus:outline-none"
        >
          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
          {status.label}
        </button>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300">
          <Icon name="database" className="h-3.5 w-3.5 text-indigo-300" />
          {stats
            ? `${formatNumber(stats.points)} chunks indexed`
            : "Index size unknown"}
        </div>
      </div>
    </header>
  );
}