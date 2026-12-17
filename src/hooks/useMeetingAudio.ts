import { useCallback, useEffect, useRef, useState } from "react";

export type AudioInputMode = "mic" | "tab";
export type SpeechLangCode = "en-IN" | "hi-IN" | "en-US";

export function isLikelyQuestion(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 8) return false;
  if (clean.includes("?") || clean.includes("؟")) return true;
  const lower = clean.toLowerCase();
  return [
    // English question starters & interview prompts
    /^(what|how|why|when|where|who|which|can you|could you|would you|do you|did you|have you|are you|will you|is there|are there|tell me|tell us|walk me through|explain|describe|give me|define|compare|suppose|imagine|let's say|lets say|elaborate|clarify)\b/,
    // Follow-up & mid-sentence question patterns
    /\b(what is|what are|what about|what happens|what if|how do|how did|how would|how does|how about|how can|why did|why do|why would|why not|can you|could you|would you|can we|should we|do you know|have you used|have you worked|tell me about|tell me more|walk me through|difference between|advantages of|disadvantages of|in that case|follow up|followup|next question|another question|one more|for example|explain how|explain why|design a|write a|implement a|optimize)\b/,
    // Hindi / Hinglish (Latin & Devanagari) question words & follow-ups
    /\b(kya|kaise|kyun|kyu|kab|kahan|kaun|konsa|kaunsa|kitna|kitne|batao|bataiye|bata sakte|samjhao|samjhaiye|hota hai|hoti hai|hote hain|kar sakte|karenge|agar|maan lo|aur agar)\b/,
    /(क्या|कैसे|क्यों|कब|कहाँ|कौन|कितना|बताओ|बताइए|समझाओ|समझाइए|होता है|अगर)/,
  ].some((rx) => rx.test(lower));
}

function encodeWav16kBase64(blocks: Float32Array[], srcRate: number): string {
  let totalIn = 0;
  for (let i = 0; i < blocks.length; i++) totalIn += blocks[i].length;
  if (!totalIn) return "";

  const merged = new Float32Array(totalIn);
  let off = 0;
  for (let i = 0; i < blocks.length; i++) {
    merged.set(blocks[i], off);
    off += blocks[i].length;
  }

  const targetRate = 16000;
  let mono: Float32Array;
  if (srcRate > targetRate + 100) {
    const ratio = srcRate / targetRate;
    const outLen = Math.max(1, Math.floor(totalIn / ratio));
    mono = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(totalIn, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = start; j < end; j++) sum += merged[j];
      mono[i] = sum / (end - start);
    }
  } else {
    mono = merged;
  }

  // Gentle auto-leveling so quiet laptop speaker voices or distant panelists transcribe crystal-clear
  let peak = 0;
  for (let i = 0; i < mono.length; i++) {
    const a = Math.abs(mono[i]);
    if (a > peak) peak = a;
  }
  const gain = peak > 0.0008 && peak < 0.3 ? Math.min(10, 0.6 / peak) : 1;

  const sampleRate = srcRate > targetRate + 100 ? targetRate : Math.round(srcRate);
  const dataBytes = mono.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let p = 44;
  for (let i = 0; i < mono.length; i++) {
    let s = mono[i] * gain;
    if (s > 1) s = 1;
    else if (s < -1) s = -1;
    view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    p += 2;
  }

  const bytes = new Uint8Array(buf);
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

function parseMultiSpeakerLines(
  raw: string,
  defaultSpeaker: string
): Array<{ speaker: string; text: string }> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const turns: Array<{ speaker: string; text: string }> = [];
  for (const line of lines) {
    const m = line.match(/^\[?(?:Speaker|Person|Interviewer)\s*(\d+)\]?\s*[:\-]\s*(.+)$/i);
    if (m) {
      const text = m[2].trim();
      if (text) turns.push({ speaker: `Interviewer ${m[1]}`, text });
    } else if (turns.length > 0) {
      turns[turns.length - 1].text += ` ${line}`;
    } else {
      turns.push({ speaker: defaultSpeaker, text: line });
    }
  }
  return turns;
}

interface UseLiveAudioOptions {
  onUtterance: (text: string, speaker: string, skipAutoAnswer?: boolean) => void;
}

export function useLiveAudio({ onUtterance }: UseLiveAudioOptions) {
  const [isListening, setIsListening] = useState(false);
  const [mode, setMode] = useState<AudioInputMode>("mic");
  const [language, setLanguage] = useState<SpeechLangCode>("en-IN");
  const [interimText, setInterimText] = useState("");
  const [level, setLevel] = useState(0);
  const [isTranscribingTab, setIsTranscribingTab] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Unified Gemini PCM audio pipeline works in every modern browser (no flaky Web Speech API dependency)
  const speechSupported =
    typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

  const isListeningRef = useRef(false);
  const languageRef = useRef<SpeechLangCode>(language);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioNodesRef = useRef<AudioNode[]>([]);
  const vadTimerRef = useRef<number | null>(null);
  const onUtteranceRef = useRef(onUtterance);

  useEffect(() => {
    onUtteranceRef.current = onUtterance;
  }, [onUtterance]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const stop = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setInterimText("");
    setLevel(0);
    setIsTranscribingTab(false);

    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }

    for (const node of audioNodesRef.current) {
      if ("onaudioprocess" in node) {
        (node as ScriptProcessorNode).onaudioprocess = null;
      }
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
    audioNodesRef.current = [];

    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => () => stop(), [stop]);

  // Unified Continuous 16kHz PCM WAV Ring-Buffer + Gemini AI Transcription for BOTH Mic and Browser Tab
  // Captures continuous speech, detects natural pauses, handles 2–3+ speakers, and never stalls.
  const attachPcmPipeline = useCallback(
    async (audioOnlyStream: MediaStream, defaultSpeaker: string) => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      audioCtxRef.current = ctx;

      const sampleRate = ctx.sampleRate || 48000;
      const BLOCK_SIZE = 4096;
      const blockMs = (BLOCK_SIZE / sampleRate) * 1000;
      const preRollCount = Math.max(4, Math.ceil(650 / blockMs));
      const overlapCount = Math.max(3, Math.ceil(450 / blockMs));
      const tailKeepCount = Math.max(2, Math.ceil(240 / blockMs));

      const src = ctx.createMediaStreamSource(audioOnlyStream);
      const proc = ctx.createScriptProcessor(BLOCK_SIZE, 2, 1);
      const zeroGain = ctx.createGain();
      zeroGain.gain.value = 0;
      src.connect(proc);
      proc.connect(zeroGain);
      zeroGain.connect(ctx.destination);
      audioNodesRef.current = [src, proc, zeroGain];

      let preRoll: Float32Array[] = [];
      let segBlocks: Float32Array[] = [];
      let speaking = false;
      let segMs = 0;
      let voicedMs = 0;
      let silenceMs = 0;
      let noiseFloor = 0.0018;
      let lastFlushAt = Date.now();

      // Ordered parallel-safe transcription dispatcher (up to 2 concurrent fetches, commits strictly in order)
      let nextSeq = 0;
      let nextCommitSeq = 0;
      let activeFetches = 0;
      const MAX_CONCURRENT = 2;
      const pendingJobs: Array<{ seq: number; audioBase64: string }> = [];
      const completedResults = new Map<number, string>();

      const drainCommits = () => {
        while (completedResults.has(nextCommitSeq)) {
          const text = completedResults.get(nextCommitSeq) || "";
          completedResults.delete(nextCommitSeq);
          nextCommitSeq++;
          if (text.length > 1 && isListeningRef.current) {
            const turns = parseMultiSpeakerLines(text, defaultSpeaker);
            turns.forEach((turn, idx) => {
              const isLast = idx === turns.length - 1;
              onUtteranceRef.current(turn.text, turn.speaker, !isLast);
            });
          }
        }
      };

      const transcribeChunkWithRetry = async (audioBase64: string): Promise<string> => {
        for (let attempt = 0; attempt < 2; attempt++) {
          const ctrl = new AbortController();
          const timeoutId = window.setTimeout(() => ctrl.abort(), 16000);
          try {
            const res = await fetch("/api/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: ctrl.signal,
              body: JSON.stringify({
                audioBase64,
                mimeType: "audio/wav",
                language: languageRef.current,
              }),
            });
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(err.error || `Transcription failed (${res.status}).`);
            }
            const data = (await res.json()) as { text?: string };
            setError(null);
            return (data.text || "").trim();
          } catch (err) {
            window.clearTimeout(timeoutId);
            if (attempt === 0 && isListeningRef.current) {
              await new Promise((r) => window.setTimeout(r, 450));
              continue;
            }
            if ((err as { name?: string })?.name !== "AbortError") {
              setError(err instanceof Error ? err.message : "Transcription error.");
            }
            return "";
          } finally {
            window.clearTimeout(timeoutId);
          }
        }
        return "";
      };

      const pumpQueue = () => {
        while (activeFetches < MAX_CONCURRENT && pendingJobs.length > 0 && isListeningRef.current) {
          const job = pendingJobs.shift()!;
          activeFetches++;
          setIsTranscribingTab(true);
          void transcribeChunkWithRetry(job.audioBase64)
            .then((text) => {
              completedResults.set(job.seq, text);
              drainCommits();
            })
            .finally(() => {
              activeFetches = Math.max(0, activeFetches - 1);
              if (pendingJobs.length > 0 && isListeningRef.current) {
                pumpQueue();
              } else if (activeFetches === 0) {
                setIsTranscribingTab(false);
              }
            });
        }
      };

      const enqueueFlush = (capturedBlocks: Float32Array[]) => {
        if (!capturedBlocks.length) return;
        lastFlushAt = Date.now();
        // Keep queue bounded without dropping recent speech: if heavily backed up, drop oldest pending only
        if (pendingJobs.length >= 6) {
          const dropped = pendingJobs.shift();
          if (dropped) {
            completedResults.set(dropped.seq, "");
            drainCommits();
          }
        }
        const audioBase64 = encodeWav16kBase64(capturedBlocks, sampleRate);
        if (!audioBase64) return;
        pendingJobs.push({ seq: nextSeq++, audioBase64 });
        pumpQueue();
      };

      // Keep AudioContext alive and guarantee zero silent stalls during long continuous calls
      vadTimerRef.current = window.setInterval(() => {
        if (!isListeningRef.current) return;
        if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
          audioCtxRef.current.resume().catch(() => {});
        }
        // Safety flush: if voiced audio has been buffered for >9.5s without flushing, flush it immediately
        if (speaking && segBlocks.length > 0 && voicedMs >= 200 && Date.now() - lastFlushAt > 9500) {
          const captured = segBlocks.slice();
          segBlocks = segBlocks.slice(Math.max(0, segBlocks.length - overlapCount));
          segMs = segBlocks.length * blockMs;
          voicedMs = segMs;
          silenceMs = 0;
          enqueueFlush(captured);
        }
      }, 1000);

      proc.onaudioprocess = (ev) => {
        if (!isListeningRef.current) return;
        const inBuf = ev.inputBuffer;
        const ch0 = inBuf.getChannelData(0);
        const ch1 = inBuf.numberOfChannels > 1 ? inBuf.getChannelData(1) : null;
        const len = ch0.length;
        const mono = new Float32Array(len);
        let sum = 0;
        if (ch1) {
          for (let i = 0; i < len; i++) {
            const s = (ch0[i] + ch1[i]) * 0.5;
            mono[i] = s;
            sum += s * s;
          }
        } else {
          for (let i = 0; i < len; i++) {
            const s = ch0[i];
            mono[i] = s;
            sum += s * s;
          }
        }
        const rms = Math.sqrt(sum / len);
        setLevel(Math.min(1, rms * 5.5));

        // Strictly capped adaptive noise floor: tracks ambient hum ONLY, never drifts up into speech
        if (!speaking) {
          const alpha = rms < noiseFloor ? 0.16 : 0.006;
          noiseFloor = noiseFloor * (1 - alpha) + rms * alpha;
        } else if (rms < noiseFloor * 1.25) {
          noiseFloor = noiseFloor * 0.985 + rms * 0.015;
        }
        noiseFloor = Math.max(0.0006, Math.min(0.008, noiseFloor));

        const startThr = Math.max(0.0020, noiseFloor * 1.85);
        const holdThr = Math.max(0.0014, noiseFloor * 1.35);
        const active = speaking ? rms > holdThr : rms > startThr;

        if (!speaking) {
          preRoll.push(mono);
          if (preRoll.length > preRollCount) preRoll.shift();

          if (active) {
            speaking = true;
            segBlocks = preRoll.slice();
            preRoll = [];
            segMs = segBlocks.length * blockMs;
            voicedMs = blockMs;
            silenceMs = 0;
            lastFlushAt = Date.now();
          }
        } else {
          segBlocks.push(mono);
          segMs += blockMs;

          if (active) {
            voicedMs += blockMs;
            silenceMs = 0;
          } else {
            silenceMs += blockMs;
          }

          // Flush on natural 800ms pause, OR on a brief 250ms breath dip once speech passes 5.5s
          if (silenceMs >= 800 || (segMs >= 5500 && silenceMs >= 250)) {
            const excessSilentBlocks = Math.max(
              0,
              Math.floor((silenceMs - tailKeepCount * blockMs) / blockMs)
            );
            const endSlice = Math.max(1, segBlocks.length - excessSilentBlocks);
            const captured = segBlocks.slice(0, endSlice);
            const hadEnoughSpeech = voicedMs >= 220;
            speaking = false;
            segBlocks = [];
            segMs = 0;
            voicedMs = 0;
            silenceMs = 0;
            if (hadEnoughSpeech) {
              enqueueFlush(captured);
            }
          } else if (segMs >= 8000) {
            // Non-stop continuous call audio or rapid multi-speaker back-and-forth: flush every 8s with 450ms overlap
            const captured = segBlocks.slice();
            segBlocks = segBlocks.slice(Math.max(0, segBlocks.length - overlapCount));
            segMs = segBlocks.length * blockMs;
            voicedMs = segMs;
            silenceMs = 0;
            enqueueFlush(captured);
          }
        }
      };
    },
    []
  );

  const startMicMode = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone capture is not supported in this browser.");
    }
    // CRITICAL: Disable echoCancellation & noiseSuppression so speakerphone/laptop call voices are NOT cancelled out!
    const micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
      },
    });
    streamRef.current = micStream;
    micStream.getAudioTracks().forEach((track) => {
      track.onended = () => stop();
    });

    await attachPcmPipeline(micStream, "Call Audio");
  }, [attachPcmPipeline, stop]);

  const startTabMode = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Tab audio capture requires Chrome, Edge, or Arc.");
    }

    const displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });
    streamRef.current = displayStream;

    displayStream.getTracks().forEach((track) => {
      track.onended = () => stop();
    });

    const audioTracks = displayStream.getAudioTracks();
    if (audioTracks.length === 0) {
      displayStream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      throw new Error(
        "No audio track was shared. Select your Google Meet or Microsoft Teams tab and check 'Share tab audio'."
      );
    }

    const audioOnlyStream = new MediaStream(audioTracks);
    await attachPcmPipeline(audioOnlyStream, "Interviewer");
  }, [attachPcmPipeline, stop]);

  const start = useCallback(
    async (selectedMode: AudioInputMode) => {
      setError(null);
      setMode(selectedMode);
      isListeningRef.current = true;
      setIsListening(true);

      try {
        if (selectedMode === "mic") {
          await startMicMode();
        } else {
          await startTabMode();
        }
      } catch (err) {
        stop();
        setError(err instanceof Error ? err.message : "Could not start listening.");
      }
    },
    [startMicMode, startTabMode, stop]
  );

  const captureScreenFrame = useCallback(async (): Promise<{
    base64: string;
    mimeType: string;
    dataUrl: string;
  } | null> => {
    const snap = (stream: MediaStream) =>
      new Promise<{ base64: string; mimeType: string; dataUrl: string }>((resolve, reject) => {
        const video = document.createElement("video");
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        video.onloadedmetadata = () => {
          video
            .play()
            .then(() => {
              window.setTimeout(() => {
                const w = video.videoWidth || 1280;
                const h = video.videoHeight || 720;
                const scale = Math.min(1, 1440 / w);
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(w * scale);
                canvas.height = Math.round(h * scale);
                const ctx = canvas.getContext("2d");
                if (!ctx) return reject(new Error("Canvas unavailable"));
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
                video.pause();
                video.srcObject = null;
                resolve({
                  dataUrl,
                  base64: dataUrl.split(",")[1] || "",
                  mimeType: "image/jpeg",
                });
              }, 100);
            })
            .catch(reject);
        };
      });

    if (
      streamRef.current &&
      streamRef.current.getVideoTracks().some((t) => t.readyState === "live")
    ) {
      return snap(streamRef.current);
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError("Paste a Mac screenshot directly with ⌘V.");
      return null;
    }

    let temp: MediaStream | null = null;
    try {
      temp = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const result = await snap(temp);
      temp.getTracks().forEach((t) => t.stop());
      return result;
    } catch {
      temp?.getTracks().forEach((t) => t.stop());
      return null;
    }
  }, []);

  return {
    isListening,
    mode,
    setMode,
    language,
    setLanguage,
    interimText,
    level,
    isTranscribingTab,
    error,
    setError,
    speechSupported,
    start,
    stop,
    captureScreenFrame,
  };
}
