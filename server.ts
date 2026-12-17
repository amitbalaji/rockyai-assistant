import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// gemini-3.5-transcribe requires v1beta on @google/genai >= 3.0.0
const transcribeAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

interface TranscriptTurn {
  speaker: string;
  text: string;
}

type ExternalProviderId =
  | "gemini"
  | "gateway"
  | "anthropic"
  | "openrouter"
  | "openai"
  | "groq";

interface ProviderConnectionConfig {
  provider?: ExternalProviderId;
  model?: string;
  baseUrl?: string;
  authScheme?: "bearer" | "x-api-key";
  protocol?: "auto" | "openai" | "anthropic";
  token?: string;
  customHeaders?: Record<string, string>;
}

interface AnswerStreamBody {
  question: string;
  recentTranscript?: TranscriptTurn[];
  contextNotes?: string;
  personaName?: string;
  personaPrompt?: string;
  customSystemPrompt?: string;
  preferredModel?: string;
  fallbackMode?: string;
  thinkingDepth?: "minimal" | "low" | "medium";
  providerConfig?: ProviderConnectionConfig;
  imageBase64?: string;
  imageMimeType?: string;
}

interface TranscribeBody {
  audioBase64: string;
  mimeType: string;
  language?: string;
}

interface ExtractResumeBody {
  fileBase64: string;
  mimeType: string;
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string };
  const rawMessage = errorObj?.message || "Unexpected Gemini API error.";
  const status =
    typeof errorObj?.status === "number" && errorObj.status >= 400 ? errorObj.status : 500;

  if (rawMessage.includes("API_KEY_INVALID") || status === 403) {
    return {
      status: 403,
      message: "Gemini API key is missing or invalid. Check Settings > Secrets.",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message: "Rate limit reached. Wait a moment and try again.",
    };
  }
  return { status, message: rawMessage };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.get("/api/providers-status", (_req, res) => {
    res.json({
      gemini: Boolean(process.env.GEMINI_API_KEY),
      gateway: Boolean(process.env.GATEWAY_API_KEY && process.env.GATEWAY_BASE_URL),
      gatewayBaseUrl: process.env.GATEWAY_BASE_URL || "",
      gatewayAuthScheme:
        process.env.GATEWAY_AUTH_SCHEME === "x-api-key" ? "x-api-key" : "bearer",
      gatewayModel: process.env.GATEWAY_MODEL || "",
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
      openrouter: Boolean(process.env.OPENROUTER_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
    });
  });

  function validateExternalBaseUrl(rawUrl: string): URL {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new Error("Invalid Gateway Base URL. Include https:// (e.g. https://freemodel.in/v1).");
    }
    if (parsed.protocol !== "https:") {
      throw new Error("Gateway Base URL must use https://.");
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      throw new Error("Private/local hostnames cannot be proxied from the cloud web server. Use the Desktop App for local models.");
    }
    return parsed;
  }

  function resolveProviderConnection(cfg?: ProviderConnectionConfig): {
    provider: ExternalProviderId;
    baseUrl: string;
    token: string;
    authScheme: "bearer" | "x-api-key";
    protocol: "openai" | "anthropic";
    model: string;
    customHeaders: Record<string, string>;
  } {
    const provider: ExternalProviderId =
      cfg?.provider &&
      ["gemini", "gateway", "anthropic", "openrouter", "openai", "groq"].includes(cfg.provider)
        ? cfg.provider
        : "gemini";

    const cleanCustomHeaders: Record<string, string> = {};
    if (cfg?.customHeaders && typeof cfg.customHeaders === "object") {
      for (const [k, v] of Object.entries(cfg.customHeaders)) {
        const hk = String(k || "").trim();
        const hv = String(v || "").trim();
        if (hk && hv && !/^(host|content-length|connection)$/i.test(hk)) {
          cleanCustomHeaders[hk] = hv;
        }
      }
    }

    if (provider === "gemini") {
      return {
        provider: "gemini",
        baseUrl: "",
        token: process.env.GEMINI_API_KEY || "",
        authScheme: "bearer",
        protocol: "openai",
        model: cfg?.model?.trim() || "gemini-4-hydrogen",
        customHeaders: cleanCustomHeaders,
      };
    }

    const defaultUrls: Record<Exclude<ExternalProviderId, "gemini">, string> = {
      gateway: process.env.GATEWAY_BASE_URL || "https://freemodel.in/v1",
      anthropic: "https://api.anthropic.com/v1",
      openrouter: "https://openrouter.ai/api/v1",
      openai: "https://api.openai.com/v1",
      groq: "https://api.groq.com/openai/v1",
    };

    const defaultModels: Record<Exclude<ExternalProviderId, "gemini">, string> = {
      gateway: process.env.GATEWAY_MODEL || "claude-sonnet-4-5",
      anthropic: "claude-sonnet-4-5",
      openrouter: "anthropic/claude-sonnet-4.5",
      openai: "gpt-4o-mini",
      groq: "llama-3.3-70b-versatile",
    };

    const envKeys: Record<Exclude<ExternalProviderId, "gemini">, string> = {
      gateway: process.env.GATEWAY_API_KEY || "",
      anthropic: process.env.ANTHROPIC_API_KEY || "",
      openrouter: process.env.OPENROUTER_API_KEY || "",
      openai: process.env.OPENAI_API_KEY || "",
      groq: process.env.GROQ_API_KEY || "",
    };

    const rawBaseUrl = (cfg?.baseUrl || "").trim() || defaultUrls[provider];
    const validatedUrl = validateExternalBaseUrl(rawBaseUrl);
    const token = (cfg?.token || "").trim() || envKeys[provider];
    const authScheme: "bearer" | "x-api-key" =
      cfg?.authScheme === "x-api-key" ||
      (provider === "anthropic" && cfg?.authScheme !== "bearer")
        ? "x-api-key"
        : "bearer";
    const protocol: "openai" | "anthropic" =
      cfg?.protocol === "anthropic" ||
      (cfg?.protocol !== "openai" && provider === "anthropic")
        ? "anthropic"
        : "openai";

    return {
      provider,
      baseUrl: validatedUrl.toString().replace(/\/+$/, ""),
      token,
      authScheme,
      protocol,
      model: (cfg?.model || "").trim() || defaultModels[provider],
      customHeaders: cleanCustomHeaders,
    };
  }

  function buildAuthHeaders(
    authScheme: "bearer" | "x-api-key",
    token: string,
    protocol: "openai" | "anthropic",
    provider: ExternalProviderId,
    customHeaders: Record<string, string>
  ): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...customHeaders,
    };
    if (token) {
      if (authScheme === "x-api-key") {
        headers["x-api-key"] = token;
      } else {
        headers["Authorization"] = `Bearer ${token}`;
      }
    }
    if (protocol === "anthropic" && !headers["anthropic-version"]) {
      headers["anthropic-version"] = "2023-06-01";
    }
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = process.env.APP_URL || "https://rockyai.app";
      headers["X-Title"] = "RockyAI-Meeting companion";
    }
    return headers;
  }

  function parseGatewayErrText(status: number, raw: string): string {
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
      const msg =
        (typeof parsed.error === "object" && parsed.error?.message) ||
        (typeof parsed.error === "string" && parsed.error) ||
        parsed.message;
      if (msg) return `${msg} (HTTP ${status})`;
    } catch {
      // Ignore parse error
    }
    return raw ? `${raw.slice(0, 220)} (HTTP ${status})` : `Gateway returned HTTP ${status}`;
  }

  async function streamOpenAICompatible(opts: {
    baseUrl: string;
    token: string;
    authScheme: "bearer" | "x-api-key";
    provider: ExternalProviderId;
    model: string;
    systemInstruction: string;
    promptText: string;
    imageBase64?: string;
    imageMimeType?: string;
    customHeaders: Record<string, string>;
    onChunk: (text: string) => void;
  }): Promise<boolean> {
    const endpoint = opts.baseUrl.endsWith("/chat/completions")
      ? opts.baseUrl
      : `${opts.baseUrl}/chat/completions`;
    const userContent =
      opts.imageBase64 && opts.imageMimeType
        ? [
            { type: "text", text: opts.promptText },
            {
              type: "image_url",
              image_url: { url: `data:${opts.imageMimeType};base64,${opts.imageBase64}` },
            },
          ]
        : opts.promptText;

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: buildAuthHeaders(
        opts.authScheme,
        opts.token,
        "openai",
        opts.provider,
        opts.customHeaders
      ),
      body: JSON.stringify({
        model: opts.model,
        stream: true,
        messages: [
          { role: "system", content: opts.systemInstruction },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!resp.ok || !resp.body) {
      const raw = await resp.text().catch(() => "");
      throw new Error(parseGatewayErrText(resp.status, raw));
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let streamed = false;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(dataStr) as {
            choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
            error?: { message?: string };
          };
          if (parsed.error?.message) {
            throw new Error(parsed.error.message);
          }
          const delta =
            parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content;
          if (typeof delta === "string" && delta) {
            streamed = true;
            opts.onChunk(delta);
          }
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message && !dataStr.startsWith("{")) {
            // ignore non-JSON SSE keepalives
          } else if (parseErr instanceof Error && dataStr.includes('"error"')) {
            throw parseErr;
          }
        }
      }
    }
    return streamed;
  }

  async function streamAnthropicCompatible(opts: {
    baseUrl: string;
    token: string;
    authScheme: "bearer" | "x-api-key";
    provider: ExternalProviderId;
    model: string;
    systemInstruction: string;
    promptText: string;
    imageBase64?: string;
    imageMimeType?: string;
    customHeaders: Record<string, string>;
    onChunk: (text: string) => void;
  }): Promise<boolean> {
    const cleanBase = opts.baseUrl.replace(/\/+$/, "");
    const endpoint = cleanBase.endsWith("/messages")
      ? cleanBase
      : cleanBase.endsWith("/v1")
        ? `${cleanBase}/messages`
        : `${cleanBase}/v1/messages`;

    const userContent =
      opts.imageBase64 && opts.imageMimeType
        ? [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: opts.imageMimeType,
                data: opts.imageBase64,
              },
            },
            { type: "text", text: opts.promptText },
          ]
        : opts.promptText;

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: buildAuthHeaders(
        opts.authScheme,
        opts.token,
        "anthropic",
        opts.provider,
        opts.customHeaders
      ),
      body: JSON.stringify({
        model: opts.model,
        max_tokens: 1024,
        stream: true,
        system: opts.systemInstruction,
        messages: [{ role: "user", content: userContent }],
      }),
    });

    if (!resp.ok || !resp.body) {
      const raw = await resp.text().catch(() => "");
      throw new Error(parseGatewayErrText(resp.status, raw));
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let streamed = false;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(dataStr) as {
            type?: string;
            delta?: { text?: string };
            error?: { message?: string };
          };
          if (parsed.type === "error" && parsed.error?.message) {
            throw new Error(parsed.error.message);
          }
          if (parsed.type === "content_block_delta" && parsed.delta?.text) {
            streamed = true;
            opts.onChunk(parsed.delta.text);
          }
        } catch (parseErr) {
          if (parseErr instanceof Error && dataStr.includes('"type":"error"')) {
            throw parseErr;
          }
        }
      }
    }
    return streamed;
  }

  // Test Gateway / 3rd-party developer connection & discover available models
  app.post("/api/test-gateway", async (req, res) => {
    const start = Date.now();
    try {
      const body = req.body as ProviderConnectionConfig;
      const conn = resolveProviderConnection(body);
      if (conn.provider === "gemini") {
        if (!conn.token) {
          res.status(400).json({ ok: false, error: "Built-in Gemini API key is not configured on the server." });
          return;
        }
        res.json({
          ok: true,
          latencyMs: Date.now() - start,
          models: ["gemini-4-hydrogen", "gemini-3.5-flash-lite"],
          message: "Built-in Gemini server proxy is connected and ready.",
        });
        return;
      }

      if (!conn.token) {
        res.status(400).json({
          ok: false,
          error: "Gateway credential is empty. Enter a Gateway API key or configure it in server Secrets.",
        });
        return;
      }

      const headers = buildAuthHeaders(
        conn.authScheme,
        conn.token,
        conn.protocol,
        conn.provider,
        conn.customHeaders
      );

      // 1. Try listing models (/models) which OpenAI-compatible gateways like freemodel.in/v1 & OpenRouter support
      const modelsUrl = conn.baseUrl.endsWith("/models")
        ? conn.baseUrl
        : `${conn.baseUrl}/models`;
      let discoveredModels: string[] = [];
      let modelsOk = false;

      try {
        const mResp = await fetch(modelsUrl, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(8000),
        });
        if (mResp.ok) {
          const mJson = (await mResp.json()) as {
            data?: Array<{ id?: string }>;
            models?: Array<{ id?: string; name?: string }>;
          };
          if (Array.isArray(mJson.data)) {
            discoveredModels = mJson.data
              .map((m) => m?.id || "")
              .filter(Boolean)
              .slice(0, 60);
          } else if (Array.isArray(mJson.models)) {
            discoveredModels = mJson.models
              .map((m) => m?.id || m?.name || "")
              .filter(Boolean)
              .slice(0, 60);
          }
          modelsOk = true;
        }
      } catch {
        // Some gateways only expose /chat/completions or /messages without GET /models
      }

      // 2. If a model ID is specified (or /models didn't work), verify actual completion endpoint
      const testModel = conn.model || discoveredModels[0] || "claude-sonnet-4-5";
      if (conn.protocol === "anthropic") {
        const cleanBase = conn.baseUrl.replace(/\/+$/, "");
        const endpoint = cleanBase.endsWith("/messages")
          ? cleanBase
          : cleanBase.endsWith("/v1")
            ? `${cleanBase}/messages`
            : `${cleanBase}/v1/messages`;
        const pResp = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({
            model: testModel,
            max_tokens: 12,
            messages: [{ role: "user", content: "Reply with OK." }],
          }),
        });
        if (!pResp.ok) {
          const raw = await pResp.text().catch(() => "");
          if (!modelsOk) {
            res.status(pResp.status >= 400 ? pResp.status : 400).json({
              ok: false,
              error: parseGatewayErrText(pResp.status, raw),
            });
            return;
          }
        }
      } else {
        const endpoint = conn.baseUrl.endsWith("/chat/completions")
          ? conn.baseUrl
          : `${conn.baseUrl}/chat/completions`;
        const pResp = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({
            model: testModel,
            max_tokens: 12,
            messages: [{ role: "user", content: "Reply with OK." }],
          }),
        });
        if (!pResp.ok) {
          const raw = await pResp.text().catch(() => "");
          if (!modelsOk) {
            res.status(pResp.status >= 400 ? pResp.status : 400).json({
              ok: false,
              error: parseGatewayErrText(pResp.status, raw),
            });
            return;
          }
        }
      }

      res.json({
        ok: true,
        latencyMs: Date.now() - start,
        models: discoveredModels,
        message: discoveredModels.length
          ? `Connected (${Date.now() - start}ms) · Found ${discoveredModels.length} models.`
          : `Connected to gateway (${Date.now() - start}ms) with model ${testModel}.`,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Gateway connection test failed.",
      });
    }
  });

  // Ultra-low-latency Server-Sent Events streaming answer endpoint
  app.post("/api/answer-stream", async (req, res) => {
    const body = req.body as AnswerStreamBody;
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    const hasImage = Boolean(body?.imageBase64 && body?.imageMimeType);

    if (!question && !hasImage) {
      res.status(400).json({ error: "A spoken question or screenshot is required." });
      return;
    }

    let resolvedConn: ReturnType<typeof resolveProviderConnection>;
    try {
      resolvedConn = resolveProviderConnection(body.providerConfig);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid provider config." });
      return;
    }

    if (resolvedConn.provider === "gemini" && !process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured. Check Settings > Secrets or configure a Gateway provider.",
      });
      return;
    }
    if (resolvedConn.provider !== "gemini" && !resolvedConn.token) {
      res.status(400).json({
        error: `Missing Gateway / API credential for ${resolvedConn.provider}. Open AI Model Settings to enter it or set it in Secrets.`,
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.socket?.setNoDelay(true);
    res.flushHeaders?.();

    const sendEvent = (event: string, payload: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const recentContext = Array.isArray(body.recentTranscript)
        ? body.recentTranscript
            .slice(-8)
            .map((t) => `${t.speaker}: ${t.text}`)
            .join("\n")
        : "";

      const personalContext = body.contextNotes?.trim()
        ? `APPLIED INTERVIEW BRIEFING (Candidate Resume, Target Company, Insights & Resume Skill Gaps):\n${body.contextNotes.trim().slice(0, 9500)}`
        : "";

      const personaName = typeof body.personaName === "string" ? body.personaName.trim() : "";
      const personaPrompt =
        typeof body.personaPrompt === "string" ? body.personaPrompt.trim().slice(0, 2500) : "";
      const customSystemPrompt =
        typeof body.customSystemPrompt === "string"
          ? body.customSystemPrompt.trim().slice(0, 2500)
          : "";

      const systemInstruction = [
        "You are a fast live interview & meeting copilot. Interviewers (sometimes 2–3 panelists on the same call) may speak Indian English, Hindi, or Hinglish, and voice-to-text may have minor phonetic errors—infer the intended question accurately.",
        personaPrompt
          ? `ACTIVE PERSONA (${personaName || "Custom"}):\n${personaPrompt}`
          : "",
        customSystemPrompt
          ? `USER CUSTOM SYSTEM INSTRUCTIONS (always prioritize these rules & style):\n${customSystemPrompt}`
          : "",
        "If an APPLIED INTERVIEW BRIEFING is provided, you MUST actively use it on every answer:",
        "1. Anchor answers in the candidate's REAL projects, tools, companies, and metrics from their Resume (speak in first person 'I').",
        "2. Tailor examples, architecture trade-offs, and language to the Target Company and Company Insights.",
        "3. If an interviewer asks about any listed Skill Gap from the resume, address it honestly and confidently using the gap-positioning guidance and transferable experience from the resume—never fabricate fake credentials.",
        "Use the Recent conversation (multiple Interviewers + You's previous answers) so follow-up answers stay consistent across all panelists.",
        "Answer in clear, natural English (or Hinglish/Hindi only if the question is purely in Hindi).",
        personaPrompt || customSystemPrompt
          ? "Follow the ACTIVE PERSONA and USER CUSTOM SYSTEM INSTRUCTIONS for tone, depth, and formatting; if unspecified, keep answers concise (under 90 words unless writing code) starting with 1–2 direct spoken sentences followed by 2–3 short bullets."
          : "Be ultra-fast and brief (under 85 words unless writing code):\n- Start immediately with 1–2 direct first-person sentences the user can say aloud right now. No greetings or filler.\n- Follow with 2–3 short bullet points (each under 14 words, starting with '- ').",
        "- For coding screenshots, give a 1-sentence approach, Big-O complexity, and clean code.",
      ]
        .filter(Boolean)
        .join("\n");

      const screenTaskText = hasImage
        ? question && question !== "Live screen capture" && question !== "Pasted screen capture"
          ? `Read the attached screen capture and answer: ${question}`
          : "Read all visible questions, coding problems, slides, prompts, or diagrams on this screen capture carefully and provide the direct answer/solution immediately."
        : question
          ? `Interviewer asked: ${question}`
          : "Solve or answer what is shown on this screenshot.";

      const promptText = [
        personalContext,
        recentContext ? `Recent conversation:\n${recentContext}` : "",
        screenTaskText,
      ]
        .filter(Boolean)
        .join("\n\n");

      const contents = hasImage
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: (body.imageMimeType || "image/png").split(";")[0].trim(),
                  data: body.imageBase64 as string,
                },
              },
              { text: promptText },
            ],
          }
        : promptText;

      const primaryChoice =
        body.preferredModel === "gemini-3.5-flash-lite"
          ? "gemini-3.5-flash-lite"
          : "gemini-4-hydrogen";
      const allowFallback = body.fallbackMode !== "off";

      const cleanImgMime = hasImage
        ? (body.imageMimeType || "image/png").split(";")[0].trim()
        : "";

      const depth =
        body.thinkingDepth === "medium"
          ? "medium"
          : body.thinkingDepth === "minimal"
            ? "minimal"
            : "low";

      let streamedAny = false;
      let lastErr: unknown = null;

      type RouteStep =
        | { kind: "external"; conn: ReturnType<typeof resolveProviderConnection> }
        | { kind: "gemini"; modelId: "gemini-4-hydrogen" | "gemini-3.5-flash-lite" };

      const routeChain: RouteStep[] = [];
      if (resolvedConn.provider !== "gemini") {
        routeChain.push({ kind: "external", conn: resolvedConn });
        if (allowFallback && process.env.GEMINI_API_KEY) {
          routeChain.push({ kind: "gemini", modelId: "gemini-3.5-flash-lite" });
        }
      } else {
        routeChain.push({ kind: "gemini", modelId: primaryChoice });
        if (allowFallback) {
          routeChain.push({
            kind: "gemini",
            modelId:
              primaryChoice === "gemini-4-hydrogen"
                ? "gemini-3.5-flash-lite"
                : "gemini-4-hydrogen",
          });
        }
      }

      for (const step of routeChain) {
        try {
          if (step.kind === "external") {
            sendEvent("meta", {
              model: `${step.conn.provider}:${step.conn.model}`,
            });
            const extStreamed =
              step.conn.protocol === "anthropic"
                ? await streamAnthropicCompatible({
                    baseUrl: step.conn.baseUrl,
                    token: step.conn.token,
                    authScheme: step.conn.authScheme,
                    provider: step.conn.provider,
                    model: step.conn.model,
                    systemInstruction,
                    promptText,
                    imageBase64: hasImage ? body.imageBase64 : undefined,
                    imageMimeType: cleanImgMime || undefined,
                    customHeaders: step.conn.customHeaders,
                    onChunk: (text) => {
                      streamedAny = true;
                      sendEvent("chunk", { text });
                    },
                  })
                : await streamOpenAICompatible({
                    baseUrl: step.conn.baseUrl,
                    token: step.conn.token,
                    authScheme: step.conn.authScheme,
                    provider: step.conn.provider,
                    model: step.conn.model,
                    systemInstruction,
                    promptText,
                    imageBase64: hasImage ? body.imageBase64 : undefined,
                    imageMimeType: cleanImgMime || undefined,
                    customHeaders: step.conn.customHeaders,
                    onChunk: (text) => {
                      streamedAny = true;
                      sendEvent("chunk", { text });
                    },
                  });
            if (!extStreamed) {
              throw new Error(`${step.conn.provider} returned an empty stream.`);
            }
          } else if (step.modelId === "gemini-4-hydrogen") {
            sendEvent("meta", { model: "gemini-4-hydrogen" });
            const inputPayload = hasImage
              ? [
                  {
                    type: "image" as const,
                    mime_type: cleanImgMime,
                    data: body.imageBase64 as string,
                  },
                  { type: "text" as const, text: promptText },
                ]
              : promptText;

            const h2Depth = depth === "minimal" ? "low" : depth;
            const controller = allowFallback ? new AbortController() : null;
            const stallTimer = controller
              ? setTimeout(() => {
                  if (!streamedAny) controller.abort();
                }, 8000)
              : null;
            try {
              const interactionStream = await ai.interactions.create(
                {
                  model: "gemini-4-hydrogen",
                  input: inputPayload,
                  system_instruction: systemInstruction,
                  generation_config: { thinking_level: h2Depth },
                  stream: true,
                  store: false,
                },
                controller ? { signal: controller.signal } : undefined
              );
              for await (const event of interactionStream) {
                const evAny = event as unknown as {
                  event_type?: string;
                  delta?: { type?: string; text?: string };
                  error?: { message?: string };
                };
                if (evAny.event_type === "error") {
                  throw new Error(evAny.error?.message || "gemini-4-hydrogen returned a stream error.");
                }
                if (
                  evAny.event_type === "step.delta" &&
                  evAny.delta?.type === "text" &&
                  evAny.delta.text
                ) {
                  if (!streamedAny && stallTimer) clearTimeout(stallTimer);
                  streamedAny = true;
                  sendEvent("chunk", { text: evAny.delta.text });
                }
              }
              if (!streamedAny) {
                throw new Error("gemini-4-hydrogen returned an empty stream.");
              }
            } finally {
              if (stallTimer) clearTimeout(stallTimer);
            }
          } else {
            sendEvent("meta", { model: "gemini-3.5-flash-lite" });
            const liteThinking =
              depth === "medium"
                ? ThinkingLevel.MEDIUM
                : depth === "low"
                  ? ThinkingLevel.LOW
                  : ThinkingLevel.MINIMAL;
            const stream = await ai.models.generateContentStream({
              model: "gemini-3.5-flash-lite",
              contents,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: liteThinking },
              },
            });
            for await (const chunk of stream) {
              const text = chunk.text;
              if (text) {
                streamedAny = true;
                sendEvent("chunk", { text });
              }
            }
            if (!streamedAny) {
              throw new Error("gemini-3.5-flash-lite returned an empty stream.");
            }
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (!streamedAny && allowFallback) {
            continue;
          }
          throw err;
        }
      }

      if (lastErr) {
        throw lastErr;
      }

      sendEvent("done", { ok: true });
      res.end();
    } catch (err) {
      const { message } = extractGeminiError(err);
      sendEvent("error", { error: message });
      res.end();
    }
  });

  // Per-model rate-limit cooldowns (ms epoch) so continuous calls skip 429-throttled models immediately
  const transcribeCooldownUntil: Record<string, number> = {};

  function cleanTranscriptOutput(raw: string): string {
    const trimmed = raw
      .replace(/^\s*\[?\d{1,2}:\d{2}(?::\d{2})?(?:\s*[-–]\s*\d{1,2}:\d{2}(?::\d{2})?)?\]?\s*$/gm, "")
      .trim();
    if (!trimmed) return "";
    // Filter out common silence / noise placeholder strings returned by audio models
    if (
      /^[\[\(]?\s*(silence|silent|no speech|no audio|inaudible|background noise|music|applause|blank_audio|none|n\/a|\.+|\-+)\s*[\]\)]?\.?$/i.test(
        trimmed
      )
    ) {
      return "";
    }
    return trimmed;
  }

  // Fast multilingual audio transcription tuned for Indian English, Hindi, Hinglish & multi-speaker calls
  app.post("/api/transcribe", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "GEMINI_API_KEY is not configured. Check Settings > Secrets.",
        });
        return;
      }

      const body = req.body as TranscribeBody;
      if (!body?.audioBase64 || !body?.mimeType) {
        res.status(400).json({ error: "audioBase64 and mimeType are required." });
        return;
      }

      const cleanMime = body.mimeType.split(";")[0].trim() || "audio/wav";

      const langHint =
        body.language === "hi-IN"
          ? "Primary language: Hindi / Hinglish (Indian speakers)."
          : body.language === "en-US"
            ? "Primary language: English (US)."
            : "Primary language: Indian English (with possible Hindi/Hinglish code-switching).";

      const transcribePrompt = `${langHint} Transcribe EVERY spoken word in this audio verbatim from start to finish. Do not skip, omit, shorten, or summarize any words. If 2 or more distinct people speak in this clip, put each speaker's turn on a separate line prefixed with "Speaker 1:", "Speaker 2:", "Speaker 3:", etc. (keep the same number for the same voice in this clip). If only one person speaks, return the transcript directly without a prefix. Preserve technical English terms accurately, write Hindi words in clear Latin/Hinglish or Devanagari as spoken, and end questions with a question mark. If completely silent or background noise only, return an empty string with no commentary.`;

      const audioContents = {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: body.audioBase64,
            },
          },
          { text: transcribePrompt },
        ],
      };

      // High-RPM live-chunk order: flash-lite -> gemini-4-hydrogen -> gemini-3.5-transcribe
      const candidates: Array<{
        id: string;
        run: () => Promise<string>;
      }> = [
        {
          id: "gemini-3.5-flash-lite",
          run: async () => {
            const r = await ai.models.generateContent({
              model: "gemini-3.5-flash-lite",
              contents: audioContents,
              config: {
                temperature: 0,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            });
            return r.text ?? "";
          },
        },
        {
          id: "gemini-4-hydrogen",
          run: async () => {
            const interaction = await ai.interactions.create({
              model: "gemini-4-hydrogen",
              input: [
                {
                  type: "audio",
                  mime_type: cleanMime,
                  data: body.audioBase64,
                },
                {
                  type: "text",
                  text: transcribePrompt,
                },
              ],
              generation_config: { thinking_level: "low" },
              store: false,
            });
            return interaction.output_text ?? "";
          },
        },
        {
          id: "gemini-3.5-transcribe",
          run: async () => {
            const r = await transcribeAi.models.generateContent({
              model: "gemini-3.5-transcribe",
              contents: audioContents,
              config: { temperature: 0 },
            });
            return r.text ?? "";
          },
        },
      ];

      const now = Date.now();
      const activeList = candidates.filter((c) => (transcribeCooldownUntil[c.id] || 0) <= now);
      const tryList = activeList.length > 0 ? activeList : candidates;

      let lastErr: unknown = null;
      let rawText = "";
      let succeeded = false;

      for (const candidate of tryList) {
        try {
          rawText = await candidate.run();
          succeeded = true;
          break;
        } catch (err) {
          lastErr = err;
          const info = extractGeminiError(err);
          if (info.status === 429) {
            transcribeCooldownUntil[candidate.id] = Date.now() + 65000;
            continue;
          }
          if (info.status === 404 || info.status >= 500) {
            continue;
          }
          throw err;
        }
      }

      if (!succeeded && lastErr) {
        throw lastErr;
      }

      res.json({ text: cleanTranscriptOutput(rawText) });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Optional PDF/image resume text extraction for the Context drawer
  app.post("/api/extract-resume", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "GEMINI_API_KEY is not configured. Check Settings > Secrets.",
        });
        return;
      }

      const body = req.body as ExtractResumeBody;
      if (!body?.fileBase64 || !body?.mimeType) {
        res.status(400).json({ error: "fileBase64 and mimeType are required." });
        return;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: body.mimeType.split(";")[0].trim(),
                data: body.fileBase64,
              },
            },
            {
              text: "Extract this resume into concise plain text preserving job titles, companies, skills, projects, and metrics. Return only the extracted resume.",
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });

      res.json({ text: (response.text ?? "").trim() });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Tailor resume to a Job Description + generate company suggestions & interview insights
  app.post("/api/tailor-resume", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "GEMINI_API_KEY is not configured. Check Settings > Secrets.",
        });
        return;
      }

      const body = req.body as {
        resumeText?: string;
        jobDescription?: string;
        companyName?: string;
      };
      const resumeText = typeof body?.resumeText === "string" ? body.resumeText.trim() : "";
      const jobDescription = typeof body?.jobDescription === "string" ? body.jobDescription.trim() : "";
      const companyName = typeof body?.companyName === "string" ? body.companyName.trim() : "";

      if (!resumeText || !jobDescription) {
        res.status(400).json({
          error: "Both your resume and a job description are required.",
        });
        return;
      }

      const schema = {
        type: "object",
        properties: {
          companyName: { type: "string", description: "Detected or provided company name." },
          roleTitle: { type: "string", description: "Target role title from the job description." },
          tailoredResume: {
            type: "string",
            description:
              "Complete rewritten, ATS-friendly resume in clean plain text / markdown headings aligned with the job description without fabricating employers, degrees, or dates.",
          },
          keyChanges: {
            type: "array",
            items: { type: "string" },
            description: "5 to 7 concrete resume improvements and JD keywords incorporated.",
          },
          missingSkills: {
            type: "array",
            items: { type: "string" },
            description: "Key JD requirements missing or weak in the resume with brief advice on how to address them.",
          },
          companyInsights: {
            type: "string",
            description:
              "Actionable company and role insights: business focus, team priorities, engineering/product culture signals from the JD, and what interviewers will screen hardest for.",
          },
          likelyQuestions: {
            type: "array",
            items: { type: "string" },
            description: "5 to 6 high-probability interview questions tailored to this candidate and JD.",
          },
          questionsToAsk: {
            type: "array",
            items: { type: "string" },
            description: "4 smart, specific questions the candidate should ask the interviewer about the company and role.",
          },
        },
        required: [
          "companyName",
          "roleTitle",
          "tailoredResume",
          "keyChanges",
          "missingSkills",
          "companyInsights",
          "likelyQuestions",
          "questionsToAsk",
        ],
      };

      const systemInstruction =
        "You are an executive career coach and technical hiring manager. Rewrite the candidate's resume to align strongly with the Job Description while remaining 100% truthful (never invent fake employers, degrees, certifications, or employment dates; reframe real accomplishments, mirror JD terminology, sharpen impact bullets, and optimize ATS keywords). Also provide deep, practical company insights, interview focus areas, likely interview questions, and smart questions to ask.";

      const promptInput = [
        companyName ? `Target Company: ${companyName}` : "",
        `JOB DESCRIPTION:\n${jobDescription.slice(0, 8000)}`,
        `CANDIDATE RESUME:\n${resumeText.slice(0, 10000)}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      let rawJson = "";
      try {
        const interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: promptInput,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          store: false,
        });
        rawJson = (interaction.output_text ?? "").trim();
      } catch (firstErr) {
        const info = extractGeminiError(firstErr);
        if (info.status !== 429 && info.status !== 404) throw firstErr;
        const fallback = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: promptInput,
          system_instruction: systemInstruction,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          store: false,
        });
        rawJson = (fallback.output_text ?? "").trim();
      }

      const cleaned = rawJson.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleaned);
      res.json(parsed);
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("/{*splat}", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RockyAI-Meeting companion server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
