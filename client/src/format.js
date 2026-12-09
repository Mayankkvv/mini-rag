export function formatMs(value) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "-";
  }
  if (value < 1000) {
    return `${Math.round(value)} ms`;
  }
  return `${(value / 1000).toFixed(2)} s`;
}

export function formatNumber(value) {
  return typeof value === "number" ? value.toLocaleString() : "-";
}

export function formatUsd(value) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "-";
  }
  if (value === 0) {
    return "$0";
  }
  if (value < 0.01) {
    return `$${value.toFixed(5)}`;
  }
  return `$${value.toFixed(3)}`;
}