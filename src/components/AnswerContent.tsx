import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface AnswerContentProps {
  text: string;
  compact?: boolean;
}

interface ParsedBlock {
  type: "paragraph" | "bullets" | "code";
  content: string;
  items?: string[];
  lang?: string;
}

function parseAnswerText(raw: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const codeRegex = /```(\w*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushTextSegment = (segment: string) => {
    const lines = segment.split("\n");
    let currentParagraph: string[] = [];
    let currentBullets: string[] = [];

    const flushParagraph = () => {
      if (currentParagraph.length > 0) {
        blocks.push({ type: "paragraph", content: currentParagraph.join(" ").trim() });
        currentParagraph = [];
      }
    };
    const flushBullets = () => {
      if (currentBullets.length > 0) {
        blocks.push({ type: "bullets", content: "", items: [...currentBullets] });
        currentBullets = [];
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushParagraph();
        flushBullets();
        continue;
      }
      if (/^[-*•]\s+/.test(trimmed)) {
        flushParagraph();
        currentBullets.push(trimmed.replace(/^[-*•]\s+/, ""));
      } else {
        flushBullets();
        currentParagraph.push(trimmed);
      }
    }
    flushParagraph();
    flushBullets();
  };

  while ((match = codeRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      pushTextSegment(raw.slice(lastIndex, match.index));
    }
    blocks.push({
      type: "code",
      lang: match[1] || "code",
      content: match[2].replace(/\n$/, ""),
    });
    lastIndex = codeRegex.lastIndex;
  }

  if (lastIndex < raw.length) {
    // Handle an open/streaming code fence gracefully before closing ``` arrives
    const rest = raw.slice(lastIndex);
    const openFenceIdx = rest.indexOf("```");
    if (openFenceIdx >= 0) {
      pushTextSegment(rest.slice(0, openFenceIdx));
      const codeBody = rest.slice(openFenceIdx + 3);
      const newlineIdx = codeBody.indexOf("\n");
      const lang = newlineIdx >= 0 ? codeBody.slice(0, newlineIdx).trim() : "code";
      const code = newlineIdx >= 0 ? codeBody.slice(newlineIdx + 1) : codeBody;
      blocks.push({ type: "code", lang: lang || "code", content: code });
    } else {
      pushTextSegment(rest);
    }
  }

  return blocks;
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export const AnswerContent: React.FC<AnswerContentProps> = ({ text, compact = false }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const blocks = parseAnswerText(text);

  const copyCode = async (code: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className={`min-w-0 break-words ${compact ? "space-y-3" : "space-y-4"}`}>
      {blocks.map((block, idx) => {
        if (block.type === "paragraph") {
          const isLead = idx === 0;
          return (
            <p
              key={idx}
              className={
                compact
                  ? isLead
                    ? "text-[14.5px] font-medium text-slate-900 dark:text-white leading-relaxed break-words"
                    : "text-xs text-slate-700 dark:text-slate-300 leading-relaxed break-words"
                  : isLead
                    ? "text-[16px] sm:text-[18px] font-medium text-slate-950 dark:text-white leading-relaxed break-words"
                    : "text-[14.5px] sm:text-[15.5px] text-slate-800 dark:text-slate-200 leading-relaxed break-words"
              }
            >
              {renderInlineBold(block.content)}
            </p>
          );
        }

        if (block.type === "bullets" && block.items) {
          return (
            <ul key={idx} className={compact ? "space-y-1.5" : "space-y-2.5"}>
              {block.items.map((item, i) => (
                <li
                  key={i}
                  className={`flex items-start gap-2.5 leading-relaxed min-w-0 ${
                    compact
                      ? "text-xs text-slate-700 dark:text-slate-300"
                      : "text-[14px] sm:text-[15px] text-slate-800 dark:text-slate-200"
                  }`}
                >
                  <span className="text-[#2563EB] dark:text-[#60A5FA] font-semibold mt-[1px] select-none shrink-0">
                    •
                  </span>
                  <span className="min-w-0 break-words">{renderInlineBold(item)}</span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <div
            key={idx}
            className="max-w-full min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-[#0B0E14]"
          >
            <div className="px-3 py-1.5 bg-slate-100 dark:bg-[#141925] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs gap-2">
              <span className="font-mono text-slate-600 dark:text-slate-400 truncate">
                {block.lang || "code"}
              </span>
              <button
                type="button"
                onClick={() => copyCode(block.content, idx)}
                className="flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white shrink-0 cursor-pointer"
              >
                {copiedIdx === idx ? (
                  <>
                    <Check className="w-3 h-3 text-[#16A34A]" />
                    <span className="text-[#16A34A]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre
              className={`p-3.5 max-w-full overflow-x-auto font-mono leading-relaxed text-slate-800 dark:text-slate-200 ${
                compact ? "text-[11px] max-h-40" : "text-xs max-h-80"
              }`}
            >
              <code>{block.content}</code>
            </pre>
          </div>
        );
      })}
    </div>
  );
};
