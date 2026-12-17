import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Minimize2, X } from "lucide-react";
import { AnswerContent } from "./AnswerContent";

interface FloatingAnswerWindowProps {
  open: boolean;
  onClose: () => void;
  question: string;
  answerText: string;
  isStreaming: boolean;
  isListening: boolean;
  interimText: string;
  translucency?: number;
  darkMode?: boolean;
}

interface DocumentPiPWindow extends Window {
  documentPictureInPicture?: {
    requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  };
}

export const FloatingAnswerWindow: React.FC<FloatingAnswerWindowProps> = ({
  open,
  onClose,
  question,
  answerText,
  isStreaming,
  isListening,
  interimText,
  translucency = 25,
  darkMode = false,
}) => {
  const [pipWin, setPipWin] = useState<Window | null>(null);

  const supportsPiP =
    typeof window !== "undefined" &&
    Boolean((window as DocumentPiPWindow).documentPictureInPicture?.requestWindow);

  useEffect(() => {
    if (!open && pipWin) {
      pipWin.close();
      setPipWin(null);
    }
  }, [open, pipWin]);

  useEffect(() => {
    return () => {
      pipWin?.close();
    };
  }, [pipWin]);

  const popOutWindow = async () => {
    const docPiP = (window as DocumentPiPWindow).documentPictureInPicture;
    if (!docPiP) return;
    try {
      const win = await docPiP.requestWindow({ width: 420, height: 340 });
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          const css = Array.from(sheet.cssRules)
            .map((r) => r.cssText)
            .join("\n");
          const style = win.document.createElement("style");
          style.textContent = css;
          win.document.head.appendChild(style);
        } catch {
          if (sheet.href) {
            const link = win.document.createElement("link");
            link.rel = "stylesheet";
            link.href = sheet.href;
            win.document.head.appendChild(link);
          }
        }
      });
      if (document.documentElement.classList.contains("dark")) {
        win.document.documentElement.classList.add("dark");
      }
      win.document.title = "RockyAI-Meeting companion";
      win.addEventListener("pagehide", () => setPipWin(null));
      setPipWin(win);
    } catch {
      // Fall back to in-window floating card
    }
  };

  if (!open) return null;

  const alpha = Math.max(0.25, Math.min(1, 1 - translucency / 100));
  const surfaceBg = darkMode
    ? `rgba(17, 21, 30, ${alpha.toFixed(2)})`
    : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;

  const content = (
    <div
      style={{ backgroundColor: surfaceBg }}
      className="flex flex-col h-full backdrop-blur-md text-slate-900 dark:text-slate-100"
    >
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-display font-semibold">RockyAI-Meeting companion</span>
          <span className="text-slate-400">·</span>
          <span className={isListening ? "text-[#16A34A] dark:text-emerald-400" : "text-slate-500"}>
            {isListening ? "Listening" : "Paused"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {supportsPiP && !pipWin && (
            <button
              type="button"
              onClick={popOutWindow}
              className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Always on Top</span>
            </button>
          )}
          {pipWin ? (
            <button
              type="button"
              onClick={() => {
                pipWin.close();
                setPipWin(null);
              }}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              aria-label="Dock window"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              aria-label="Close floating window"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {question && (
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug">
            {question}
          </p>
        )}

        {answerText ? (
          <AnswerContent text={answerText} compact />
        ) : isStreaming ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Answering...</p>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            Waiting for the next question...
          </p>
        )}

        {interimText && (
          <p className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 italic line-clamp-2">
            “{interimText}”
          </p>
        )}
      </div>
    </div>
  );

  if (pipWin) {
    return createPortal(content, pipWin.document.body);
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 w-[390px] max-w-[calc(100vw-2rem)] max-h-[360px] rounded-xl border border-slate-300 dark:border-slate-700 shadow-2xl overflow-hidden">
      {content}
    </div>
  );
};
