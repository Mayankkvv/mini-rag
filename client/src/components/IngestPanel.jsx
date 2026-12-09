import { useRef, useState } from "react";
import Icon, { Spinner } from "./Icon.jsx";
import { indexDocument } from "../api.js";
import { formatMs, formatNumber } from "../format.js";
import {
  bodyMuted,
  buttonPrimary,
  buttonSecondary,
  cardInteractive,
  field,
  inset,
  insetBorder,
  labelCaps,
  numberBadge,
} from "../styles.js";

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
        `Text is too long. The limit is ${MAX_CHARS.toLocaleString()} characters.`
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
    <article
      className={`${cardInteractive} flex-1 p-gutter-lg flex flex-col gap-gutter-lg`}
    >
      <header className="flex flex-col gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className={numberBadge}>1</span>
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Add knowledge
          </h2>
        </div>
        <p className={bodyMuted}>
          Paste text or upload a .txt or .md file. It is split into overlapping
          chunks, embedded, and stored in a cloud vector database.
        </p>
        <p className="flex items-start gap-gutter-sm rounded-base border border-light-tertiary/30 dark:border-dark-tertiary/30 bg-light-tertiary-container/10 dark:bg-dark-tertiary/10 px-gutter-md py-gutter-sm font-body text-body-sm text-light-tertiary dark:text-dark-tertiary">
          <Icon name="info" className="text-title-md shrink-0" />
          <span>
            Demo notice: the index is shared and public, so please do not paste
            confidential or personal text.
          </span>
        </p>
      </header>

      <div className="flex-1 flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className={labelCaps}>Title (optional)</span>
          <input
            id="doc-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            placeholder="e.g. Company handbook"
            className={`${field} px-gutter-md py-gutter-sm`}
          />
        </label>

        <label className="flex-1 flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className={labelCaps}>Text</span>
            <span
              className={`font-mono text-mono-sm tabular-nums ${
                overLimit
                  ? "text-light-error dark:text-dark-error"
                  : "text-light-on-surface-variant dark:text-dark-outline"
              }`}
            >
              {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          </div>
          <textarea
            id="doc-text"
            rows={12}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Paste the text you want to ask questions about..."
            className={`${field} flex-1 min-h-[280px] resize-y p-gutter-md`}
          />
        </label>

        {fileName && (
          <p className="flex items-center gap-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <Icon name="description" className="text-label-lg" />
            {fileName}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-gutter-sm rounded-base border border-light-error/30 dark:border-dark-error/30 bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm"
          >
            <Icon
              name="error"
              className="text-title-md shrink-0 text-light-error dark:text-dark-error"
            />
            <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
              {error}
            </span>
          </div>
        )}

        {result && (
          <div
            className={`${inset} ${insetBorder} px-gutter-md py-gutter-sm flex flex-col gap-gutter-sm`}
          >
            <div className="flex items-center gap-gutter-sm">
              <Icon
                name="check_circle"
                filled
                className="text-title-md text-success"
              />
              <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                "{result.title}" split into {result.chunkCount} chunks and
                indexed.
              </span>
            </div>
            <p className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ~{formatNumber(result.totalTokenEstimate)} tokens ·{" "}
              {formatMs(result.timings.totalMs)}
            </p>
            <details>
              <summary className="cursor-pointer font-label text-label-md text-light-primary dark:text-dark-primary">
                View chunks
              </summary>
              <ul className="mt-gutter-sm flex flex-col gap-gutter-xs">
                {result.chunks.map((chunk) => (
                  <li
                    key={chunk.position}
                    className="rounded-sm bg-light-surface-container dark:bg-dark-surface-container-high px-gutter-sm py-gutter-xs"
                  >
                    <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                      Chunk {chunk.position} · ~{chunk.tokenEstimate} tokens
                    </p>
                    <p className="truncate font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {chunk.preview}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
        <input
          ref={fileInput}
          type="file"
          accept=".txt,.md,.markdown,text/plain,text/markdown"
          className="hidden"
          onChange={handleFile}
        />
        <button
          type="button"
          className={buttonSecondary}
          onClick={() => fileInput.current && fileInput.current.click()}
          disabled={loading}
        >
          <Icon name="upload" />
          <span className="font-label text-label-lg">Upload file</span>
        </button>
        <button
          type="button"
          className={buttonPrimary}
          onClick={handleIndex}
          disabled={loading || !text.trim()}
        >
          {loading ? <Spinner /> : <Icon name="auto_awesome" />}
          <span className="font-label text-label-lg">
            {loading ? "Indexing..." : "Index text"}
          </span>
        </button>
        {text && !loading && (
          <button
            type="button"
            onClick={handleClear}
            className="ml-auto font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors duration-150 ease-out hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            Clear
          </button>
        )}
      </footer>
    </article>
  );
}