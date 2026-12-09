const BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const TIMEOUT_MS = 60000;

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: options.body ? { "Content-Type": "application/json" } : {},
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new Error("The request took too long. Please try again.");
    }
    throw new Error(
      "Cannot reach the server. Check that the backend is running."
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      (data && data.error) || `Request failed with status ${response.status}`
    );
  }

  return data;
}

export function getHealth() {
  return request("/api/health");
}

export function getStats() {
  return request("/api/documents/stats");
}

export function indexDocument({ title, source, text }) {
  return request("/api/documents", {
    method: "POST",
    body: JSON.stringify({ title, source, text }),
  });
}

export function askQuestion(query) {
  return request("/api/ask", {
    method: "POST",
    body: JSON.stringify({ query }),
  });
}