import { useCallback, useEffect, useState } from "react";
import Header from "./components/Header.jsx";
import IngestPanel from "./components/IngestPanel.jsx";
import AskPanel from "./components/AskPanel.jsx";
import AnswerCard from "./components/AnswerCard.jsx";
import { askQuestion, getHealth, getStats } from "./api.js";

export default function App() {
  const [health, setHealth] = useState("checking");
  const [stats, setStats] = useState(null);
  const [result, setResult] = useState(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");

  const checkHealth = useCallback(async () => {
    setHealth("checking");
    try {
      await getHealth();
      setHealth("online");
    } catch {
      setHealth("offline");
    }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      setStats(await getStats());
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    checkHealth();
    refreshStats();
  }, [checkHealth, refreshStats]);

  const handleRetry = () => {
    checkHealth();
    refreshStats();
  };

  const handleAsk = async (query) => {
    setAsking(true);
    setAskError("");
    try {
      const data = await askQuestion(query);
      setResult(data);
    } catch (error) {
      setResult(null);
      setAskError(error.message);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-120 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="absolute -top-20 right-1/4 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Header health={health} stats={stats} onRetry={handleRetry} />

        <main className="mt-8 grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <IngestPanel onIndexed={refreshStats} />
          </div>
          <div className="space-y-6 lg:col-span-3">
            <AskPanel onAsk={handleAsk} loading={asking} />
            <AnswerCard result={result} loading={asking} error={askError} />
          </div>
        </main>

        <footer className="mt-12 border-t border-white/10 pt-6 text-center text-xs text-slate-500">
          Built with React, Express, Qdrant, Gemini embeddings, Cohere rerank
          and Groq.
        </footer>
      </div>
    </div>
  );
}