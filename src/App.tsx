import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  FileText,
  Laptop,
  Loader2,
  Mic,
  Monitor,
  Moon,
  PictureInPicture2,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Sun,
  X,
} from "lucide-react";
import {
  isLikelyQuestion,
  useLiveAudio,
  type AudioInputMode,
  type SpeechLangCode,
} from "./hooks/useMeetingAudio";
import { AnswerContent } from "./components/AnswerContent";
import { FloatingAnswerWindow } from "./components/FloatingAnswerWindow";
import { MacBridgeRelay } from "./components/MacBridgeRelay";
import {
  ModelSettingsModal,
  WEB_PROVIDER_PRESETS,
  type WebFallbackMode,
  type WebPrimaryModel,
  type WebProviderConfig,
  type WebThinkingDepth,
} from "./components/ModelSettingsModal";
import {
  DEFAULT_PERSONAS,
  PersonaSettingsModal,
  type AnswerPersona,
} from "./components/PersonaSettingsModal";
import {
  ResumeStudioModal,
  type AppliedCallProfile,
  type TailoredResumeResult,
} from "./components/ResumeStudioModal";
import { SettingsMenuBar } from "./components/SettingsMenuBar";
import {
  buildMacInstallerScript,
  buildWindowsInstallerScript,
} from "./utils/macAppInstaller";

interface TranscriptItem {
  id: string;
  speaker: string;
  text: string;
  time: string;
}

interface AnswerItem {
  id: string;
  question: string;
  text: string;
  time: string;
  isStreaming: boolean;
}

interface NativeMacBridgeWindow extends Window {
  __SOTTO_MAC_NATIVE__?: boolean;
  __SOTTO_ELECTRON_STEALTH__?: boolean;
  __sottoNativeAudio?: (base64Wav: string) => void;
  __sottoNativeLevel?: (level: number) => void;
  __sottoNativeError?: (message: string) => void;
  webkit?: {
    messageHandlers?: {
      sottoNative?: {
        postMessage: (msg: string) => void;
      };
    };
  };
}

const STORAGE_CONTEXT = "sotto_personal_context_v1";
const STORAGE_RESUME_RAW = "rockyai_resume_raw_v1";
const STORAGE_JD = "rockyai_jd_v1";
const STORAGE_COMPANY = "rockyai_company_v1";
const STORAGE_TAILORED = "rockyai_tailored_v1";
const STORAGE_APPLIED_PROFILE = "rockyai_applied_profile_v1";
const STORAGE_PERSONAS = "rockyai_personas_v1";
const STORAGE_ACTIVE_PERSONA = "rockyai_active_persona_v1";
const STORAGE_GLOBAL_PROMPT = "rockyai_global_prompt_v1";
const STORAGE_PRIMARY_MODEL = "rockyai_primary_model_v1";
const STORAGE_FALLBACK_MODE = "rockyai_fallback_mode_v1";
const STORAGE_THINKING_DEPTH = "rockyai_thinking_depth_v1";
const STORAGE_PROVIDER_CONFIG = "rockyai_provider_config_v1";
const STORAGE_TRANSLUCENCY = "rockyai_translucency_v1";
const STORAGE_THEME = "sotto_theme_v1";

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const s = typeof reader.result === "string" ? reader.result : "";
      const idx = s.indexOf(",");
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [bridgeMode, setBridgeMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("bridge") === "1";
  });

  if (bridgeMode) {
    return (
      <MacBridgeRelay
        onExitBridge={() => {
          setBridgeMode(false);
          try {
            window.history.replaceState({}, "", window.location.pathname);
          } catch {
            // ignore
          }
        }}
      />
    );
  }

  return <SottoWorkspace />;
}

function SottoWorkspace() {
  const isNativeMacApp =
    typeof window !== "undefined" &&
    Boolean((window as NativeMacBridgeWindow).__SOTTO_MAC_NATIVE__);

  const isElectronStealth =
    typeof window !== "undefined" &&
    (Boolean((window as NativeMacBridgeWindow).__SOTTO_ELECTRON_STEALTH__) ||
      (typeof navigator !== "undefined" &&
        navigator.userAgent.includes("SottoMacStealth")));

  const isStealthDesktop = isNativeMacApp || isElectronStealth;

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(STORAGE_THEME) === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem(STORAGE_THEME, darkMode ? "dark" : "light");
    } catch {
      // Ignore storage restrictions
    }
  }, [darkMode]);

  const [audioMode, setAudioMode] = useState<AudioInputMode>(() =>
    isElectronStealth ? "tab" : "mic"
  );
  const [nativeListening, setNativeListening] = useState(false);
  const [nativeLevel, setNativeLevel] = useState(0);
  const [nativeTranscribing, setNativeTranscribing] = useState(false);

  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [selectedAnswerId, setSelectedAnswerId] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Clean tucked-away modals (keep live call screen distraction-free)
  const [contextNotes, setContextNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_CONTEXT) || "";
    } catch {
      return "";
    }
  });
  const [resumeText, setResumeText] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(STORAGE_RESUME_RAW) ||
        localStorage.getItem(STORAGE_CONTEXT) ||
        ""
      );
    } catch {
      return "";
    }
  });
  const [jobDescription, setJobDescription] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_JD) || "";
    } catch {
      return "";
    }
  });
  const [targetCompany, setTargetCompany] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_COMPANY) || "";
    } catch {
      return "";
    }
  });
  const [tailoredResult, setTailoredResult] = useState<TailoredResumeResult | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TAILORED);
      return raw ? (JSON.parse(raw) as TailoredResumeResult) : null;
    } catch {
      return null;
    }
  });
  const [activeCallProfile, setActiveCallProfile] = useState<AppliedCallProfile | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_APPLIED_PROFILE);
      return raw ? (JSON.parse(raw) as AppliedCallProfile) : null;
    } catch {
      return null;
    }
  });
  const [mobilePane, setMobilePane] = useState<"answer" | "transcript">("answer");
  const [contextOpen, setContextOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [personaModalOpen, setPersonaModalOpen] = useState(false);
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [primaryModel, setPrimaryModel] = useState<WebPrimaryModel>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PRIMARY_MODEL);
      return saved === "gemini-3.5-flash-lite" ? "gemini-3.5-flash-lite" : "gemini-4-hydrogen";
    } catch {
      return "gemini-4-hydrogen";
    }
  });
  const [providerConfig, setProviderConfig] = useState<WebProviderConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PROVIDER_CONFIG);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WebProviderConfig>;
        if (parsed && parsed.provider && WEB_PROVIDER_PRESETS[parsed.provider]) {
          return {
            provider: parsed.provider,
            model: parsed.model || WEB_PROVIDER_PRESETS[parsed.provider].defaultModel,
            baseUrl: parsed.baseUrl || WEB_PROVIDER_PRESETS[parsed.provider].defaultBaseUrl,
            authScheme: parsed.authScheme === "x-api-key" ? "x-api-key" : "bearer",
            protocol:
              parsed.protocol === "anthropic" || parsed.protocol === "openai"
                ? parsed.protocol
                : WEB_PROVIDER_PRESETS[parsed.provider].defaultProtocol,
            token: "",
            customHeaders: Array.isArray(parsed.customHeaders) ? parsed.customHeaders : [],
          };
        }
      }
    } catch {
      // Ignore
    }
    return {
      provider: "gemini",
      model: "gemini-4-hydrogen",
      baseUrl: "",
      authScheme: "bearer",
      protocol: "openai",
      token: "",
      customHeaders: [],
    };
  });
  const [fallbackMode, setFallbackMode] = useState<WebFallbackMode>(() => {
    try {
      return localStorage.getItem(STORAGE_FALLBACK_MODE) === "off" ? "off" : "auto";
    } catch {
      return "auto";
    }
  });
  const [thinkingDepth, setThinkingDepth] = useState<WebThinkingDepth>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THINKING_DEPTH);
      return saved === "minimal" || saved === "medium" ? saved : "low";
    } catch {
      return "low";
    }
  });
  const [translucency, setTranslucency] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(STORAGE_TRANSLUCENCY));
      if (Number.isFinite(raw)) return Math.max(0, Math.min(75, Math.round(raw)));
      return 25;
    } catch {
      return 25;
    }
  });
  const [isReadingScreen, setIsReadingScreen] = useState(false);
  const [personas, setPersonas] = useState<AnswerPersona[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PERSONAS);
      if (raw) {
        const parsed = JSON.parse(raw) as AnswerPersona[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore
    }
    return DEFAULT_PERSONAS;
  });
  const [activePersonaId, setActivePersonaId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_ACTIVE_PERSONA) || "default";
    } catch {
      return "default";
    }
  });
  const [customSystemPrompt, setCustomSystemPrompt] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_GLOBAL_PROMPT) || "";
    } catch {
      return "";
    }
  });
  const [macModalOpen, setMacModalOpen] = useState(false);
  const [downloadedScript, setDownloadedScript] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [isExtractingResume, setIsExtractingResume] = useState(false);
  const [floatOpen, setFloatOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONTEXT, contextNotes);
    } catch {
      // Ignore storage restrictions
    }
  }, [contextNotes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RESUME_RAW, resumeText);
    } catch {
      // Ignore
    }
  }, [resumeText]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_JD, jobDescription);
    } catch {
      // Ignore
    }
  }, [jobDescription]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMPANY, targetCompany);
    } catch {
      // Ignore
    }
  }, [targetCompany]);

  useEffect(() => {
    try {
      if (tailoredResult) {
        localStorage.setItem(STORAGE_TAILORED, JSON.stringify(tailoredResult));
      } else {
        localStorage.removeItem(STORAGE_TAILORED);
      }
    } catch {
      // Ignore
    }
  }, [tailoredResult]);

  useEffect(() => {
    try {
      if (activeCallProfile) {
        localStorage.setItem(STORAGE_APPLIED_PROFILE, JSON.stringify(activeCallProfile));
      } else {
        localStorage.removeItem(STORAGE_APPLIED_PROFILE);
      }
    } catch {
      // Ignore
    }
  }, [activeCallProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PERSONAS, JSON.stringify(personas));
    } catch {
      // Ignore
    }
  }, [personas]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_PERSONA, activePersonaId);
    } catch {
      // Ignore
    }
  }, [activePersonaId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GLOBAL_PROMPT, customSystemPrompt);
    } catch {
      // Ignore
    }
  }, [customSystemPrompt]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRIMARY_MODEL, primaryModel);
    } catch {
      // Ignore
    }
  }, [primaryModel]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FALLBACK_MODE, fallbackMode);
    } catch {
      // Ignore
    }
  }, [fallbackMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_THINKING_DEPTH, thinkingDepth);
    } catch {
      // Ignore
    }
  }, [thinkingDepth]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_PROVIDER_CONFIG,
        JSON.stringify({
          provider: providerConfig.provider,
          model: providerConfig.model,
          baseUrl: providerConfig.baseUrl,
          authScheme: providerConfig.authScheme,
          protocol: providerConfig.protocol,
          customHeaders: providerConfig.customHeaders,
        })
      );
    } catch {
      // Ignore
    }
  }, [providerConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TRANSLUCENCY, String(translucency));
    } catch {
      // Ignore
    }
    const bridge = (window as unknown as { __sottoBridge?: { setWindowOpacity?: (op: number) => void } }).__sottoBridge;
    if (bridge?.setWindowOpacity) {
      bridge.setWindowOpacity(Math.max(0.25, Math.min(1, 1 - translucency / 100)));
    }
  }, [translucency]);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) || personas[0] || DEFAULT_PERSONAS[0];

  const transcriptRef = useRef<TranscriptItem[]>(transcript);
  const contextRef = useRef<string>(contextNotes);
  const activePersonaRef = useRef<AnswerPersona>(activePersona);
  const customPromptRef = useRef<string>(customSystemPrompt);
  const primaryModelRef = useRef<WebPrimaryModel>(primaryModel);
  const providerConfigRef = useRef<WebProviderConfig>(providerConfig);
  const fallbackModeRef = useRef<WebFallbackMode>(fallbackMode);
  const thinkingDepthRef = useRef<WebThinkingDepth>(thinkingDepth);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    contextRef.current = contextNotes;
  }, [contextNotes]);

  useEffect(() => {
    activePersonaRef.current = activePersona;
  }, [activePersona]);

  useEffect(() => {
    customPromptRef.current = customSystemPrompt;
  }, [customSystemPrompt]);

  useEffect(() => {
    primaryModelRef.current = primaryModel;
  }, [primaryModel]);

  useEffect(() => {
    providerConfigRef.current = providerConfig;
  }, [providerConfig]);

  useEffect(() => {
    fallbackModeRef.current = fallbackMode;
  }, [fallbackMode]);

  useEffect(() => {
    thinkingDepthRef.current = thinkingDepth;
  }, [thinkingDepth]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [transcript.length]);

  // Stream Gemini answer token-by-token over SSE for minimal latency
  const streamAnswer = useCallback(
    async (opts: {
      question: string;
      imageBase64?: string;
      imageMimeType?: string;
    }) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const answerId = `ans-${Date.now()}`;
      const newAnswer: AnswerItem = {
        id: answerId,
        question: opts.question,
        text: "",
        time: nowTime(),
        isStreaming: true,
      };

      setAiError(null);
      setAnswers((prev) => [newAnswer, ...prev]);
      setSelectedAnswerId(answerId);
      setMobilePane("answer");

      try {
        const res = await fetch("/api/answer-stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            question: opts.question,
            recentTranscript: transcriptRef.current.slice(-8).map((t) => ({
              speaker: t.speaker,
              text: t.text,
            })),
            contextNotes: contextRef.current,
            personaName: activePersonaRef.current?.name,
            personaPrompt: activePersonaRef.current?.systemPrompt,
            customSystemPrompt: customPromptRef.current,
            preferredModel: primaryModelRef.current,
            fallbackMode: fallbackModeRef.current,
            thinkingDepth: thinkingDepthRef.current,
            providerConfig: (() => {
              const pc = providerConfigRef.current;
              const customHeadersObj: Record<string, string> = {};
              for (const h of pc.customHeaders || []) {
                if (h.key.trim() && h.value.trim()) customHeadersObj[h.key.trim()] = h.value.trim();
              }
              return {
                provider: pc.provider,
                model: pc.provider === "gemini" ? primaryModelRef.current : pc.model,
                baseUrl: pc.baseUrl,
                authScheme: pc.authScheme,
                protocol: pc.protocol,
                token: pc.token,
                customHeaders: customHeadersObj,
              };
            })(),
            imageBase64: opts.imageBase64,
            imageMimeType: opts.imageMimeType,
          }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Failed to reach Gemini.");
        }

        if (!res.body) {
          throw new Error("Streaming response unavailable.");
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

          for (const rawEvent of events) {
            const lines = rawEvent.split("\n");
            let eventType = "message";
            let dataStr = "";
            for (const line of lines) {
              if (line.startsWith("event:")) {
                eventType = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataStr += line.slice(5).trim();
              }
            }
            if (!dataStr) continue;

            const payload = JSON.parse(dataStr) as { text?: string; error?: string };
            if (eventType === "chunk" && payload.text) {
              setAnswers((prev) =>
                prev.map((a) =>
                  a.id === answerId ? { ...a, text: a.text + payload.text } : a
                )
              );
            } else if (eventType === "error") {
              throw new Error(payload.error || "Gemini streaming error.");
            }
          }
        }

        setAnswers((prev) =>
          prev.map((a) => (a.id === answerId ? { ...a, isStreaming: false } : a))
        );
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          setAnswers((prev) =>
            prev.map((a) => (a.id === answerId ? { ...a, isStreaming: false } : a))
          );
          return;
        }
        const msg = err instanceof Error ? err.message : "Could not generate answer.";
        setAiError(msg);
        setAnswers((prev) =>
          prev.map((a) => (a.id === answerId ? { ...a, isStreaming: false } : a))
        );
      }
    },
    []
  );

  const handleUtterance = useCallback(
    (text: string, speaker: string, skipAutoAnswer?: boolean) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const item: TranscriptItem = {
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        speaker,
        text: cleaned,
        time: nowTime(),
      };
      // Synchronously update ref so multi-speaker clips include earlier panelists in recentTranscript immediately
      const nextList = [...transcriptRef.current, item];
      transcriptRef.current = nextList;
      setTranscript(nextList);

      const isInterviewerSpeaker = speaker.startsWith("Interviewer");
      const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
      if (!skipAutoAnswer && (isLikelyQuestion(cleaned) || (isInterviewerSpeaker && wordCount >= 4))) {
        void streamAnswer({ question: cleaned });
      }
    },
    [streamAnswer]
  );

  const audio = useLiveAudio({ onUtterance: handleUtterance });

  // Native macOS Sotto.app bridge: receives ScreenCaptureKit Teams/System WAV chunks directly
  useEffect(() => {
    const win = window as NativeMacBridgeWindow;
    win.__sottoNativeAudio = async (base64Wav: string) => {
      if (!base64Wav) return;
      setNativeTranscribing(true);
      try {
        const res = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audioBase64: base64Wav, mimeType: "audio/wav" }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Transcription failed.");
        }
        const data = (await res.json()) as { text?: string };
        const text = (data.text || "").trim();
        if (text.length > 2) {
          handleUtterance(text, "Teams / System", false);
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : "System audio transcription error.");
      } finally {
        setNativeTranscribing(false);
      }
    };

    win.__sottoNativeLevel = (lvl: number) => {
      setNativeLevel(lvl);
    };

    win.__sottoNativeError = (msg: string) => {
      setNativeListening(false);
      setAiError(msg);
    };

    return () => {
      delete win.__sottoNativeAudio;
      delete win.__sottoNativeLevel;
      delete win.__sottoNativeError;
    };
  }, [handleUtterance]);

  // Paste any Mac screenshot (Cmd+V) to answer coding/whiteboard questions instantly
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const base64 = await fileToBase64(file);
            if (base64) {
              void streamAnswer({
                question: "Pasted screen capture",
                imageBase64: base64,
                imageMimeType: file.type || "image/png",
              });
            }
          }
          break;
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [streamAnswer]);

  const handleAnalyzeScreen = async () => {
    if (isReadingScreen) return;
    setIsReadingScreen(true);
    setAiError(null);
    try {
      const frame = await audio.captureScreenFrame();
      if (!frame?.base64) {
        setAiError(
          "Screen capture cancelled or unavailable. Share your screen/tab when prompted, or press Cmd/Ctrl+V to paste any screenshot."
        );
        return;
      }
      void streamAnswer({
        question: "Live screen capture",
        imageBase64: frame.base64,
        imageMimeType: frame.mimeType,
      });
    } finally {
      setIsReadingScreen(false);
    }
  };

  const handleAnswerNow = () => {
    const liveQuestion =
      audio.interimText.trim() ||
      transcript[transcript.length - 1]?.text ||
      "";
    if (!liveQuestion) return;
    if (audio.interimText.trim()) {
      setTranscript((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          speaker: audio.mode === "tab" ? "Interviewer" : "Call Audio",
          text: audio.interimText.trim(),
          time: nowTime(),
        },
      ]);
    }
    void streamAnswer({ question: liveQuestion });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualInput.trim();
    if (!q) return;
    setManualInput("");
    setTranscript((prev) => [
      ...prev,
      { id: `t-${Date.now()}`, speaker: "Question", text: q, time: nowTime() },
    ]);
    void streamAnswer({ question: q });
  };

  const handleResumeFileUpload = async (file: File) => {
    if (
      file.type === "text/plain" ||
      file.type === "text/markdown" ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".md")
    ) {
      const txt = (await file.text()).trim();
      setResumeText(txt);
      if (!contextNotes.trim()) setContextNotes(txt);
      return;
    }

    setIsExtractingResume(true);
    try {
      const fileBase64 = await fileToBase64(file);
      const res = await fetch("/api/extract-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileBase64, mimeType: file.type || "application/pdf" }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not extract resume.");
      }
      const data = (await res.json()) as { text?: string };
      if (data.text) {
        setResumeText(data.text);
        if (!contextNotes.trim()) setContextNotes(data.text);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Failed to read resume.");
    } finally {
      setIsExtractingResume(false);
    }
  };

  const handleDownloadMacInstaller = () => {
    const script = buildMacInstallerScript();
    const blob = new Blob([script], { type: "text/x-shellscript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "install-rockyai-mac-v23.sh";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setDownloadedScript(true);
    window.setTimeout(() => setDownloadedScript(false), 2500);
  };

  const handleDownloadWindowsInstaller = () => {
    const script = buildWindowsInstallerScript();
    const blob = new Blob([script], { type: "application/x-bat;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "install-rockyai-windows-v23.bat";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyInstallCmd = async () => {
    try {
      await navigator.clipboard.writeText("bash ~/Downloads/install-rockyai-mac-v23.sh");
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Ignore
    }
  };

  const activeAnswer =
    answers.find((a) => a.id === selectedAnswerId) || answers[0] || null;

  const handleCopyActive = async () => {
    if (!activeAnswer?.text) return;
    try {
      await navigator.clipboard.writeText(activeAnswer.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore
    }
  };

  const isListeningAnywhere = isNativeMacApp ? nativeListening : audio.isListening;
  const activeAudioLevel = isNativeMacApp ? nativeLevel : audio.level;
  const isTranscribingNow = isNativeMacApp ? nativeTranscribing : audio.isTranscribingTab;

  const toggleListening = () => {
    if (isNativeMacApp) {
      const handler = (window as NativeMacBridgeWindow).webkit?.messageHandlers?.sottoNative;
      if (nativeListening) {
        handler?.postMessage("stop");
        setNativeListening(false);
        setNativeLevel(0);
      } else {
        setAiError(null);
        handler?.postMessage("start");
        setNativeListening(true);
      }
      return;
    }

    if (audio.isListening) {
      audio.stop();
    } else {
      void audio.start(audioMode);
    }
  };

  const surfaceAlpha = Math.max(0.25, Math.min(1, 1 - translucency / 100));
  const canvasBg = darkMode
    ? `rgba(11, 14, 20, ${surfaceAlpha.toFixed(2)})`
    : `rgba(247, 248, 250, ${surfaceAlpha.toFixed(2)})`;
  const panelBg = darkMode
    ? `rgba(19, 23, 32, ${surfaceAlpha.toFixed(2)})`
    : `rgba(255, 255, 255, ${surfaceAlpha.toFixed(2)})`;

  return (
    <div
      style={{ backgroundColor: canvasBg }}
      className="h-dvh w-full max-w-full overflow-hidden flex flex-col backdrop-blur-md text-slate-900 dark:text-slate-100 transition-colors"
    >
      {/* Responsive Top Header */}
      <header
        style={{ backgroundColor: panelBg }}
        className="min-h-14 px-3 sm:px-5 py-2 border-b border-slate-200/80 dark:border-slate-800/80 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-3 shrink-0"
      >
        {/* Left: Brand + Live Audio Status */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <span className="font-display font-bold text-sm sm:text-base tracking-tight text-slate-950 dark:text-white truncate">
            RockyAI-Meeting companion
          </span>

          {isStealthDesktop && (
            <span className="hidden lg:inline text-xs text-[#16A34A] dark:text-emerald-400 font-medium whitespace-nowrap">
              Hidden on Screen Share · Teams Audio Ready
            </span>
          )}

          {isListeningAnywhere && (
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-medium text-[#16A34A] dark:text-emerald-400 whitespace-nowrap shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#16A34A] dark:bg-emerald-400 shrink-0" />
              <span className="hidden sm:inline">{isTranscribingNow ? "Transcribing..." : "Listening"}</span>
              <div className="w-8 sm:w-12 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] dark:bg-[#60A5FA] transition-[width] duration-75"
                  style={{ width: `${Math.max(8, Math.round(activeAudioLevel * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Center: Audio Source + Speech Language (Inline on xl+, moves to compact sub-bar on < xl) */}
        {!isNativeMacApp && (
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            <div
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg"
              role="group"
              aria-label="Audio input"
            >
              <button
                type="button"
                disabled={audio.isListening}
                onClick={() => setAudioMode("mic")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  audioMode === "mic"
                    ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Mic</span>
              </button>
              <button
                type="button"
                disabled={audio.isListening}
                onClick={() => setAudioMode("tab")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  audioMode === "tab"
                    ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{isElectronStealth ? "Teams / System" : "Browser Tab"}</span>
              </button>
            </div>

            <select
              aria-label="Spoken language and accent"
              value={audio.language}
              onChange={(e) => audio.setLanguage(e.target.value as SpeechLangCode)}
              className="bg-slate-100 dark:bg-slate-800/80 border-none rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 cursor-pointer"
            >
              <option value="en-IN">Indian English (EN-IN)</option>
              <option value="hi-IN">Hindi / Hinglish (HI-IN)</option>
              <option value="en-US">English (US)</option>
            </select>
          </div>
        )}

        {/* Right: Responsive Essential Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isStealthDesktop && (
            <button
              type="button"
              onClick={() => setMacModalOpen(true)}
              title="Install Standalone Desktop App (macOS & Windows)"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Desktop App</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setContextOpen(true)}
            title="Resume Studio & Company Insights"
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              contextNotes.trim()
                ? "text-[#16A34A] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {activeCallProfile || contextNotes.trim() ? "Resume Applied" : "Resume"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModelModalOpen(true)}
            title="AI Provider, Developer Gateway & Fallback Configuration"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Cpu className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
            <span className="hidden lg:inline max-w-[130px] truncate">
              {providerConfig.provider === "gemini"
                ? primaryModel === "gemini-3.5-flash-lite"
                  ? "Flash Lite"
                  : "Gemini 4 Flash"
                : `${WEB_PROVIDER_PRESETS[providerConfig.provider]?.name || providerConfig.provider}`}
            </span>
          </button>

          <div className="relative shrink-0">
            <button
              ref={settingsBtnRef}
              type="button"
              aria-expanded={settingsMenuOpen}
              aria-haspopup="menu"
              onClick={() => setSettingsMenuOpen((o) => !o)}
              title="Open Settings menu"
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                settingsMenuOpen || activePersona.id !== "default" || customSystemPrompt.trim()
                  ? "text-[#2563EB] dark:text-[#60A5FA] bg-blue-50/80 dark:bg-blue-950/40"
                  : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
              <ChevronDown className="w-3 h-3 opacity-75" />
            </button>

            <SettingsMenuBar
              open={settingsMenuOpen}
              onClose={() => setSettingsMenuOpen(false)}
              anchorRef={settingsBtnRef}
              activePersonaName={activePersona.name}
              activeModelLabel={
                providerConfig.provider === "gemini"
                  ? primaryModel === "gemini-3.5-flash-lite"
                    ? "Gemini Flash Lite"
                    : "Gemini 4 Flash"
                  : `${WEB_PROVIDER_PRESETS[providerConfig.provider]?.name || providerConfig.provider} · ${providerConfig.model}`
              }
              fallbackLabel={fallbackMode === "off" ? "Fallback Off" : "Auto Backup"}
              hasResumeContext={Boolean(contextNotes.trim())}
              darkMode={darkMode}
              translucency={translucency}
              isStealthDesktop={isStealthDesktop}
              onTranslucencyChange={setTranslucency}
              onOpenPersonas={() => setPersonaModalOpen(true)}
              onOpenModels={() => setModelModalOpen(true)}
              onOpenResume={() => setContextOpen(true)}
              onOpenDesktop={() => setMacModalOpen(true)}
              onToggleTheme={() => setDarkMode((d) => !d)}
            />
          </div>

          {!isStealthDesktop && (
            <button
              type="button"
              onClick={() => setFloatOpen((o) => !o)}
              title="Open floating always-on-top answer window"
              className={`hidden sm:flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                floatOpen
                  ? "text-[#2563EB] dark:text-[#60A5FA] bg-blue-50 dark:bg-blue-950/40"
                  : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Float</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Toggle light or dark appearance"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleListening}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isListeningAnywhere
                ? "bg-[#DC2626] hover:bg-[#B91C1C]"
                : "bg-[#2563EB] hover:bg-[#1D4ED8]"
            }`}
          >
            {isListeningAnywhere ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                <span className="sm:hidden">Listen</span>
                <span className="hidden sm:inline">Start Listening</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Responsive Audio Source & Language Sub-Toolbar (visible on < xl so controls never clip or disappear) */}
      {!isNativeMacApp && (
        <div className="xl:hidden px-3 sm:px-5 py-2 bg-slate-50 dark:bg-[#0F131B] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div
            className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-lg"
            role="group"
            aria-label="Audio input"
          >
            <button
              type="button"
              disabled={audio.isListening}
              onClick={() => setAudioMode("mic")}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                audioMode === "mic"
                  ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Mic</span>
            </button>
            <button
              type="button"
              disabled={audio.isListening}
              onClick={() => setAudioMode("tab")}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                audioMode === "tab"
                  ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>{isElectronStealth ? "Teams / System" : "Browser Tab"}</span>
            </button>
          </div>

          <select
            aria-label="Spoken language and accent"
            value={audio.language}
            onChange={(e) => audio.setLanguage(e.target.value as SpeechLangCode)}
            className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 cursor-pointer max-w-full"
          >
            <option value="en-IN">Indian English (EN-IN)</option>
            <option value="hi-IN">Hindi / Hinglish (HI-IN)</option>
            <option value="en-US">English (US)</option>
          </select>
        </div>
      )}

      {/* Active Interview Context Bar (shows when Resume + Company + Skill Gaps are actively powering live answers) */}
      {contextNotes.trim() && (
        <div className="px-3 sm:px-5 py-2 bg-emerald-50/70 dark:bg-emerald-950/25 border-b border-emerald-200/80 dark:border-emerald-900/50 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-[#15803D] dark:text-emerald-400">
              Active Call Context
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            {activeCallProfile?.companyName && (
              <>
                <span className="font-medium text-slate-900 dark:text-white">
                  {activeCallProfile.companyName}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
              </>
            )}
            {activeCallProfile?.roleTitle && (
              <>
                <span className="truncate max-w-[220px]">{activeCallProfile.roleTitle}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
              </>
            )}
            <span className="text-slate-600 dark:text-slate-300">
              {[
                activeCallProfile?.hasResume !== false ? "Resume" : "",
                activeCallProfile?.hasInsights ? "Company Insights" : "",
                activeCallProfile?.gapsCount
                  ? `${activeCallProfile.gapsCount} Skill Gaps`
                  : "",
              ]
                .filter(Boolean)
                .join(", ") || "Resume Loaded"}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setContextOpen(true)}
              className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                contextRef.current = "";
                setContextNotes("");
                setActiveCallProfile(null);
              }}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Error Bar */}
      {(audio.error || aiError) && (
        <div className="px-3 sm:px-5 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 flex items-center justify-between gap-4 text-xs text-red-800 dark:text-red-300 shrink-0">
          <span className="min-w-0 break-words">{audio.error || aiError}</span>
          <button
            type="button"
            onClick={() => {
              audio.setError(null);
              setAiError(null);
            }}
            className="font-medium underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile / Narrow Split-Screen Pane Switcher (< lg) */}
      <div className="lg:hidden px-3 sm:px-5 py-2 bg-white dark:bg-[#131720] border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 shrink-0">
        <div className="flex w-full items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          <button
            type="button"
            onClick={() => setMobilePane("answer")}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mobilePane === "answer"
                ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            AI Answer{answers.length > 0 ? ` (${answers.length})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("transcript")}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mobilePane === "transcript"
                ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Live Transcript{transcript.length > 0 ? ` (${transcript.length})` : ""}
          </button>
        </div>
      </div>

      {/* Responsive 2-Column Live Workspace (Full-height single pane on < lg, side-by-side on lg+) */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        {/* LEFT: Live Voice-to-Text Transcript */}
        <section
          style={{ backgroundColor: canvasBg }}
          className={`${
            mobilePane === "transcript" ? "flex" : "hidden"
          } lg:flex lg:col-span-5 xl:col-span-4 flex-col min-h-0 min-w-0`}
        >
          <div
            style={{ backgroundColor: panelBg }}
            className="px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                Live Transcript
              </h2>
              {(audio.isTranscribingTab || nativeTranscribing) && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Transcribing…</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {(audio.interimText || transcript.length > 0) && (
                <button
                  type="button"
                  onClick={handleAnswerNow}
                  className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Answer Now
                </button>
              )}
              {transcript.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript([]);
                    setAnswers([]);
                    setSelectedAnswerId(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-2.5">
            {transcript.length === 0 && !audio.interimText ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {isStealthDesktop
                    ? "Press Start Listening to capture Microsoft Teams & system audio"
                    : "Press Start Listening when your call begins"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-xs leading-relaxed">
                  {isStealthDesktop ? (
                    <>
                      Audio from Microsoft Teams, Google Meet, and Zoom is captured directly on your device while this window stays hidden from screen sharing.
                    </>
                  ) : (
                    <>
                      Need Teams desktop app audio and screen-share invisibility? Click{" "}
                      <button
                        type="button"
                        onClick={() => setMacModalOpen(true)}
                        className="text-[#2563EB] dark:text-[#60A5FA] font-medium hover:underline cursor-pointer"
                      >
                        Desktop App
                      </button>{" "}
                      above to install the standalone macOS or Windows app.
                    </>
                  )}
                </p>
              </div>
            ) : (
              <>
                {transcript.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void streamAnswer({ question: item.text })}
                    title="Click to answer this question"
                    className="w-full text-left p-3 rounded-lg bg-white dark:bg-[#131720] border border-slate-200/80 dark:border-slate-800/80 hover:border-[#2563EB]/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      <span className="truncate">{item.speaker}</span>
                      <span className="font-mono tabular-nums shrink-0">{item.time}</span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                      {item.text}
                    </p>
                  </button>
                ))}

                {audio.interimText && (
                  <div className="p-3 rounded-lg border border-dashed border-[#2563EB]/40 bg-blue-50/40 dark:bg-blue-950/20">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#2563EB] dark:text-[#60A5FA] mb-1">
                      <span>Hearing live...</span>
                      <button
                        type="button"
                        onClick={handleAnswerNow}
                        className="font-semibold hover:underline cursor-pointer shrink-0"
                      >
                        Answer immediately
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                      {audio.interimText}
                    </p>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </>
            )}
          </div>

          <form
            onSubmit={handleManualSubmit}
            className="p-3 sm:p-3.5 bg-white dark:bg-[#131720] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Type a question or press ⌘V to paste screen..."
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            />
            <button
              type="submit"
              disabled={!manualInput.trim()}
              aria-label="Ask AI"
              className="p-2 text-white bg-slate-900 dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>

        {/* RIGHT: Live Streaming AI Answer */}
        <section
          style={{ backgroundColor: panelBg }}
          className={`${
            mobilePane === "answer" ? "flex" : "hidden"
          } lg:flex lg:col-span-7 xl:col-span-8 flex-col min-h-0 min-w-0`}
        >
          <div className="px-4 sm:px-6 py-3 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                AI Answer
              </h2>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!isNativeMacApp && (
                <button
                  type="button"
                  disabled={isReadingScreen}
                  onClick={handleAnalyzeScreen}
                  title="Reads your screen or shared tab (coding test, slide, prompt) and answers it automatically"
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isReadingScreen ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>{isReadingScreen ? "Reading..." : "Read Screen"}</span>
                </button>
              )}

              {activeAnswer?.text && (
                <button
                  type="button"
                  onClick={handleCopyActive}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span className="text-[#16A34A]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
            {!activeAnswer ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto px-2">
                <h3 className="font-display font-semibold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                  Answers stream here automatically
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  Understands Indian English, Hindi, and Hinglish. As soon as a question is asked on your call, answers stream here in real time. Click any transcript line to answer it anytime, or open{" "}
                  <button
                    type="button"
                    onClick={() => setContextOpen(true)}
                    className="text-[#2563EB] dark:text-[#60A5FA] font-medium hover:underline cursor-pointer"
                  >
                    Resume Studio
                  </button>{" "}
                  to tailor your resume and research the company.
                </p>
              </div>
            ) : (
              <div className="max-w-3xl min-w-0 space-y-8">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className="font-mono tabular-nums">{activeAnswer.time}</span>
                    {activeAnswer.isStreaming && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#2563EB] dark:text-[#60A5FA] font-medium">
                          Streaming live...
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display font-semibold text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-snug mb-5 break-words">
                    {activeAnswer.question}
                  </h3>

                  {activeAnswer.text ? (
                    <AnswerContent text={activeAnswer.text} />
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                      <span>Generating answer...</span>
                    </div>
                  )}
                </div>

                {answers.length > 1 && (
                  <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                      Previous questions ({answers.length - 1})
                    </p>
                    <div className="space-y-1">
                      {answers.map((ans) => (
                        <button
                          key={ans.id}
                          type="button"
                          onClick={() => setSelectedAnswerId(ans.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                            ans.id === activeAnswer.id
                              ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                              : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          }`}
                        >
                          <span className="truncate min-w-0">{ans.question}</span>
                          <span className="font-mono tabular-nums shrink-0 opacity-70">
                            {ans.time}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Native Standalone Desktop App Modal (macOS & Windows) */}
      {macModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90dvh] flex flex-col bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                  Install Standalone RockyAI-Meeting companion
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMacModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                Runs 100% standalone on <strong>macOS (Apple Silicon &amp; Intel)</strong> and <strong>Windows 10/11</strong> — zero browser, zero sign-in, and zero Terminal API key setup:
              </p>

              <ul className="space-y-1.5 text-slate-700 dark:text-slate-200">
                <li>
                  • <strong>Any AI Provider &amp; Auto-Failover:</strong> Open <strong>AI Settings</strong> inside the app to add your key and pick any model from Gemini, OpenRouter, Ollama, LM Studio, Groq, OpenAI, or Claude.
                </li>
                <li>
                  • <strong>Invisible on Screen Share:</strong> Uses <code className="font-mono text-[11px]">NSWindowSharingNone</code> on macOS and <code className="font-mono text-[11px]">WDA_EXCLUDEFROMCAPTURE</code> on Windows so others never see it on Teams, Meet, or Zoom.
                </li>
                <li>
                  • <strong>Resume Tailor &amp; Company Insights Built In:</strong> Upload your resume and paste any job description to get an updated resume, skill gaps, and company insights right inside the app.
                </li>
              </ul>

              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadMacInstaller}
                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {downloadedScript ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Downloaded install-rockyai-mac-v23.sh</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>macOS Installer (Apple Silicon &amp; Intel)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadWindowsInstaller}
                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Windows Installer (.bat)</span>
                  </button>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      macOS Terminal command (no Node.js needed)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyInstallCmd}
                      className="flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA] hover:underline shrink-0 cursor-pointer"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <code className="block font-mono text-[11px] text-slate-800 dark:text-slate-200 select-all break-all">
                    bash ~/Downloads/install-rockyai-mac-v23.sh
                  </code>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  On <strong>Windows</strong>, simply double-click <code className="font-mono">install-rockyai-windows-v23.bat</code> (zero Node.js or Chrome required) — it installs RockyAI-Meeting companion and creates Desktop &amp; Start Menu shortcuts.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Resume Tailor & Company Insights Studio Modal */}
      <ResumeStudioModal
        open={contextOpen}
        onClose={() => setContextOpen(false)}
        resumeText={resumeText}
        onResumeTextChange={setResumeText}
        jobDescription={jobDescription}
        onJobDescriptionChange={setJobDescription}
        companyName={targetCompany}
        onCompanyNameChange={setTargetCompany}
        result={tailoredResult}
        onResultChange={setTailoredResult}
        isExtractingResume={isExtractingResume}
        onUploadFile={handleResumeFileUpload}
        onApplyForCall={(combinedContext, profile) => {
          contextRef.current = combinedContext;
          setContextNotes(combinedContext);
          setActiveCallProfile(profile);
        }}
        onClearForm={() => {
          setResumeText("");
          setJobDescription("");
          setTargetCompany("");
          setTailoredResult(null);
        }}
      />

      {/* AI Answer Personas & System Prompts Settings Modal */}
      <PersonaSettingsModal
        open={personaModalOpen}
        onClose={() => setPersonaModalOpen(false)}
        personas={personas}
        activePersonaId={activePersonaId}
        customSystemPrompt={customSystemPrompt}
        onSelectPersona={(id) => {
          const found = personas.find((p) => p.id === id);
          if (found) activePersonaRef.current = found;
          setActivePersonaId(id);
        }}
        onSavePersonas={setPersonas}
        onCustomSystemPromptChange={(val) => {
          customPromptRef.current = val;
          setCustomSystemPrompt(val);
        }}
      />

      {/* AI Provider, Developer Gateway & Fallback Configuration Modal */}
      <ModelSettingsModal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        providerConfig={providerConfig}
        primaryModel={primaryModel}
        fallbackMode={fallbackMode}
        thinkingDepth={thinkingDepth}
        onSave={(nextConfig, nextModel, nextFallback, nextDepth) => {
          providerConfigRef.current = nextConfig;
          primaryModelRef.current = nextModel;
          fallbackModeRef.current = nextFallback;
          thinkingDepthRef.current = nextDepth;
          setProviderConfig(nextConfig);
          setPrimaryModel(nextModel);
          setFallbackMode(nextFallback);
          setThinkingDepth(nextDepth);
        }}
      />

      {/* Always-on-Top Floating Window (Browser mode) */}
      {!isStealthDesktop && (
        <FloatingAnswerWindow
          open={floatOpen}
          onClose={() => setFloatOpen(false)}
          question={activeAnswer?.question || ""}
          answerText={activeAnswer?.text || ""}
          isStreaming={Boolean(activeAnswer?.isStreaming)}
          isListening={audio.isListening}
          interimText={audio.interimText}
          translucency={translucency}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}
