import Icon from "./Icon.jsx";
import { formatMs, formatNumber, formatUsd } from "../format.js";

function Tile({ icon, label, value, hint }) {
  return (
    <div className="rounded-xl bg-white/5 px-3 py-3">
      <p className="flex items-center gap-1.5 text-xs text-slate-400">
        <Icon name={icon} className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold text-white">{value}</p>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export default function Metrics({ result }) {
  const { timings, usage, pipeline, cost, sources } = result;

  const segments = [
    { key: "embed", label: "Embed", ms: timings.embedMs, color: "bg-sky-400" },
    { key: "search", label: "Search", ms: timings.searchMs, color: "bg-indigo-400" },
    { key: "mmr", label: "MMR", ms: timings.mmrMs, color: "bg-violet-400" },
    { key: "rerank", label: "Rerank", ms: timings.rerankMs, color: "bg-fuchsia-400" },
    { key: "llm", label: "LLM", ms: timings.llmMs, color: "bg-emerald-400" },
  ];

  const barTotal = segments.reduce((sum, segment) => sum + segment.ms, 0) || 1;
  const citedCount = sources.filter((source) => source.cited).length;

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 sm:p-6">
      <h3 className="text-sm font-semibold text-slate-200">Request details</h3>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile icon="clock" label="Total time" value={formatMs(timings.totalMs)} />
        <Tile
          icon="search"
          label="Retrieval"
          value={formatMs(timings.retrievalMs)}
        />
        <Tile
          icon="cpu"
          label="Generation"
          value={usage ? formatMs(timings.llmMs) : "skipped"}
        />
        <Tile
          icon="database"
          label="Tokens"
          value={usage ? formatNumber(usage.totalTokens) : "0"}
          hint={
            usage
              ? `${formatNumber(usage.promptTokens)} in / ${formatNumber(usage.completionTokens)} out`
              : "LLM not called"
          }
        />
        <Tile
          icon="zap"
          label="Est. cost"
          value={cost ? formatUsd(cost.total) : "-"}
          hint="list prices, free tiers: $0"
        />
        <Tile
          icon="file"
          label="Sources cited"
          value={`${citedCount} of ${sources.length}`}
          hint="passages used in the answer"
        />
      </div>

      <div className="mt-5 flex h-2 w-full overflow-hidden rounded-full bg-white/5">
        {segments
          .filter((segment) => segment.ms > 0)
          .map((segment) => (
            <div
              key={segment.key}
              className={segment.color}
              style={{
                width: `${(segment.ms / barTotal) * 100}%`,
                minWidth: "3px",
              }}
              title={`${segment.label}: ${formatMs(segment.ms)}`}
            />
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${segment.color}`} />
            {segment.label} {formatMs(segment.ms)}
          </li>
        ))}
      </ul>

      {cost && (
        <p className="mt-4 text-xs text-slate-500">
          Cost estimate: embedding {formatUsd(cost.embedding)} · rerank{" "}
          {formatUsd(cost.rerank)} · LLM {formatUsd(cost.llm)}. This demo runs
          on free tiers, so the real cost is $0.
        </p>
      )}

      <p className="mt-2 text-xs text-slate-500">
        {pipeline.candidates} retrieved → {pipeline.afterMmr} after MMR →{" "}
        {pipeline.returned} reranked · {pipeline.rerankModel}
      </p>
      {!pipeline.rerankApplied && pipeline.candidates > 0 && (
        <p className="mt-1 text-xs text-amber-300">
          Reranker unavailable, so vector search order was used.
        </p>
      )}
      {pipeline.llmRetried && (
        <p className="mt-1 text-xs text-slate-500">
          The model was asked once more to fix its citations.
        </p>
      )}
    </section>
  );
}