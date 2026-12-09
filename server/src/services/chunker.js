import { config } from "../config.js";

const HEADING_PATTERN = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;

export function estimateTokens(text) {
  return Math.ceil(text.length / config.chunking.charsPerToken);
}

export function normalizeText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitLongPiece(piece, maxChars) {
  const words = piece.split(/\s+/);
  const parts = [];
  let current = "";

  for (let word of words) {
    while (word.length > maxChars) {
      if (current) {
        parts.push(current);
        current = "";
      }
      parts.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (current && current.length + word.length + 1 > maxChars) {
      parts.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }

  if (current) {
    parts.push(current);
  }
  return parts;
}

function toUnits(text, maxChars) {
  const units = [];
  let section = "";
  const paragraphs = text.split(/\n{2,}/);

  for (const paragraph of paragraphs) {
    let buffer = [];

    const flush = () => {
      const body = buffer.join("\n").trim();
      buffer = [];
      if (!body) {
        return;
      }
      if (body.length <= maxChars) {
        units.push({ text: body, section });
        return;
      }
      const sentences = body.split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        if (sentence.length <= maxChars) {
          units.push({ text: sentence, section });
        } else {
          for (const part of splitLongPiece(sentence, maxChars)) {
            units.push({ text: part, section });
          }
        }
      }
    };

    for (const line of paragraph.split("\n")) {
      const match = line.match(HEADING_PATTERN);
      if (match) {
        flush();
        section = match[1].trim();
        units.push({ text: line.trim(), section });
      } else {
        buffer.push(line);
      }
    }
    flush();
  }

  return units;
}

function tailOf(text, maxChars) {
  if (maxChars <= 0) {
    return "";
  }
  if (text.length <= maxChars) {
    return text;
  }
  const slice = text.slice(text.length - maxChars);
  const firstSpace = slice.search(/\s/);
  const trimmed = firstSpace === -1 ? slice : slice.slice(firstSpace + 1);
  return trimmed.trim();
}

export function chunkText(rawText, options = {}) {
  const sizeTokens = options.sizeTokens ?? config.chunking.sizeTokens;
  const overlapTokens = options.overlapTokens ?? config.chunking.overlapTokens;
  const maxChars = sizeTokens * config.chunking.charsPerToken;
  const overlapChars = overlapTokens * config.chunking.charsPerToken;

  const text = normalizeText(rawText);
  if (!text) {
    return [];
  }

  const units = toUnits(text, maxChars - overlapChars);
  if (units.length === 0) {
    return [];
  }

  const chunks = [];
  let body = "";
  let prefix = "";
  let bodySections = [];

  const commit = () => {
    const content = prefix ? `${prefix}\n\n${body}` : body;
    chunks.push({
      text: content,
      section: bodySections[0] || "",
      sections: bodySections,
      tokenEstimate: estimateTokens(content),
    });
    prefix = tailOf(content, overlapChars);
    body = "";
    bodySections = [];
  };

  for (const unit of units) {
    const prefixLength = prefix ? prefix.length + 2 : 0;
    const projected =
      prefixLength + body.length + (body ? 2 : 0) + unit.text.length;

    if (body && projected > maxChars) {
      commit();
    }

    body = body ? `${body}\n\n${unit.text}` : unit.text;

    if (unit.section && !bodySections.includes(unit.section)) {
      bodySections.push(unit.section);
    }
  }

  if (body) {
    commit();
  }

  return chunks.map((chunk, index) => ({
    ...chunk,
    position: index + 1,
    totalChunks: chunks.length,
  }));
}