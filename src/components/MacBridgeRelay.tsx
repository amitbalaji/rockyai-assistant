import { useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck } from "lucide-react";

const BRIDGE_BASE = "http://127.0.0.1:47821";

interface BridgeJob {
  id: string;
  endpoint: string;
  body: Record<string, unknown>;
}

interface MacBridgeRelayProps {
  onExitBridge: () => void;
}

export function MacBridgeRelay({ onExitBridge }: MacBridgeRelayProps) {
  const [connected, setConnected] = useState(false);
  const [handledCount, setHandledCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const executeJob = async (job: BridgeJob) => {
      try {
        if (job.endpoint === "/api/answer-stream") {
          const res = await fetch("/api/answer-stream", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(job.body),
          });
          if (!res.ok || !res.body) {
            const err = await res.json().catch(() => ({}));
            await fetch(`${BRIDGE_BASE}/bridge/done?jobId=${encodeURIComponent(job.id)}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ error: err.error || "Gemini stream failed." }),
            });
            return;
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split("\n\n");
            buffer = events.pop() || "";

            for (const rawEv of events) {
              let evType = "message";
              let dataStr = "";
              for (const ln of rawEv.split("\n")) {
                if (ln.startsWith("event:")) evType = ln.slice(6).trim();
                else if (ln.startsWith("data:")) dataStr += ln.slice(5).trim();
              }
              if (!dataStr) continue;

              if (evType === "chunk") {
                await fetch(`${BRIDGE_BASE}/bridge/chunk?jobId=${encodeURIComponent(job.id)}`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: dataStr,
                });
              } else if (evType === "error") {
                await fetch(`${BRIDGE_BASE}/bridge/done?jobId=${encodeURIComponent(job.id)}`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: dataStr,
                });
                return;
              }
            }
          }

          await fetch(`${BRIDGE_BASE}/bridge/done?jobId=${encodeURIComponent(job.id)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true }),
          });
        } else {
          const res = await fetch(job.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(job.body),
          });
          const text = await res.text();
          await fetch(`${BRIDGE_BASE}/bridge/done?jobId=${encodeURIComponent(job.id)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: text || "{}",
          });
        }

        if (!cancelled) {
          setHandledCount((c) => c + 1);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Bridge request failed.";
        await fetch(`${BRIDGE_BASE}/bridge/done?jobId=${encodeURIComponent(job.id)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ error: msg }),
        }).catch(() => {});
      }
    };

    const pollLoop = async () => {
      while (!cancelled) {
        try {
          const res = await fetch(`${BRIDGE_BASE}/bridge/poll`, {
            method: "GET",
            cache: "no-store",
          });
          if (!res.ok) throw new Error("Local Mac app not reachable yet.");
          const data = (await res.json()) as { job?: BridgeJob | null };
          if (!cancelled) {
            setConnected(true);
            setLastError(null);
          }
          if (data.job) {
            void executeJob(data.job);
          }
        } catch {
          if (!cancelled) {
            setConnected(false);
            setLastError(
              "Waiting for RockyAI-Meeting companion on this Mac. If Chrome asks for Local Network access, click Allow."
            );
          }
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
    };

    void pollLoop();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-[#0B0E14] text-slate-100 p-6">
      <div className="max-w-md w-full bg-[#131720] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          {connected ? (
            <span className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Check className="w-4 h-4" />
            </span>
          ) : (
            <span className="w-7 h-7 rounded-full bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
              <Loader2 className="w-4 h-4 animate-spin" />
            </span>
          )}
          <div>
            <h1 className="font-display font-semibold text-base text-white">
              {connected ? "RockyAI-Meeting companion Linked" : "Linking to RockyAI-Meeting companion..."}
            </h1>
            <p className="text-xs text-slate-400">
              {connected
                ? "Live transcription & streaming answers are active"
                : "Connecting over localhost (127.0.0.1:47821)"}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {connected ? (
            <>
              You can minimize Chrome now and switch to Microsoft Teams. Keep this tab open in the background while using your invisible RockyAI-Meeting companion window.
            </>
          ) : (
            lastError || "Make sure ~/Applications/RockyAI-Meeting companion.app is open on your Mac."
          )}
        </p>

        {connected && handledCount > 0 && (
          <div className="flex items-center gap-2 text-xs text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{handledCount} live AI requests relayed to your stealth window</span>
          </div>
        )}

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">RockyAI-Meeting companion Bridge</span>
          <button
            type="button"
            onClick={onExitBridge}
            className="text-xs font-medium text-[#60A5FA] hover:underline cursor-pointer"
          >
            Open Web View
          </button>
        </div>
      </div>
    </div>
  );
}
