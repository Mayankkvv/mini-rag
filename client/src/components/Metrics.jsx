import Icon from "./Icon.jsx";
import { formatMs, formatNumber, formatUsd } from "../format.js";
import { bodyMuted, card, labelCaps } from "../styles.js";

function Tile({ icon, label, value, hint }) {
  return (
    <div className="rounded-base bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
      <span className="flex items-center gap-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <Icon
          name={icon}
          className="text-label-lg text-light-primary dark:text-dark-primary"
        />
        {label}
      </span>
      <span className="font-mono text-title-md tabular-nums text-light-on-surface dark:text-dark-on-surface">
        {value}
      </span>
      {hint && (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {hint}
        </span>
      )}
    </div>
  );
}

export default function Metrics({ result }) {
  const { timings, usage, pipeline, cost, sources } = result;

  const segments = [
    {
      key: "embed",
      label: "Embed",
      ms: timings.embedMs,
      color: "bg-light-secondary dark:bg-dark-secondary",
    },
    {
      key: "search",
      label: "Search",
      ms: timings.searchMs,
      color: "bg-light-primary dark:bg-dark-primary",
    },
    {
      key: "mmr",
      label: "MMR",
      ms: timings.mmrMs,
      color: "bg-light-primary-container dark:bg-dark-primary-container",
    },
    {
      key: "rerank",
      label: "Rerank",
      ms: timings.rerankMs,
      color: "bg-light-tertiary-container dark:bg-dark-tertiary",
    },
    {
      key: "llm",
      label: "LLM",
      ms: timings.llmMs,
      color: "bg-success",
    },
  ];

  const barTotal = segments.reduce((sum, segment) => sum + segment.ms, 0) || 1;
  const citedCount = sources.filter((source) => source.cited).length;

  return (
    <article className={`${card} p-gutter-lg flex flex-col gap-gutter-md`}>
      <span className={labelCaps}>Request details</span>

      <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
        <Tile icon="schedule" label="Total time" value={formatMs(timings.totalMs)} />
        <Tile
          icon="search"
          label="Retrieval"
          value={formatMs(timings.retrievalMs)}
        />
        <Tile
          icon="memory"
          label="Generation"
          value={usage ? formatMs(timings.llmMs) : "skipped"}
        />
        <Tile
          icon="token"
          label="Tokens"
          value={usage ? formatNumber(usage.totalTokens) : "0"}
          hint={
            usage
              ? `${formatNumber(usage.promptTokens)} in / ${formatNumber(usage.completionTokens)} out`
              : "LLM not called"
          }
        />
        <Tile
          icon="payments"
          label="Est. cost"
          value={cost ? formatUsd(cost.total) : "-"}
          hint="list prices, free tiers: $0"
        />
        <Tile
          icon="description"
          label="Sources cited"
          value={`${citedCount} of ${sources.length}`}
          hint="passages used in the answer"
        />
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high">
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
        <ul className="flex flex-wrap gap-x-gutter-md gap-y-gutter-xs">
          {segments.map((segment) => (
            <li
              key={segment.key}
              className="flex items-center gap-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              <span className={`h-2 w-2 rounded-full ${segment.color}`} />
              {segment.label} {formatMs(segment.ms)}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-gutter-xs border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-gutter-md">
        {cost && (
          <p className={bodyMuted}>
            Cost estimate: embedding {formatUsd(cost.embedding)} · rerank{" "}
            {formatUsd(cost.rerank)} · LLM {formatUsd(cost.llm)}. This demo runs
            on free tiers, so the real cost is $0.
          </p>
        )}
        <p className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
          {pipeline.candidates} retrieved → {pipeline.afterMmr} after MMR →{" "}
          {pipeline.returned} reranked · {pipeline.rerankModel}
        </p>
        {!pipeline.rerankApplied && pipeline.candidates > 0 && (
          <p className="font-body text-body-sm text-light-tertiary dark:text-dark-tertiary">
            Reranker unavailable, so vector search order was used.
          </p>
        )}
        {pipeline.llmRetried && (
          <p className={bodyMuted}>
            The model was asked once more to fix its citations.
          </p>
        )}
      </div>
    </article>
  );
}