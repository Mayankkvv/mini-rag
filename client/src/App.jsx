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

  const handleClear = () => {
    setResult(null);
    setAskError("");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header health={health} stats={stats} onRetry={handleRetry} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-lg lg:px-page-margin py-gutter-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          <section className="lg:col-span-5 flex flex-col">
            <IngestPanel onIndexed={refreshStats} />
          </section>

          <section className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <AskPanel onAsk={handleAsk} loading={asking} />
            <AnswerCard
              result={result}
              loading={asking}
              error={askError}
              onClear={handleClear}
            />
          </section>
        </div>
      </main>
    </div>
  );
}