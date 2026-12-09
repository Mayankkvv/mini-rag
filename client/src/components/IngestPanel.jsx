import { useRef, useState } from "react";
import Icon, { Spinner } from "./Icon.jsx";
import { indexDocument } from "../api.js";
import { formatMs, formatNumber } from "../format.js";
import { card, inputBase, primaryButton, secondaryButton } from "../styles.js";

const MAX_CHARS = 200000;
const MAX_FILE_BYTES = 1024 * 1024;
const ALLOWED_EXTENSIONS = [".txt", ".md", ".markdown"];

function fileExtension(name) {
  const index = name.lastIndexOf(".");
  return index === -1 ? "" : name.slice(index).toLowerCase();
}

function stripExtension(name) {
  const index = name.lastIndexOf(".");
  return index === -1 ? name : name.slice(0, index);
}

export default function IngestPanel({ onIndexed }) {
  const fileInput = useRef(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const overLimit = text.length > MAX_CHARS;

  const handleFile = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setError("");

    if (!ALLOWED_EXTENSIONS.includes(fileExtension(file.name))) {
      setError("Please choose a .txt or .md file.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("That file is larger than 1 MB.");
      return;
    }

    try {
      const content = await file.text();
      setText(content);
      setFileName(file.name);
      setTitle((current) => current || stripExtension(file.name));
      setResult(null);
    } catch {
      setError("Could not read that file.");
    }
  };

  const handleIndex = async () => {
    const trimmed = text.trim();

    if (!trimmed) {
      setError("Paste some text or upload a file first.");
      return;
    }
    if (trimmed.length > MAX_CHARS) {
      setError(
        `Text is too long. The limit is ${MAX_CHARS.toLocaleString()} characters.`,
      );
      return;
    }

    setError("");
    setLoading(true);

    try {
      const data = await indexDocument({
        title: title.trim(),
        source: fileName || "pasted-text",
        text: trimmed,
      });
      setResult(data);
      if (onIndexed) {
        onIndexed();
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setTitle("");
    setText("");
    setFileName("");
    setError("");
    setResult(null);
  };

  return (
    <section className={card}>
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 text-sm font-semibold text-indigo-300">
          1
        </span>
        <h2 className="text-lg font-semibold text-white">Add knowledge</h2>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Paste text or upload a .txt or .md file. It is split into overlapping
        chunks, embedded, and stored in a cloud vector database.
      </p>
      <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs leading-5 text-amber-200/90">
        Demo notice: the index is shared and public, so please do not paste
        confidential or personal text.
      </p>

      <label
        htmlFor="doc-title"
        className="mt-5 block text-xs font-medium uppercase tracking-wide text-slate-400"
      >
        Title (optional)
      </label>
      <input
        id="doc-title"
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={120}
        placeholder="e.g. Company handbook"
        className={`${inputBase} mt-1.5`}
      />

      <div className="mt-4 flex items-center justify-between">
        <label
          htmlFor="doc-text"
          className="text-xs font-medium uppercase tracking-wide text-slate-400"
        >
          Text
        </label>
        <span
          className={`text-xs ${overLimit ? "text-rose-400" : "text-slate-500"}`}
        >
          {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
        </span>
      </div>
      <textarea
        id="doc-text"
        rows={10}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste the text you want to ask questions about..."
        className={`${inputBase} mt-1.5 resize-y font-mono leading-6`}
      />

      {fileName && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <Icon name="file" className="h-3.5 w-3.5" />
          {fileName}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          ref={fileInput}
          type="file"
          accept=".txt,.md,.markdown,text/plain,text/markdown"
          className="hidden"
          onChange={handleFile}
        />
        <button
          type="button"
          className={secondaryButton}
          onClick={() => fileInput.current && fileInput.current.click()}
          disabled={loading}
        >
          <Icon name="upload" />
          Upload file
        </button>
        <button
          type="button"
          className={primaryButton}
          onClick={handleIndex}
          disabled={loading || !text.trim()}
        >
          {loading ? (
            <>
              <Spinner />
              Indexing...
            </>
          ) : (
            "Index text"
          )}
        </button>
        {text && !loading && (
          <button
            type="button"
            onClick={handleClear}
            className="ml-auto text-sm text-slate-400 transition hover:text-slate-200"
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-300">
            <Icon name="check" />
            Indexed: {result.title}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {[
              ["Chunks", formatNumber(result.chunkCount)],
              ["Tokens (est.)", formatNumber(result.totalTokenEstimate)],
              ["Time", formatMs(result.timings.totalMs)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg bg-white/5 px-3 py-2 text-center"
              >
                <p className="text-base font-semibold text-white">{value}</p>
                <p className="text-xs text-slate-400">{label}</p>
              </div>
            ))}
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-200">
              View chunks
            </summary>
            <ul className="mt-2 space-y-2">
              {result.chunks.map((chunk) => (
                <li
                  key={chunk.position}
                  className="rounded-lg bg-white/5 px-3 py-2 text-xs text-slate-300"
                >
                  <span className="font-medium text-slate-200">
                    Chunk {chunk.position}
                  </span>{" "}
                  · ~{chunk.tokenEstimate} tokens
                  <p className="mt-1 truncate text-slate-500">
                    {chunk.preview}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}
