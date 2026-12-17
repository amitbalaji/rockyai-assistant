import React, { useEffect, useState } from "react";
import {
  Check,
  Cpu,
  Eye,
  EyeOff,
  Gauge,
  Globe,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  Trash2,
  Wifi,
  X,
} from "lucide-react";

export type WebProviderId =
  | "gemini"
  | "gateway"
  | "anthropic"
  | "openrouter"
  | "openai"
  | "groq";

export type WebPrimaryModel = "gemini-4-hydrogen" | "gemini-3.5-flash-lite";
export type WebFallbackMode = "auto" | "off";
export type WebThinkingDepth = "minimal" | "low" | "medium";
export type GatewayAuthScheme = "bearer" | "x-api-key";
export type GatewayProtocol = "auto" | "openai" | "anthropic";

export interface WebCustomHeader {
  key: string;
  value: string;
}

export interface WebProviderConfig {
  provider: WebProviderId;
  model: string;
  baseUrl: string;
  authScheme: GatewayAuthScheme;
  protocol: GatewayProtocol;
  token: string;
  customHeaders: WebCustomHeader[];
}

interface ProviderStatusMap {
  gemini?: boolean;
  gateway?: boolean;
  gatewayBaseUrl?: string;
  gatewayAuthScheme?: GatewayAuthScheme;
  gatewayModel?: string;
  anthropic?: boolean;
  openrouter?: boolean;
  openai?: boolean;
  groq?: boolean;
}

interface ProviderPreset {
  id: WebProviderId;
  name: string;
  badge: string;
  summary: string;
  defaultBaseUrl: string;
  defaultAuthScheme: GatewayAuthScheme;
  defaultProtocol: GatewayProtocol;
  defaultModel: string;
  models: Array<{ id: string; label: string }>;
  demoTitle: string;
  demoHowTo: string;
  demoExample: string;
}

export const WEB_PROVIDER_PRESETS: Record<WebProviderId, ProviderPreset> = {
  gateway: {
    id: "gateway",
    name: "Developer Gateway",
    badge: "Claude / Custom URL",
    summary: "Connect any custom gateway URL (e.g. freemodel.in/v1), auth scheme & headers.",
    defaultBaseUrl: "https://freemodel.in/v1",
    defaultAuthScheme: "bearer",
    defaultProtocol: "openai",
    defaultModel: "claude-sonnet-4-5",
    models: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
      { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "deepseek-chat", label: "DeepSeek Chat" },
    ],
    demoTitle: "How to use Developer Gateway (Like Claude Connection)",
    demoHowTo:
      "Enter your Gateway Base URL (e.g. https://freemodel.in/v1), select Bearer or x-api-key auth scheme, enter your Gateway credential (or set GATEWAY_API_KEY in Secrets), and click Test connection.",
    demoExample:
      "Test connection automatically discovers supported model IDs from /models and verifies live inference through our server proxy.",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic Claude",
    badge: "3rd-Party Cloud",
    summary: "Claude Sonnet 4.5 & Haiku 4.5 directly via Anthropic or custom proxy.",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    defaultAuthScheme: "x-api-key",
    defaultProtocol: "anthropic",
    defaultModel: "claude-sonnet-4-5",
    models: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
      { id: "claude-haiku-4-5", label: "Claude Haiku 4.5 (Fast)" },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet" },
    ],
    demoTitle: "How to use Anthropic Claude",
    demoHowTo:
      "Use Anthropic directly (api.anthropic.com/v1 with x-api-key) or point Base URL to your Claude-compatible gateway with Bearer or x-api-key.",
    demoExample:
      "Click Test connection to confirm your Claude endpoint responds before starting the interview.",
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    badge: "Multi-Model",
    summary: "Route to Claude, GPT, Llama 3.3, or Gemini through OpenRouter.",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    defaultAuthScheme: "bearer",
    defaultProtocol: "openai",
    defaultModel: "anthropic/claude-sonnet-4.5",
    models: [
      { id: "anthropic/claude-sonnet-4.5", label: "Claude Sonnet 4.5 (OpenRouter)" },
      { id: "openai/gpt-4o-mini", label: "GPT-4o Mini (OpenRouter)" },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (Free Tier)" },
      { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash (OpenRouter)" },
    ],
    demoTitle: "How to use OpenRouter",
    demoHowTo:
      "Connect openrouter.ai/api/v1 with Bearer auth to access dozens of Claude, OpenAI, and open-weight models from one credential.",
    demoExample:
      "Test connection pulls your available OpenRouter models automatically.",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    badge: "3rd-Party Cloud",
    summary: "GPT-4o, GPT-4o Mini & GPT-4.1 with fast streaming.",
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultAuthScheme: "bearer",
    defaultProtocol: "openai",
    defaultModel: "gpt-4o-mini",
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o Mini (Fast)" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "gpt-4.1", label: "GPT-4.1" },
    ],
    demoTitle: "How to use OpenAI",
    demoHowTo:
      "Select GPT-4o Mini or GPT-4.1 with Bearer auth. Works with api.openai.com/v1 or Azure/OpenAI-compatible proxy URLs.",
    demoExample:
      "All OpenAI requests route through RockyAI's backend proxy so CORS never blocks your browser.",
  },
  groq: {
    id: "groq",
    name: "Groq",
    badge: "Ultra-Fast",
    summary: "Low-latency Llama 3.3 70B & Llama 4 Scout inference.",
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    defaultAuthScheme: "bearer",
    defaultProtocol: "openai",
    defaultModel: "llama-3.3-70b-versatile",
    models: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile" },
      { id: "meta-llama/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout 17B" },
      { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
    ],
    demoTitle: "How to use Groq",
    demoHowTo:
      "Groq delivers ultra-fast streaming answers ideal for rapid Q&A calls via api.groq.com/openai/v1.",
    demoExample: "Use Bearer auth scheme with your Groq token or server secret.",
  },
  gemini: {
    id: "gemini",
    name: "Built-in Gemini",
    badge: "Pre-Configured",
    summary: "Included out of the box via server proxy (zero setup required).",
    defaultBaseUrl: "",
    defaultAuthScheme: "bearer",
    defaultProtocol: "openai",
    defaultModel: "gemini-4-hydrogen",
    models: [
      { id: "gemini-4-hydrogen", label: "Gemini 4 Flash (Recommended)" },
      { id: "gemini-3.5-flash-lite", label: "Gemini Flash Lite (Fastest)" },
    ],
    demoTitle: "Why Built-in Gemini is the initial default",
    demoHowTo:
      "Built-in Gemini uses the app's pre-configured server key so you can start transcribing and answering right away with zero credentials—switch to any provider above whenever you want.",
    demoExample:
      "Even when using Developer Gateway or Claude as Primary, you can keep Auto Fallback on to fail over to Gemini if your gateway hits quota.",
  },
};

const PROVIDER_ORDER: WebProviderId[] = [
  "gateway",
  "anthropic",
  "openrouter",
  "openai",
  "groq",
  "gemini",
];

const FALLBACK_DEMOS: Record<
  WebFallbackMode,
  { title: string; howTo: string; example: string }
> = {
  auto: {
    title: "How Automatic Fallback works",
    howTo:
      "If your chosen Primary provider (Developer Gateway, Claude, OpenRouter, or Gemini 4 Flash) hits a rate limit, timeout, or error before responding, RockyAI automatically fails over to Built-in Gemini Flash Lite so your call never stalls.",
    example: "Demo flow: Gateway 429/timeout → auto-routes to backup model in milliseconds.",
  },
  off: {
    title: "Primary Provider Only (No Fallback)",
    howTo:
      "Strictly uses your chosen Primary Provider & Model and shows any gateway/model error directly instead of falling back.",
    example: "Best when testing a Developer Gateway or verifying a specific Claude model.",
  },
};

const DEPTH_OPTIONS: Array<{
  id: WebThinkingDepth;
  label: string;
  note: string;
  demoTitle: string;
  demoHowTo: string;
  demoExample: string;
}> = [
  {
    id: "minimal",
    label: "Instant",
    note: "Fastest first token",
    demoTitle: "Instant Thinking Speed",
    demoHowTo:
      "Uses minimal reasoning delay before streaming so the opening sentence appears almost immediately.",
    demoExample: "Best for rapid behavioral Q&A and fast follow-ups.",
  },
  {
    id: "low",
    label: "Balanced",
    note: "Default speed + depth",
    demoTitle: "Balanced Thinking Speed (Default)",
    demoHowTo:
      "Balances sub-second startup with structured reasoning for architecture, trade-offs, and coding.",
    demoExample: "Best all-around setting for live interviews.",
  },
  {
    id: "medium",
    label: "Deep",
    note: "Thorough coding & design",
    demoTitle: "Deep Reasoning Mode",
    demoHowTo:
      "Gives built-in reasoning extra budget for tough algorithms, Read Screen captures, and system design.",
    demoExample: "Ideal for coding rounds, diagrams, and architecture prompts.",
  },
];

interface ModelSettingsModalProps {
  open: boolean;
  onClose: () => void;
  providerConfig: WebProviderConfig;
  primaryModel: WebPrimaryModel;
  fallbackMode: WebFallbackMode;
  thinkingDepth: WebThinkingDepth;
  onSave: (
    providerConfig: WebProviderConfig,
    primaryModel: WebPrimaryModel,
    fallbackMode: WebFallbackMode,
    thinkingDepth: WebThinkingDepth
  ) => void;
}

export const ModelSettingsModal: React.FC<ModelSettingsModalProps> = ({
  open,
  onClose,
  providerConfig,
  primaryModel,
  fallbackMode,
  thinkingDepth,
  onSave,
}) => {
  const [draftConfig, setDraftConfig] = useState<WebProviderConfig>(providerConfig);
  const [draftGeminiModel, setDraftGeminiModel] = useState<WebPrimaryModel>(primaryModel);
  const [draftFallback, setDraftFallback] = useState<WebFallbackMode>(fallbackMode);
  const [draftDepth, setDraftDepth] = useState<WebThinkingDepth>(thinkingDepth);
  const [customModelMode, setCustomModelMode] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [serverStatus, setServerStatus] = useState<ProviderStatusMap>({});
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [hoveredInfo, setHoveredInfo] = useState<{
    title: string;
    howTo: string;
    example: string;
  }>(() => {
    const p = WEB_PROVIDER_PRESETS[providerConfig.provider] || WEB_PROVIDER_PRESETS.gemini;
    return { title: p.demoTitle, howTo: p.demoHowTo, example: p.demoExample };
  });

  useEffect(() => {
    if (!open) return;
    setDraftConfig({
      ...providerConfig,
      customHeaders: Array.isArray(providerConfig.customHeaders)
        ? providerConfig.customHeaders.map((h) => ({ ...h }))
        : [],
    });
    setDraftGeminiModel(primaryModel);
    setDraftFallback(fallbackMode);
    setDraftDepth(thinkingDepth);
    setTestResult(null);
    setShowToken(false);

    const preset = WEB_PROVIDER_PRESETS[providerConfig.provider] || WEB_PROVIDER_PRESETS.gemini;
    const isInPreset = preset.models.some((m) => m.id === providerConfig.model);
    setCustomModelMode(Boolean(providerConfig.model && !isInPreset && providerConfig.provider !== "gemini"));
    setHoveredInfo({
      title: preset.demoTitle,
      howTo: preset.demoHowTo,
      example: preset.demoExample,
    });

    fetch("/api/providers-status")
      .then((r) => (r.ok ? r.json() : {}))
      .then((data: ProviderStatusMap) => setServerStatus(data || {}))
      .catch(() => {});
  }, [open, providerConfig, primaryModel, fallbackMode, thinkingDepth]);

  if (!open) return null;

  const activePreset =
    WEB_PROVIDER_PRESETS[draftConfig.provider] || WEB_PROVIDER_PRESETS.gemini;
  const isGemini = draftConfig.provider === "gemini";

  const handleSelectProvider = (pid: WebProviderId) => {
    const nextPreset = WEB_PROVIDER_PRESETS[pid];
    setTestResult(null);
    setDiscoveredModels([]);
    setCustomModelMode(false);
    setHoveredInfo({
      title: nextPreset.demoTitle,
      howTo: nextPreset.demoHowTo,
      example: nextPreset.demoExample,
    });

    if (pid === "gemini") {
      setDraftConfig((prev) => ({
        ...prev,
        provider: "gemini",
        model: draftGeminiModel,
        baseUrl: "",
      }));
      return;
    }

    setDraftConfig((prev) => ({
      ...prev,
      provider: pid,
      baseUrl:
        pid === "gateway" && prev.provider === "gateway" && prev.baseUrl
          ? prev.baseUrl
          : pid === "gateway" && serverStatus.gatewayBaseUrl
            ? serverStatus.gatewayBaseUrl
            : nextPreset.defaultBaseUrl,
      authScheme:
        pid === "gateway" && serverStatus.gatewayAuthScheme
          ? serverStatus.gatewayAuthScheme
          : nextPreset.defaultAuthScheme,
      protocol: nextPreset.defaultProtocol,
      model:
        pid === "gateway" && serverStatus.gatewayModel
          ? serverStatus.gatewayModel
          : nextPreset.defaultModel,
    }));
  };

  const buildCustomHeadersMap = (list: WebCustomHeader[]): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const h of list) {
      const k = h.key.trim();
      const v = h.value.trim();
      if (k && v) out[k] = v;
    }
    return out;
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/test-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: draftConfig.provider,
          model: isGemini ? draftGeminiModel : draftConfig.model,
          baseUrl: draftConfig.baseUrl,
          authScheme: draftConfig.authScheme,
          protocol: draftConfig.protocol,
          token: draftConfig.token,
          customHeaders: buildCustomHeadersMap(draftConfig.customHeaders),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        models?: string[];
      };
      if (!res.ok || !data.ok) {
        setTestResult({
          ok: false,
          message: data.error || "Connection test failed.",
        });
        return;
      }
      if (Array.isArray(data.models) && data.models.length > 0) {
        setDiscoveredModels(data.models);
        if (!draftConfig.model.trim()) {
          setDraftConfig((prev) => ({ ...prev, model: data.models![0] }));
          setCustomModelMode(false);
        }
      }
      setTestResult({
        ok: true,
        message: data.message || "Gateway connected successfully.",
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Network error testing connection.",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const combinedModelOptions = (() => {
    const map = new Map<string, string>();
    for (const m of activePreset.models) {
      map.set(m.id, m.label);
    }
    for (const id of discoveredModels) {
      if (!map.has(id)) map.set(id, id);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  })();

  const hasServerSecret = Boolean(serverStatus[draftConfig.provider]);

  const handleSaveClick = () => {
    const nextConfig: WebProviderConfig = {
      ...draftConfig,
      model: isGemini ? draftGeminiModel : draftConfig.model.trim() || activePreset.defaultModel,
      baseUrl: isGemini ? "" : draftConfig.baseUrl.trim() || activePreset.defaultBaseUrl,
      customHeaders: draftConfig.customHeaders.filter((h) => h.key.trim() && h.value.trim()),
    };
    onSave(nextConfig, draftGeminiModel, draftFallback, draftDepth);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[92dvh] bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Cpu className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
                AI Provider, Developer Gateway &amp; Fallback
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Use Developer Gateway (e.g. freemodel.in/v1), Claude, OpenRouter, OpenAI, Groq, or Built-in Gemini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Close model configuration"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* 1. Primary AI Provider Selector */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                1. Choose Primary AI Provider
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Any provider you select becomes your #1 primary AI
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {PROVIDER_ORDER.map((pid) => {
                const p = WEB_PROVIDER_PRESETS[pid];
                const selected = draftConfig.provider === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onMouseEnter={() =>
                      setHoveredInfo({
                        title: p.demoTitle,
                        howTo: p.demoHowTo,
                        example: p.demoExample,
                      })
                    }
                    onFocus={() =>
                      setHoveredInfo({
                        title: p.demoTitle,
                        howTo: p.demoHowTo,
                        example: p.demoExample,
                      })
                    }
                    onClick={() => handleSelectProvider(pid)}
                    className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? "border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/35 dark:border-[#60A5FA]"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B0E14] hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {p.name}
                      </span>
                      <span
                        className={`text-[10.5px] font-medium shrink-0 ${
                          selected
                            ? "text-[#2563EB] dark:text-[#60A5FA]"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {selected ? "Primary" : p.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-snug line-clamp-2">
                      {p.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Connection / Gateway Configuration (3rd-Party & Developer Gateway OR Built-in Gemini) */}
          {!isGemini ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0E14] p-3.5 sm:p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                      Gateway Credentials · {activePreset.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Proxied securely via server (`/api/answer-stream`) — supports custom gateways like Claude Developer Connection.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131720] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {isTesting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                  ) : (
                    <Wifi
                      className={`w-3.5 h-3.5 ${
                        testResult?.ok ? "text-emerald-500" : "text-[#2563EB] dark:text-[#60A5FA]"
                      }`}
                    />
                  )}
                  <span>{isTesting ? "Testing..." : "Test connection"}</span>
                </button>
              </div>

              {testResult && (
                <div
                  className={`px-3 py-2 rounded-lg text-xs border ${
                    testResult.ok
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                      : "bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
                  }`}
                >
                  {testResult.message}
                </div>
              )}

              {/* Gateway Base URL */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label
                  htmlFor="gateway-base-url"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Gateway base URL *
                  <span className="block text-[10.5px] text-slate-500 font-normal">
                    Full inference gateway endpoint
                  </span>
                </label>
                <input
                  id="gateway-base-url"
                  type="url"
                  value={draftConfig.baseUrl}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, baseUrl: e.target.value }))
                  }
                  placeholder={activePreset.defaultBaseUrl}
                  className="sm:col-span-2 w-full bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                />
              </div>

              {/* Gateway Auth Credential */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label
                  htmlFor="gateway-token"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Gateway credential *
                  <span className="block text-[10.5px] text-slate-500 font-normal">
                    {hasServerSecret
                      ? "Configured in server Secrets (or override here)"
                      : "Static gateway token or set in Settings > Secrets"}
                  </span>
                </label>
                <div className="sm:col-span-2 relative flex items-center">
                  <input
                    id="gateway-token"
                    type={showToken ? "text" : "password"}
                    autoComplete="off"
                    value={draftConfig.token}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, token: e.target.value }))
                    }
                    placeholder={
                      hasServerSecret
                        ? "Server secret active — leave blank to use server key"
                        : "Enter bearer token / gateway key"
                    }
                    className="w-full bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg pl-3 pr-9 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((s) => !s)}
                    className="absolute right-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showToken ? "Hide credential" : "Show credential"}
                  >
                    {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Gateway Auth Scheme + Protocol */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label
                  htmlFor="gateway-auth-scheme"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Gateway auth scheme
                  <span className="block text-[10.5px] text-slate-500 font-normal">
                    Authorization: Bearer vs x-api-key header
                  </span>
                </label>
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    id="gateway-auth-scheme"
                    value={draftConfig.authScheme}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        authScheme: e.target.value as GatewayAuthScheme,
                      }))
                    }
                    className="w-full bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 cursor-pointer"
                  >
                    <option value="bearer">bearer (Authorization: Bearer)</option>
                    <option value="x-api-key">x-api-key (x-api-key header)</option>
                  </select>

                  <select
                    aria-label="Gateway API protocol"
                    value={draftConfig.protocol}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        protocol: e.target.value as GatewayProtocol,
                      }))
                    }
                    className="w-full bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 cursor-pointer"
                  >
                    <option value="openai">OpenAI-compatible (/chat/completions)</option>
                    <option value="anthropic">Anthropic Messages (/v1/messages)</option>
                  </select>
                </div>
              </div>

              {/* Model ID selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
                <label
                  htmlFor="gateway-model-select"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Model ID *
                  <span className="block text-[10.5px] text-slate-500 font-normal">
                    Pick a preset, discovered model, or type custom ID
                  </span>
                </label>
                <div className="sm:col-span-2 space-y-2">
                  <select
                    id="gateway-model-select"
                    value={customModelMode ? "__custom__" : draftConfig.model}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "__custom__") {
                        setCustomModelMode(true);
                      } else {
                        setCustomModelMode(false);
                        setDraftConfig((prev) => ({ ...prev, model: val }));
                      }
                    }}
                    className="w-full bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 cursor-pointer"
                  >
                    {combinedModelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                    <option value="__custom__">Enter custom model ID...</option>
                  </select>

                  {customModelMode && (
                    <input
                      type="text"
                      value={draftConfig.model}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({ ...prev, model: e.target.value }))
                      }
                      placeholder="e.g. claude-sonnet-4-5, gpt-4.1, qwen-2.5-72b"
                      className="w-full bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                    />
                  )}
                </div>
              </div>

              {/* Custom Inference Headers */}
              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Custom inference headers (optional)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        customHeaders: [...prev.customHeaders, { key: "", value: "" }],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131720] hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add header</span>
                  </button>
                </div>

                {draftConfig.customHeaders.map((hdr, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={hdr.key}
                      onChange={(e) =>
                        setDraftConfig((prev) => {
                          const next = [...prev.customHeaders];
                          next[idx] = { ...next[idx], key: e.target.value };
                          return { ...prev, customHeaders: next };
                        })
                      }
                      placeholder="Header name (e.g. X-Org-Id)"
                      className="col-span-5 bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={hdr.value}
                      onChange={(e) =>
                        setDraftConfig((prev) => {
                          const next = [...prev.customHeaders];
                          next[idx] = { ...next[idx], value: e.target.value };
                          return { ...prev, customHeaders: next };
                        })
                      }
                      placeholder="Header value"
                      className="col-span-6 bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          customHeaders: prev.customHeaders.filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 flex justify-center p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                      aria-label="Remove header"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="web-gemini-model-select"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  2. Built-in Gemini Model
                </label>
                <select
                  id="web-gemini-model-select"
                  value={draftGeminiModel}
                  onChange={(e) =>
                    setDraftGeminiModel(e.target.value as WebPrimaryModel)
                  }
                  className="bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <option value="gemini-4-hydrogen">Gemini 4 Flash (Default)</option>
                  <option value="gemini-3.5-flash-lite">Gemini Flash Lite (Fastest)</option>
                </select>
              </div>

              <div className="space-y-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Gauge className="w-3.5 h-3.5 text-slate-500" />
                  <span>Thinking Speed &amp; Reasoning Depth</span>
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {DEPTH_OPTIONS.map((d) => {
                    const active = draftDepth === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onMouseEnter={() =>
                          setHoveredInfo({
                            title: d.demoTitle,
                            howTo: d.demoHowTo,
                            example: d.demoExample,
                          })
                        }
                        onClick={() => setDraftDepth(d.id)}
                        className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? "border-[#2563EB] bg-blue-50/60 dark:bg-blue-950/30 dark:border-[#60A5FA]"
                            : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B0E14] hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {d.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {d.note}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. Automatic Fallback */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="web-fallback-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                <span>3. Automatic Fallback</span>
              </label>
              <select
                id="web-fallback-select"
                value={draftFallback}
                onChange={(e) => {
                  const val = e.target.value as WebFallbackMode;
                  setDraftFallback(val);
                  setHoveredInfo(FALLBACK_DEMOS[val]);
                }}
                className="bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="auto">Auto-Switch Backup (Built-in Gemini Flash Lite)</option>
                <option value="off">Primary Provider Only (No Fallback)</option>
              </select>
            </div>
          </div>

          {/* Speech Engine summary */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Mic className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400 shrink-0" />
              <span>Voice Transcription Engine</span>
            </div>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              Gemini 3.5 Transcribe (Auto-Failover)
            </span>
          </div>

          {/* Mouse-Over Live Demo Card */}
          <div className="p-3.5 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              {hoveredInfo.title}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {hoveredInfo.howTo}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
              {hoveredInfo.example}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-[#0F131B] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Routed through RockyAI server proxy (`/api/*`) · Built-in Gemini needs no key.
          </span>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveClick}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Provider &amp; Model</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
