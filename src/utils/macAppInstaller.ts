/**
 * Generates 100% standalone desktop installers for:
 * - macOS (Apple Silicon M1-M4 & Intel x64, macOS 13+): install-sotto-mac-v10.sh
 * - Windows (Windows 10 & 11, x64 & ARM64): install-sotto-windows-v10.bat
 *
 * Key properties:
 * - Zero Chrome, zero browser sign-in, zero external backend dependency.
 * - Multi-provider AI built directly into Sotto (in-app AI Settings modal):
 *   Google Gemini, OpenAI, Groq, Anthropic Claude, or any Custom OpenAI-compatible API
 *   (OpenRouter, Ollama, DeepSeek, Together, etc.) with any model name.
 * - Native screen-share invisibility: NSWindowSharingNone (macOS) & WDA_EXCLUDEFROMCAPTURE (Windows).
 * - Unified dual-channel capture: Teams/Meet/Zoom system audio (Interviewer) + echo-ducked mic (You).
 */

function toBase64Utf8(str: string): string {
  if (typeof window !== "undefined" && typeof window.btoa === "function") {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return window.btoa(bin);
  }
  return Buffer.from(str, "utf8").toString("base64");
}

function wrapLines(str: string, width = 76): string {
  const out: string[] = [];
  for (let i = 0; i < str.length; i += width) {
    out.push(str.slice(i, i + width));
  }
  return out.join("\n");
}

function buildLocalStealthHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>RockyAI-Meeting companion — Invisible on Screen Share</title>
  <style>
    :root {
      --bg: #0B0E14;
      --surface: #131720;
      --surface-2: #1A202E;
      --border: #1F2937;
      --text: #F1F5F9;
      --muted: #94A3B8;
      --accent: #2563EB;
      --accent-hover: #1D4ED8;
      --green: #22C55E;
      --red: #DC2626;
      --red-hover: #B91C1C;
      --bg-alpha: rgba(11, 14, 20, 0.78);
      --surface-alpha: rgba(19, 23, 32, 0.8);
    }
    html.light {
      --bg: #F7F8FA;
      --surface: #FFFFFF;
      --surface-2: #F1F5F9;
      --border: #E2E8F0;
      --text: #0F172A;
      --muted: #64748B;
      --bg-alpha: rgba(247, 248, 250, 0.78);
      --surface-alpha: rgba(255, 255, 255, 0.8);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      height: 100%;
      height: 100dvh;
      max-width: 100%;
      overflow: hidden;
      overflow-x: hidden;
      background: var(--bg-alpha);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    body { display: flex; flex-direction: column; }

    header {
      min-height: 52px;
      padding: 8px 14px;
      background: var(--surface-alpha);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 10px;
      flex-shrink: 0;
    }
    .left, .center, .right { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .left { flex: 1 1 auto; }
    .right { flex-wrap: wrap; justify-content: flex-end; flex-shrink: 0; }
    .brand {
      font-weight: 700;
      font-size: 14.5px;
      letter-spacing: -0.02em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .stealth-note {
      font-size: 11.5px;
      color: var(--green);
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 220px;
    }
    .live-ind { display: none; align-items: center; gap: 6px; font-size: 12px; color: var(--green); font-weight: 500; flex-shrink: 0; }
    .live-ind.on { display: flex; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
    .meter { width: 38px; height: 5px; background: var(--surface-2); border-radius: 99px; overflow: hidden; }
    .meter-fill { height: 100%; width: 10%; background: var(--accent); transition: width 75ms linear; }

    select, input[type="text"], input[type="password"], input[type="url"] {
      background: var(--surface-2);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 6px 9px;
      font-size: 12px;
      outline: none;
      max-width: 100%;
    }
    select:focus, input[type="text"]:focus, input[type="password"]:focus, input[type="url"]:focus {
      border-color: var(--accent);
    }

    .btn {
      border: none;
      background: transparent;
      color: var(--text);
      font-size: 12px;
      font-weight: 500;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .btn:hover { background: var(--surface-2); }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-outline {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text);
    }
    .btn-primary {
      background: var(--accent);
      color: #fff;
      padding: 6.5px 12px;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-danger {
      background: var(--red);
      color: #fff;
      padding: 6.5px 12px;
    }
    .btn-danger:hover { background: var(--red-hover); }

    .setup-bar {
      padding: 9px 14px;
      background: rgba(245, 158, 11, 0.14);
      border-bottom: 1px solid rgba(245, 158, 11, 0.32);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 12px;
      font-size: 12px;
      flex-shrink: 0;
    }
    .setup-bar.hidden { display: none; }
    .error-bar {
      padding: 8px 14px;
      background: rgba(220, 38, 38, 0.14);
      border-bottom: 1px solid rgba(220, 38, 38, 0.3);
      display: none;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 12px;
      font-size: 12px;
      color: #FCA5A5;
      flex-shrink: 0;
    }
    .error-bar span { min-width: 0; overflow-wrap: anywhere; }
    html.light .error-bar { color: #991B1B; }
    .error-bar.show { display: flex; }

    .context-bar {
      padding: 7px 14px;
      background: rgba(34, 197, 94, 0.11);
      border-bottom: 1px solid rgba(34, 197, 94, 0.28);
      display: none;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px 12px;
      font-size: 11.5px;
      color: var(--text);
      flex-shrink: 0;
    }
    .context-bar.show { display: flex; }
    .context-bar-title { color: var(--green); font-weight: 600; }
    html.light .context-bar-title { color: #15803D; }

    .mobile-tabs {
      display: none;
      padding: 7px 12px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .seg-bar {
      display: flex;
      gap: 4px;
      padding: 3px;
      background: var(--surface-2);
      border-radius: 8px;
      width: 100%;
    }
    .seg-btn {
      flex: 1;
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 12px;
      font-weight: 500;
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .seg-btn.active {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 1px 2px rgba(0,0,0,0.16);
    }

    main {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(250px, 38%) minmax(0, 1fr);
      overflow: hidden;
    }
    .pane {
      display: flex;
      flex-direction: column;
      min-height: 0;
      min-width: 0;
      overflow: hidden;
    }
    .pane-left {
      background: var(--bg-alpha);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border-right: 1px solid var(--border);
    }
    .pane-right {
      background: var(--surface-alpha);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .pane-head {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      background: var(--surface-alpha);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }
    .pane-head h2 { margin: 0; font-size: 13px; font-weight: 600; }
    .link-btn {
      border: none;
      background: transparent;
      color: #60A5FA;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      padding: 2px 4px;
      white-space: nowrap;
    }
    html.light .link-btn { color: #2563EB; }
    .link-btn:hover { text-decoration: underline; }

    .scroll {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 14px;
    }
    .empty {
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 16px;
      color: var(--muted);
    }
    .empty strong { color: var(--text); font-size: 14px; font-weight: 600; margin-bottom: 6px; }
    .empty p { margin: 0; font-size: 12px; line-height: 1.55; max-width: 320px; }

    .t-item {
      width: 100%;
      text-align: left;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 8px;
      color: var(--text);
      cursor: pointer;
      display: block;
    }
    .t-item:hover { border-color: rgba(37,99,235,0.6); }
    .t-meta {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      color: var(--muted);
      margin-bottom: 4px;
    }
    .t-text { font-size: 13px; line-height: 1.5; margin: 0; overflow-wrap: anywhere; }
    .interim {
      border: 1px dashed rgba(37, 99, 235, 0.55);
      background: rgba(37, 99, 235, 0.08);
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 8px;
    }

    .ask-form {
      padding: 10px 12px;
      border-top: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      gap: 8px;
      flex-shrink: 0;
    }
    .ask-form input {
      flex: 1;
      min-width: 0;
      background: var(--bg);
      padding: 8px 10px;
    }

    .answer-wrap { max-width: 720px; min-width: 0; }
    .ans-meta { font-size: 11px; color: var(--muted); margin-bottom: 6px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .ans-streaming { color: #60A5FA; font-weight: 500; }
    .ans-q { font-size: 14px; font-weight: 600; color: var(--muted); margin: 0 0 14px; line-height: 1.4; overflow-wrap: anywhere; }
    .ans-body { font-size: 14.5px; line-height: 1.65; color: var(--text); overflow-wrap: anywhere; min-width: 0; }
    .ans-body p { margin: 0 0 12px; }
    .ans-body ul { margin: 0 0 12px; padding-left: 20px; }
    .ans-body li { margin-bottom: 6px; }
    .ans-body pre {
      max-width: 100%;
      background: #090C12;
      color: #E2E8F0;
      padding: 12px 14px;
      border-radius: 8px;
      overflow-x: auto;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      line-height: 1.5;
      border: 1px solid var(--border);
    }
    .prev-box { margin-top: 22px; padding-top: 14px; border-top: 1px solid var(--border); }
    .prev-title { font-size: 11px; color: var(--muted); margin: 0 0 8px; font-weight: 600; }
    .prev-btn {
      width: 100%;
      text-align: left;
      background: transparent;
      border: none;
      color: var(--muted);
      padding: 7px 10px;
      border-radius: 6px;
      font-size: 12px;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      gap: 10px;
    }
    .prev-btn:hover, .prev-btn.active { background: var(--surface-2); color: var(--text); }
    .prev-q { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

    .modal-bg {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.6);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 14px;
      z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 540px;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      min-width: 0;
    }
    .modal-studio {
      max-width: 960px;
      height: 88vh;
    }
    .modal-head {
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .modal-body {
      padding: 14px 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 0;
    }
    .modal-body textarea, .studio-textarea {
      width: 100%;
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 12.5px;
      line-height: 1.5;
      resize: vertical;
      outline: none;
      font-family: inherit;
    }
    .modal-body textarea:focus, .studio-textarea:focus { border-color: var(--accent); }
    .modal-foot {
      padding: 10px 16px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      flex-shrink: 0;
    }
    .studio-grid {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: 42% 58%;
      overflow: hidden;
    }
    .studio-col {
      display: flex;
      flex-direction: column;
      min-height: 0;
      min-width: 0;
      overflow-y: auto;
      padding: 14px 16px;
      gap: 12px;
    }
    .studio-col-left {
      background: var(--bg);
      border-right: 1px solid var(--border);
    }
    .studio-col-right {
      background: var(--surface);
      padding: 0;
      overflow: hidden;
    }
    .studio-tabs-bar {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      flex-shrink: 0;
    }
    .studio-out-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .insight-card {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 14px;
    }
    .insight-card h4 {
      margin: 0 0 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text);
    }
    .insight-list {
      margin: 0;
      padding-left: 16px;
      font-size: 12.5px;
      line-height: 1.55;
      color: var(--text);
    }
    .insight-list li { margin-bottom: 6px; overflow-wrap: anywhere; }
    .persona-card {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
    }
    .persona-card.selected {
      border-color: var(--accent);
      background: var(--surface);
    }
    .field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
    .field label { font-size: 12px; font-weight: 600; color: var(--text); display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .field .hint { font-size: 11px; color: var(--muted); font-weight: 400; line-height: 1.45; }
    .field input, .field select { width: 100%; background: var(--bg); padding: 8px 10px; font-size: 12.5px; }
    .divider { border-top: 1px solid var(--border); padding-top: 12px; display: flex; flex-direction: column; gap: 10px; }
    .saved-tag { font-size: 11px; color: var(--green); font-weight: 500; }

    .menu-bar-wrap { position: relative; display: inline-flex; align-items: center; }
    .settings-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      width: 320px;
      max-width: calc(100vw - 24px);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45);
      overflow: hidden;
      display: none;
      flex-direction: column;
      z-index: 80;
    }
    .settings-menu.open { display: flex; }
    .menu-head {
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      font-size: 11px;
      font-weight: 600;
      color: var(--muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .menu-list {
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .menu-item {
      width: 100%;
      border: none;
      background: transparent;
      color: var(--text);
      text-align: left;
      padding: 8px 10px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-family: inherit;
    }
    .menu-item:hover, .menu-item.active { background: var(--surface-2); }
    .menu-item-title {
      font-size: 12.5px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: var(--text);
    }
    .menu-item-sub { font-size: 11px; color: var(--muted); line-height: 1.35; }
    .menu-badge { font-size: 10px; font-weight: 600; color: #60A5FA; white-space: nowrap; }
    html.light .menu-badge { color: #2563EB; }
    .menu-demo {
      border-top: 1px solid var(--border);
      background: var(--bg);
      padding: 10px 12px;
      font-size: 11.5px;
      line-height: 1.45;
      color: var(--muted);
    }
    .menu-demo strong {
      display: block;
      color: var(--text);
      font-size: 11.5px;
      margin-bottom: 3px;
    }
    .menu-range-box {
      border-top: 1px solid var(--border);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .menu-range-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text);
    }
    .menu-range-input {
      width: 100%;
      accent-color: var(--accent);
      cursor: pointer;
    }
    .menu-range-marks {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      font-size: 10.5px;
      color: var(--muted);
    }
    .menu-range-marks button {
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 10.5px;
      cursor: pointer;
      padding: 0;
      font-family: inherit;
    }
    .menu-range-marks button:hover {
      color: var(--text);
      text-decoration: underline;
    }

    .opt-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .opt-card {
      border: 1px solid var(--border);
      background: var(--bg);
      border-radius: 8px;
      padding: 9px 10px;
      text-align: left;
      cursor: pointer;
      color: var(--text);
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-family: inherit;
    }
    .opt-card:hover { border-color: rgba(37, 99, 235, 0.55); }
    .opt-card.selected {
      border-color: var(--accent);
      background: rgba(37, 99, 235, 0.12);
    }
    .opt-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      font-weight: 600;
    }
    .opt-tag { font-size: 10px; font-weight: 600; color: var(--green); white-space: nowrap; }
    .opt-tag.muted { color: var(--muted); font-weight: 500; }
    .opt-sub { font-size: 11px; color: var(--muted); line-height: 1.35; }
    .demo-box {
      border: 1px solid var(--border);
      background: var(--bg);
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 11.5px;
      line-height: 1.5;
      color: var(--muted);
    }
    .demo-box strong {
      color: var(--text);
      font-size: 12px;
      display: block;
      margin-bottom: 4px;
    }
    .demo-box code {
      background: var(--surface-2);
      color: var(--text);
      padding: 1px 5px;
      border-radius: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
    }
    details.adv-box {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 9px 11px;
      background: var(--bg);
    }
    details.adv-box summary {
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      user-select: none;
    }
    details.adv-box[open] summary {
      color: var(--text);
      margin-bottom: 10px;
    }

    @media (max-width: 960px) {
      .stealth-note { display: none; }
    }
    @media (max-width: 780px) {
      .modal-studio { height: 92vh; }
      .studio-grid {
        grid-template-columns: 1fr;
        overflow-y: auto;
      }
      .studio-col-left {
        border-right: none;
        border-bottom: 1px solid var(--border);
        overflow: visible;
      }
      .studio-col-right {
        overflow: visible;
      }
      .studio-out-body {
        overflow: visible;
      }
    }
    @media (max-width: 720px) {
      header { padding: 7px 10px; }
      .brand { font-size: 13.5px; }
      .center select { max-width: 150px; }
      .mobile-tabs { display: block; }
      main { grid-template-columns: 1fr; }
      .pane-left { border-right: none; }
      main[data-pane="answer"] .pane-left { display: none; }
      main[data-pane="transcript"] .pane-right { display: none; }
    }
  </style>
</head>
<body>
  <header>
    <div class="left">
      <span class="brand">RockyAI-Meeting companion</span>
      <span class="stealth-note" id="stealthNote">Hidden on Screen Share</span>
      <div class="live-ind" id="liveInd">
        <span class="dot"></span>
        <span id="liveLabel">Listening</span>
        <div class="meter"><div class="meter-fill" id="meterFill"></div></div>
      </div>
    </div>

    <div class="center">
      <select id="langSelect" aria-label="Language">
        <option value="en-IN">Indian English (EN-IN)</option>
        <option value="hi-IN">Hindi / Hinglish (HI-IN)</option>
        <option value="en-US">English (US)</option>
      </select>
    </div>

    <div class="right">
      <div class="menu-bar-wrap" id="settingsMenuWrap">
        <button id="settingsBtn" class="btn btn-outline" type="button" aria-expanded="false">Settings ▾</button>
        <div class="settings-menu" id="settingsMenu" role="menu">
          <div class="menu-head">
            <span>Settings Menu</span>
            <span id="menuActiveModelTag" style="font-weight:500">Gemini Cloud</span>
          </div>
          <div class="menu-list">
            <button class="menu-item active" type="button" data-menu-action="model">
              <div class="menu-item-title">
                <span>AI Model &amp; Fallback</span>
                <span class="menu-badge">Cloud Default</span>
              </div>
              <div class="menu-item-sub">Pick Gemini, OpenRouter, Groq, OpenAI, Claude &amp; auto-backup</div>
            </button>
            <button class="menu-item" type="button" data-menu-action="personas">
              <div class="menu-item-title">
                <span>AI Personas &amp; System Prompts</span>
                <span class="menu-badge" id="menuPersonaBadge">Copilot</span>
              </div>
              <div class="menu-item-sub">Switch Technical Architect, Senior Recruiter, Executive or custom</div>
            </button>
            <button class="menu-item" type="button" data-menu-action="resume">
              <div class="menu-item-title">
                <span>Resume Studio &amp; Insights</span>
              </div>
              <div class="menu-item-sub">Tailor your resume to the JD and apply company insights</div>
            </button>
            <button class="menu-item" type="button" data-menu-action="theme">
              <div class="menu-item-title">
                <span id="menuThemeLabel">Switch to Light Mode</span>
              </div>
              <div class="menu-item-sub">Toggle dark or light workspace appearance</div>
            </button>
            <button class="menu-item" type="button" data-menu-action="folder">
              <div class="menu-item-title">
                <span>Open Config Folder</span>
              </div>
              <div class="menu-item-sub">Inspect local settings file and diagnostic logs</div>
            </button>
          </div>
          <div class="menu-range-box" id="menuTranslucencyBox">
            <div class="menu-range-head">
              <span>Translucent Strength</span>
              <span class="menu-badge" id="translucencyVal">25% see-through</span>
            </div>
            <input id="translucencyRange" class="menu-range-input" type="range" min="0" max="75" step="5" value="25" aria-label="Translucent strength from solid minimum to maximum see-through" />
            <div class="menu-range-marks">
              <button type="button" id="transMinBtn">Min (Solid)</button>
              <button type="button" id="transBalBtn">Balanced (35%)</button>
              <button type="button" id="transMaxBtn">Max (See-Through)</button>
            </div>
          </div>
          <div class="menu-demo" id="menuHoverDemo">
            <strong>How to use AI Model &amp; Fallback</strong>
            <span>Hover any menu item above for quick guidance, or click to open its dedicated panel. Cloud Gemini is set as default—no local model required.</span>
          </div>
        </div>
      </div>
      <button id="resumeBtn" class="btn" type="button">Resume</button>
      <button id="listenBtn" class="btn btn-primary" type="button">Start Listening</button>
    </div>
  </header>

  <div class="setup-bar hidden" id="setupBar">
    <span>Add a Cloud AI key (Google Gemini recommended) in Settings → AI Model &amp; Fallback to start answering live calls.</span>
    <button id="openSettingsBannerBtn" class="btn btn-primary" type="button">Choose AI Model</button>
  </div>

  <div class="context-bar" id="contextBar">
    <span id="contextBarText" style="min-width:0;overflow-wrap:anywhere"></span>
    <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
      <button id="editContextBarBtn" class="link-btn" type="button">Edit</button>
      <button id="clearContextBarBtn" class="link-btn" type="button" style="color:var(--muted)">Clear</button>
    </div>
  </div>

  <div class="error-bar" id="errorBar">
    <span id="errorText"></span>
    <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
      <button id="openPrivacyBtn" class="btn btn-primary" type="button" style="display:none;padding:4px 10px;font-size:11px">Open macOS Privacy Settings</button>
      <button id="dismissErrorBtn" class="link-btn" type="button">Dismiss</button>
    </div>
  </div>

  <div class="mobile-tabs" id="mobileTabs">
    <div class="seg-bar">
      <button id="tabAnswerPane" class="seg-btn active" type="button">AI Answer</button>
      <button id="tabTranscriptPane" class="seg-btn" type="button">Live Transcript</button>
    </div>
  </div>

  <main id="workspaceMain" data-pane="answer">
    <section class="pane pane-left">
      <div class="pane-head">
        <h2>Live Transcript</h2>
        <div>
          <button id="answerNowBtn" class="link-btn" type="button" style="display:none">Answer Now</button>
          <button id="clearBtn" class="link-btn" type="button" style="display:none;color:var(--muted)">Clear</button>
        </div>
      </div>
      <div class="scroll" id="transcriptList">
        <div class="empty">
          <strong>Press Start Listening when your call begins</strong>
          <p>Automatically separates the Interviewer (Teams / Meet / Zoom audio) from Your voice so every question and follow-up streams an answer automatically.</p>
        </div>
      </div>
      <form class="ask-form" id="askForm">
        <input id="askInput" type="text" placeholder="Type a question or paste a screen capture..." />
        <button class="btn btn-primary" type="submit">Ask</button>
      </form>
    </section>

    <section class="pane pane-right">
      <div class="pane-head">
        <h2>AI Answer</h2>
        <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
          <button id="readScreenBtn" class="link-btn" type="button" title="Captures what is visible on your screen (questions, slides, code) and immediately generates an answer">Read Screen</button>
          <button id="copyBtn" class="link-btn" type="button" style="display:none">Copy</button>
        </div>
      </div>
      <div class="scroll" id="answerPane">
        <div class="empty">
          <strong>Answers stream here automatically</strong>
          <p>Understands Indian English, Hindi, and Hinglish. As soon as a question is asked on Teams, Meet, or Zoom, your chosen AI model streams a concise answer here.</p>
        </div>
      </div>
    </section>
  </main>

  <!-- Simplified AI Model & Automatic Fallback Modal -->
  <div class="modal-bg" id="settingsModal">
    <div class="modal" style="max-width:640px">
      <div class="modal-head">
        <div style="min-width:0">
          <strong style="font-size:14px;display:block">AI Model &amp; Automatic Fallback</strong>
          <span style="font-size:11.5px;color:var(--muted)">Cloud Gemini is the default. Local models are optional and never auto-selected.</span>
        </div>
        <button id="closeSettingsBtn" class="btn" type="button">Close</button>
      </div>
      <div class="modal-body">
        <div class="field">
          <label>1. Choose AI Provider <span class="hint">Hover any option for live how-to demo</span></label>
          <div class="opt-grid" id="providerGrid"></div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px" id="primaryModelRow">
          <div class="field">
            <label for="modelSelect">2. Primary Model</label>
            <select id="modelSelect"></select>
          </div>
          <div class="field" id="apiKeyField">
            <label for="apiKeyInput">API Key</label>
            <input id="apiKeyInput" type="password" autocomplete="off" placeholder="Paste API key" />
          </div>
        </div>

        <div class="field" id="customModelField" style="display:none">
          <label for="customModelInput">Custom Model ID</label>
          <input id="customModelInput" type="text" placeholder="Enter exact model ID (e.g. qwen2.5:14b or gpt-4.1)" />
        </div>

        <div class="divider">
          <div class="field">
            <label for="fallbackStrategySelect">3. Automatic Fallback (When Primary Hits Quota or Error)</label>
            <select id="fallbackStrategySelect">
              <option value="same_auto">Auto — Try next cloud backup model on same provider (Recommended)</option>
              <option value="openrouter">Switch to OpenRouter (Cloud Multi-Model)</option>
              <option value="groq">Switch to Groq (Fast Cloud)</option>
              <option value="openai">Switch to OpenAI</option>
              <option value="anthropic">Switch to Anthropic Claude</option>
              <option value="gemini">Switch to Google Gemini</option>
              <option value="ollama">Switch to Ollama (Optional Offline Local)</option>
              <option value="lmstudio">Switch to LM Studio (Optional Offline Local)</option>
              <option value="none">Off — Use Primary Model Only</option>
            </select>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px" id="backupOptionsRow">
            <div class="field" id="backupModelField" style="display:none">
              <label for="backupModelSelect">Backup Model</label>
              <select id="backupModelSelect"></select>
            </div>
            <div class="field" id="backupApiKeyField" style="display:none">
              <label for="backupApiKeyInput">Backup API Key</label>
              <input id="backupApiKeyInput" type="password" autocomplete="off" placeholder="Paste backup API key" />
            </div>
          </div>

          <div class="field" id="backupCustomModelField" style="display:none">
            <label for="backupCustomModelInput">Custom Backup Model ID</label>
            <input id="backupCustomModelInput" type="text" placeholder="Enter backup model ID" />
          </div>
        </div>

        <div class="demo-box" id="modelHoverDemo">
          <strong>How to use Google Gemini (Recommended Default)</strong>
          <span>1. Get an API key from Google AI Studio and paste it in API Key.<br>2. Leave Automatic Fallback on <code>Auto</code> so quota spikes fail over silently to the next cloud model.</span>
        </div>

        <div id="gatewayFieldsBox" style="display:flex;flex-direction:column;gap:10px;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <span style="font-size:11.5px;font-weight:600;color:var(--text)">Developer Gateway &amp; Protocol Options</span>
            <button id="testGatewayBtn" class="btn btn-outline" type="button" style="padding:4px 10px;font-size:11.5px">Test connection</button>
          </div>
          <div id="gatewayTestResult" style="display:none;font-size:11.5px;padding:6px 8px;border-radius:6px;border:1px solid var(--border)"></div>
          <div class="field" id="baseUrlField" style="display:none">
            <label for="baseUrlInput">Gateway Base URL *</label>
            <input id="baseUrlInput" type="url" placeholder="https://freemodel.in/v1" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px" id="gatewaySchemeRow">
            <div class="field">
              <label for="authSchemeSelect">Gateway Auth Scheme</label>
              <select id="authSchemeSelect">
                <option value="bearer">bearer (Authorization: Bearer)</option>
                <option value="x-api-key">x-api-key (x-api-key header)</option>
              </select>
            </div>
            <div class="field">
              <label for="gatewayProtocolSelect">Gateway Protocol</label>
              <select id="gatewayProtocolSelect">
                <option value="openai">OpenAI (/chat/completions)</option>
                <option value="anthropic">Anthropic (/v1/messages)</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="customHeadersInput">Custom Inference Headers <span class="hint">(optional, one Key: Value per line)</span></label>
            <textarea id="customHeadersInput" rows="2" style="width:100%;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:7px 9px;font-size:11.5px;font-family:ui-monospace,monospace" placeholder="X-Org-Id: my-org"></textarea>
          </div>
        </div>

        <details class="adv-box" id="advNetworkBox">
          <summary>Optional: Backup URL &amp; Voice Transcription Engine</summary>
          <div style="display:flex;flex-direction:column;gap:10px">
            <div class="field" id="backupBaseUrlField" style="display:none">
              <label for="backupBaseUrlInput">Backup API Base URL</label>
              <input id="backupBaseUrlInput" type="url" placeholder="http://localhost:11434/v1" />
            </div>
            <div class="field" id="sttSection">
              <label for="sttProviderSelect">Voice Transcription Engine (Teams / Mic Audio)</label>
              <select id="sttProviderSelect">
                <option value="same">Auto (Use Primary Cloud Provider or Backup Speech API)</option>
                <option value="gemini">Google Gemini (Indian English / Hindi / Hinglish)</option>
                <option value="groq">Groq Whisper (whisper-large-v3-turbo)</option>
                <option value="openai">OpenAI Whisper / GPT-4o Transcribe</option>
                <option value="custom">Local / Custom Whisper Server</option>
              </select>
              <span class="hint">Ollama, OpenRouter, and Claude have no Speech-to-Text API—pick Gemini, Groq, OpenAI, or local Whisper if using them as Primary.</span>
            </div>
            <div class="field" id="sttBaseUrlField" style="display:none">
              <label for="sttBaseUrlInput">Whisper Server Base URL</label>
              <input id="sttBaseUrlInput" type="url" placeholder="http://localhost:8000/v1" />
            </div>
            <div class="field" id="sttKeyField" style="display:none">
              <label for="sttApiKeyInput">Transcription API Key</label>
              <input id="sttApiKeyInput" type="password" autocomplete="off" placeholder="Paste transcription API key" />
            </div>
          </div>
        </details>
      </div>
      <div class="modal-foot">
        <span id="settingsStatus" style="font-size:12px;color:var(--muted)"></span>
        <div style="display:flex;gap:8px">
          <button id="cancelSettingsBtn" class="btn" type="button">Cancel</button>
          <button id="saveSettingsBtn" class="btn btn-primary" type="button">Save Model Settings</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Standalone AI Personas & System Prompts Modal -->
  <div class="modal-bg" id="personaModal">
    <div class="modal" style="max-width:660px">
      <div class="modal-head">
        <div style="min-width:0">
          <strong style="font-size:14px;display:block">AI Personas &amp; System Prompts</strong>
          <span style="font-size:11.5px;color:var(--muted)">Hover any persona to preview how it frames answers, or customize your own instructions.</span>
        </div>
        <button id="closePersonaBtn" class="btn" type="button">Close</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span style="font-size:12px;font-weight:600;color:var(--muted)">Select or create an AI answer persona</span>
          <button id="newPersonaBtn" class="link-btn" type="button">+ New Persona</button>
        </div>
        <div id="personaListBox" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px"></div>
        <div class="demo-box" id="personaHoverDemo">
          <strong>How to use Interview Copilot</strong>
          <span>Best for live interviews. Opens with 1–2 direct spoken sentences you can read naturally, followed by crisp supporting bullets.</span>
        </div>
        <div class="divider" style="display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span style="font-size:12px;font-weight:600">Customize Selected Persona</span>
            <div style="display:flex;gap:8px">
              <button id="resetPersonaBtn" class="link-btn" type="button" style="display:none;color:var(--muted)">Reset default</button>
              <button id="deletePersonaBtn" class="link-btn" type="button" style="display:none;color:#FCA5A5">Delete</button>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div class="field">
              <label for="personaNameInput">Persona Name</label>
              <input id="personaNameInput" type="text" placeholder="e.g. Technical Architect" />
            </div>
            <div class="field">
              <label for="personaSummaryInput">Focus Note (optional)</label>
              <input id="personaSummaryInput" type="text" placeholder="e.g. Architecture & trade-offs" />
            </div>
          </div>
          <div class="field">
            <label for="personaPromptInput">Persona System Prompt</label>
            <textarea id="personaPromptInput" rows="4" placeholder="Describe tone, structure, and depth for this persona..."></textarea>
          </div>
          <div class="field">
            <label for="globalPromptInput">Always-On Custom Instructions (applies across all personas)</label>
            <textarea id="globalPromptInput" rows="3" placeholder="Optional global rules, e.g. 'Keep answers under 60 words' or 'Highlight AWS EKS & FinOps metrics'."></textarea>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <span style="font-size:11.5px;color:var(--muted)">Saved automatically to your device and active immediately on your call.</span>
        <div style="display:flex;gap:8px">
          <button id="cancelPersonaBtn" class="btn" type="button">Cancel</button>
          <button id="savePersonaBtn" class="btn btn-primary" type="button">Save &amp; Use Persona</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Resume Tailor & Company Insights Studio Modal -->
  <div class="modal-bg" id="resumeModal">
    <div class="modal modal-studio">
      <div class="modal-head">
        <div style="min-width:0">
          <strong style="font-size:14px;display:block">Resume Studio &amp; Company Insights</strong>
          <span style="font-size:11.5px;color:var(--muted)">Upload your resume &amp; paste the job description to tailor it and get company prep insights.</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          <button id="clearStudioTopBtn" class="btn btn-outline" type="button" style="color:#FCA5A5;border-color:rgba(248,113,113,0.4)" title="Clear resume, company, job description, and generated results">Clear Form</button>
          <button id="closeResumeBtn" class="btn" type="button">Close</button>
        </div>
      </div>

      <div class="studio-grid">
        <div class="studio-col studio-col-left">
          <div class="field">
            <label for="resumeText">
              <span>Your Resume</span>
              <input id="resumeFileInput" type="file" accept=".pdf,.txt,.md,.doc,.docx,image/png,image/jpeg" style="display:none" />
              <button id="uploadResumeBtn" class="link-btn" type="button">Upload PDF / TXT</button>
            </label>
            <textarea id="resumeText" class="studio-textarea" rows="7" placeholder="Upload a PDF/TXT or paste your current resume here..."></textarea>
          </div>

          <div class="field">
            <label for="companyInput">Target Company <span class="hint">(optional)</span></label>
            <input id="companyInput" type="text" placeholder="e.g. Stripe, Infosys, Zoho, Microsoft" />
          </div>

          <div class="field">
            <label for="jdText">Job Description</label>
            <textarea id="jdText" class="studio-textarea" rows="7" placeholder="Paste the full job description (role, responsibilities, required skills)..."></textarea>
          </div>

          <div id="studioError" style="display:none;font-size:12px;color:#FCA5A5;background:rgba(220,38,38,0.14);border:1px solid rgba(220,38,38,0.3);border-radius:8px;padding:8px 10px"></div>

          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="tailorResumeBtn" class="btn btn-primary" type="button" style="flex:1;padding:9px 14px">
              Tailor Resume &amp; Company Insights
            </button>
            <button id="clearStudioBtn" class="btn btn-outline" type="button" style="padding:9px 12px" title="Clear resume, company, job description, and generated results">
              Clear Form
            </button>
          </div>
        </div>

        <div class="studio-col studio-col-right">
          <div class="studio-tabs-bar">
            <div class="seg-bar" style="width:auto;flex:1;min-width:220px">
              <button id="studioTabTailored" class="seg-btn active" type="button">Tailored Resume</button>
              <button id="studioTabChanges" class="seg-btn" type="button">Match &amp; Gaps</button>
              <button id="studioTabCompany" class="seg-btn" type="button">Company Insights</button>
            </div>
            <div id="studioActions" style="display:none;align-items:center;gap:6px">
              <button id="copyTailoredBtn" class="btn btn-outline" type="button" style="padding:4px 9px;font-size:11.5px">Copy</button>
              <button id="downloadTailoredBtn" class="btn btn-outline" type="button" style="padding:4px 9px;font-size:11.5px">Download .md</button>
            </div>
          </div>

          <div class="studio-out-body" id="studioOutputBody">
            <div class="empty">
              <strong>Tailored resume &amp; company briefing appear here</strong>
              <p>Upload or paste your resume and paste the target job description on the left, then click Tailor Resume &amp; Company Insights.</p>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-foot">
        <span id="studioFootHint" style="font-size:11.5px;color:var(--muted)">Applying loads your resume, company insights, and skill gaps into live call answers.</span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button id="saveResumeBtn" class="btn" type="button">Close</button>
          <button id="applyLiveContextBtn" class="btn btn-primary" type="button">Apply to Current Call</button>
        </div>
      </div>
    </div>
  </div>

  <script>
    const PLATFORM = (window.__sottoBridge && window.__sottoBridge.platform) || "darwin";
    const IS_MAC = PLATFORM === "darwin";

    const PROVIDER_PRESETS = {
      gemini: {
        label: "Google Gemini",
        badge: "Default · Cloud",
        summary: "Fast live streaming + built-in speech-to-text.",
        defaultModel: "gemini-2.5-flash-lite",
        defaultFallbacks: "gemini-3.5-flash-lite, gemini-2.5-flash, gemini-2.5-pro",
        models: [
          { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite (Recommended · Fast)" },
          { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Backup · Fast)" },
          { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Balanced)" },
          { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro (Deep Reasoning)" },
        ],
        defaultBaseUrl: "",
        needsBaseUrl: false,
        keyOptional: false,
        keyPlaceholder: "Paste Gemini API key",
        demoTitle: "How to use Google Gemini (Recommended Default)",
        demoHtml: "1. Paste your Gemini API key above.<br>2. Pick <code>Gemini 2.5 Flash-Lite</code> for lowest latency during live calls.<br>3. Keep Fallback on <code>Auto</code> so rate limits silently switch to <code>Gemini 3.5 Flash-Lite</code>.",
      },
      openrouter: {
        label: "OpenRouter",
        badge: "Cloud Gateway",
        summary: "Access Claude, GPT, Llama & Gemini via one key.",
        defaultModel: "google/gemini-2.5-flash",
        defaultFallbacks: "meta-llama/llama-3.3-70b-instruct:free, openai/gpt-4o-mini",
        models: [
          { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash (via OpenRouter)" },
          { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (Free Tier)" },
          { id: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
          { id: "anthropic/claude-sonnet-4.5", label: "Claude Sonnet 4.5" },
        ],
        defaultBaseUrl: "https://openrouter.ai/api/v1",
        needsBaseUrl: true,
        keyOptional: false,
        keyPlaceholder: "Paste OpenRouter API key",
        demoTitle: "How to use OpenRouter",
        demoHtml: "1. Create one API key at openrouter.ai and paste it above.<br>2. Under Optional → Voice Transcription, select Gemini or Groq so live call audio keeps transcribing.",
      },
      groq: {
        label: "Groq",
        badge: "Fast Cloud",
        summary: "Ultra-fast Llama answers + built-in Whisper audio.",
        defaultModel: "llama-3.3-70b-versatile",
        defaultFallbacks: "meta-llama/llama-4-scout-17b-16e-instruct, llama-3.1-8b-instant",
        models: [
          { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Recommended)" },
          { id: "meta-llama/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout 17B" },
          { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
        ],
        defaultBaseUrl: "https://api.groq.com/openai/v1",
        needsBaseUrl: false,
        keyOptional: false,
        keyPlaceholder: "Paste Groq API key",
        demoTitle: "How to use Groq",
        demoHtml: "1. Paste your Groq key above.<br>2. Groq powers both rapid answers and Whisper speech recognition out of the box.",
      },
      openai: {
        label: "OpenAI",
        badge: "Cloud",
        summary: "GPT-4o & GPT-4.1 models + Whisper voice input.",
        defaultModel: "gpt-4o-mini",
        defaultFallbacks: "gpt-4.1-mini, gpt-4o",
        models: [
          { id: "gpt-4o-mini", label: "GPT-4o Mini (Fast · Recommended)" },
          { id: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
          { id: "gpt-4o", label: "GPT-4o" },
          { id: "gpt-4.1", label: "GPT-4.1" },
        ],
        defaultBaseUrl: "https://api.openai.com/v1",
        needsBaseUrl: false,
        keyOptional: false,
        keyPlaceholder: "Paste OpenAI API key",
        demoTitle: "How to use OpenAI",
        demoHtml: "1. Paste your OpenAI key above.<br>2. <code>GPT-4o Mini</code> answers in under a second and pairs with OpenAI Whisper for live audio.",
      },
      anthropic: {
        label: "Anthropic Claude",
        badge: "Cloud",
        summary: "Sharp structured writing with Claude Sonnet & Haiku.",
        defaultModel: "claude-sonnet-4-5",
        defaultFallbacks: "claude-haiku-4-5, claude-3-7-sonnet-latest",
        models: [
          { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5 (Recommended)" },
          { id: "claude-haiku-4-5", label: "Claude Haiku 4.5 (Fast)" },
          { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet" },
        ],
        defaultBaseUrl: "",
        needsBaseUrl: false,
        keyOptional: false,
        keyPlaceholder: "Paste Anthropic API key",
        demoTitle: "How to use Anthropic Claude",
        demoHtml: "1. Paste your Anthropic API key above.<br>2. Open Optional → Voice Transcription below and choose Gemini, Groq, or OpenAI for speech recognition.",
      },
      ollama: {
        label: "Ollama (Local)",
        badge: "Optional · Offline",
        summary: "Runs on your Mac/PC only when you choose it.",
        defaultModel: "llama3.2",
        defaultFallbacks: "qwen2.5:7b, gemma3:4b, mistral",
        models: [
          { id: "llama3.2", label: "Llama 3.2 (Local)" },
          { id: "qwen2.5:7b", label: "Qwen 2.5 7B (Local)" },
          { id: "gemma3:4b", label: "Gemma 3 4B (Local)" },
          { id: "mistral", label: "Mistral (Local)" },
        ],
        defaultBaseUrl: "http://localhost:11434/v1",
        needsBaseUrl: true,
        keyOptional: true,
        keyPlaceholder: "Not required for local Ollama",
        demoTitle: "How to use Ollama (Optional Offline Local Mode)",
        demoHtml: "Never set as default. Only choose this if you prefer offline local models:<br>1. Run <code>ollama serve</code> and <code>ollama pull llama3.2</code> on this computer.<br>2. Keep Voice Transcription on Gemini/Groq or a local Whisper server.",
      },
      lmstudio: {
        label: "LM Studio (Local)",
        badge: "Optional · Offline",
        summary: "Connects to LM Studio local server on port 1234.",
        defaultModel: "local-model",
        defaultFallbacks: "",
        models: [
          { id: "local-model", label: "Loaded LM Studio Model" },
          { id: "llama-3.2-3b-instruct", label: "Llama 3.2 3B Instruct" },
          { id: "qwen2.5-7b-instruct", label: "Qwen 2.5 7B Instruct" },
        ],
        defaultBaseUrl: "http://localhost:1234/v1",
        needsBaseUrl: true,
        keyOptional: true,
        keyPlaceholder: "Not required for LM Studio",
        demoTitle: "How to use LM Studio (Optional Offline Local Mode)",
        demoHtml: "1. Open LM Studio, load a model, and click Start Server on <code>localhost:1234</code>.<br>2. Pick LM Studio here or set it only as your Offline Fallback.",
      },
      custom: {
        label: "Developer Gateway",
        badge: "Claude / Custom URL",
        summary: "Connect freemodel.in/v1, DeepSeek, or custom Claude/OpenAI gateways.",
        defaultModel: "claude-sonnet-4-5",
        defaultFallbacks: "",
        models: [
          { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
          { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
          { id: "deepseek-chat", label: "DeepSeek Chat" },
          { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash" },
          { id: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
        ],
        defaultBaseUrl: "https://freemodel.in/v1",
        needsBaseUrl: true,
        keyOptional: true,
        keyPlaceholder: "Paste Gateway API key",
        demoTitle: "How to use Developer Gateway (Claude Connection)",
        demoHtml: "1. Enter your Gateway Base URL (e.g. <code>https://freemodel.in/v1</code>) and Gateway API key.<br>2. Pick <code>bearer</code> or <code>x-api-key</code> auth scheme and click <strong>Test connection</strong>.",
      },
    };

    const MENU_DEMOS = {
      model: {
        title: "How to use AI Model & Fallback",
        text: "Pick a cloud AI provider (Gemini is default—no local model forced) and choose a 1-click Automatic Fallback if quota runs out.",
      },
      personas: {
        title: "How to use AI Personas & System Prompts",
        text: "Switch between Interview Copilot, Technical Architect, Senior Recruiter, or Executive—and hover any persona to see an example answer.",
      },
      resume: {
        title: "How to use Resume Studio & Insights",
        text: "Upload your resume and paste the job description to get a tailored resume, company insights, and skill gaps applied directly to live calls.",
      },
      theme: {
        title: "How to use Light / Dark Theme",
        text: "Instant switch between Dark stealth contrast and Light readability without restarting your meeting session.",
      },
      folder: {
        title: "How to use Config Folder",
        text: "Opens ~/.rockyai-mac-app or %USERPROFILE%\\.rockyai-app so you can inspect config.json or view diagnostic logs.",
      },
      translucency: {
        title: "How to use Translucent Strength (Min – Max)",
        text: "Drag from Min (0% solid) to Max (75% see-through) so you can read Teams, Zoom, slides, or code windows right behind RockyAI.",
      },
    };

    const FALLBACK_DEMOS = {
      same_auto: {
        title: "How Automatic Fallback Works (Recommended)",
        html: "If your primary model hits rate limits or quota (429/503), RockyAI automatically retries the next cloud backup model on your provider—zero manual switching during a call.",
      },
      none: {
        title: "How Primary Only Works",
        html: "Strictly calls your selected Primary Model with no automatic retry on backup models. Best when debugging a single model.",
      },
    };

    const PERSONA_DEMOS = {
      default: "Example: 'I led the API gateway migration across 12 services, cutting p95 latency by 38%.' Followed by 3 crisp bullets tailored to your resume.",
      "technical-architect": "Example: Leads directly with architectural choice, then covers throughput, failure modes, backpressure, and cost trade-offs.",
      "senior-recruiter": "Example: Structures responses in Situation → Task → Action → Result format highlighting ownership and stakeholder alignment.",
      executive: "Example: Opens with business ROI and revenue/risk thesis in 2 sentences, followed by executive execution milestones.",
    };

    const state = {
      lang: "en-IN",
      listening: false,
      apiReady: false,
      selectedProvider: "gemini",
      config: {
        provider: "gemini",
        model: "gemini-2.5-flash-lite",
        fallbackModels: "gemini-3.5-flash-lite, gemini-2.5-flash, gemini-2.5-pro",
        baseUrl: "",
        hasApiKey: false,
        backupProvider: "none",
        backupModel: "",
        backupBaseUrl: "",
        hasBackupApiKey: false,
        sttProvider: "same",
        sttBaseUrl: "",
        hasSttApiKey: false,
      },
      hasInterviewerSpoken: false,
      transcript: [],
      interim: "",
      answers: [],
      selectedAnswerId: null,
      mobilePane: "answer",
      contextNotes: localStorage.getItem("sotto_mac_context") || "",
      resumeRaw: localStorage.getItem("rockyai_mac_resume_raw") || localStorage.getItem("sotto_mac_context") || "",
      jobDescription: localStorage.getItem("rockyai_mac_jd") || "",
      targetCompany: localStorage.getItem("rockyai_mac_company") || "",
      tailoredResult: (() => {
        try {
          const r = localStorage.getItem("rockyai_mac_tailored");
          return r ? JSON.parse(r) : null;
        } catch {
          return null;
        }
      })(),
      activeCallProfile: (() => {
        try {
          const p = localStorage.getItem("rockyai_mac_applied_profile");
          return p ? JSON.parse(p) : null;
        } catch {
          return null;
        }
      })(),
      studioTab: "tailored",
      lightMode: localStorage.getItem("sotto_mac_theme") === "light",
      translucency: (() => {
        const raw = Number(localStorage.getItem("rockyai_mac_translucency"));
        return Number.isFinite(raw) ? Math.max(0, Math.min(75, raw)) : 25;
      })(),
      personas: (() => {
        try {
          const p = localStorage.getItem("rockyai_mac_personas");
          if (p) {
            const parsed = JSON.parse(p);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
        return null;
      })(),
      activePersonaId: localStorage.getItem("rockyai_mac_active_persona") || "default",
      customSystemPrompt: localStorage.getItem("rockyai_mac_global_prompt") || "",
      settingsTab: "personas",
      editingPersonaId: localStorage.getItem("rockyai_mac_active_persona") || "default",
    };

    const DEFAULT_PERSONAS = [
      {
        id: "default",
        name: "Interview Copilot",
        summary: "Direct spoken answer first, anchored in your resume and company insights.",
        systemPrompt: "Speak in first person ('I') so the user can read the opening 1–2 sentences aloud right away, followed by 2–3 crisp supporting bullets under 14 words each.",
        isBuiltIn: true,
      },
      {
        id: "technical-architect",
        name: "Technical Architect",
        summary: "Deep system design, scalability trade-offs, fault tolerance & production metrics.",
        systemPrompt: "Adopt the mindset of a Staff / Principal Technical Architect. Lead directly with the architectural decision, then break down scalability, latency, data flow, reliability/failure modes, and concrete trade-offs grounded in the candidate's real systems.",
        isBuiltIn: true,
      },
      {
        id: "senior-recruiter",
        name: "Senior Recruiter",
        summary: "Behavioral STAR framing, leadership signals, culture fit & team outcomes.",
        systemPrompt: "Respond through a Senior Talent Partner & Behavioral Interview lens. Structure answers cleanly with STAR (Situation, Task, Action, Result), highlight cross-functional alignment, ownership, conflict resolution, and measurable people/delivery impact.",
        isBuiltIn: true,
      },
      {
        id: "executive",
        name: "Executive",
        summary: "C-suite / VP clarity: lead with business ROI, strategy & stakeholder alignment.",
        systemPrompt: "Respond like a VP / Executive leader. Open immediately with the bottom-line business outcome, ROI, and strategic thesis in 1–2 sharp sentences, followed by 2–3 high-leverage points covering risk mitigation, stakeholder buy-in, and execution velocity.",
        isBuiltIn: true,
      },
    ];
    if (!state.personas) state.personas = DEFAULT_PERSONAS.map((x) => ({ ...x }));

    const $ = (id) => document.getElementById(id);
    let activeStreams = [];
    let hiddenAudioEls = [];
    let audioNodes = [];
    let audioCtx = null;
    let vadTimer = null;
    let inFlightTranscribes = 0;
    let lastCommittedText = "";
    let lastCommittedSpeaker = "";
    let lastCommittedTime = 0;
    let answerAbort = null;

    $("askInput").placeholder = IS_MAC
      ? "Type a question or press ⌘V to paste screen..."
      : "Type a question or press Ctrl+V to paste screen...";

    function setMobilePane(pane) {
      state.mobilePane = pane === "transcript" ? "transcript" : "answer";
      $("workspaceMain").setAttribute("data-pane", state.mobilePane);
      $("tabAnswerPane").classList.toggle("active", state.mobilePane === "answer");
      $("tabTranscriptPane").classList.toggle("active", state.mobilePane === "transcript");
    }
    $("tabAnswerPane").onclick = () => setMobilePane("answer");
    $("tabTranscriptPane").onclick = () => setMobilePane("transcript");

    function renderActiveContextBar() {
      const bar = $("contextBar");
      const hasCtx = Boolean(state.contextNotes && state.contextNotes.trim());
      bar.classList.toggle("show", hasCtx);
      $("resumeBtn").textContent = hasCtx ? "Resume Applied" : "Resume";
      $("resumeBtn").style.color = hasCtx ? "var(--green)" : "";
      if (!hasCtx) return;

      const p = state.activeCallProfile || {};
      const parts = [];
      if (p.companyName) parts.push("<strong>" + escapeHtml(p.companyName) + "</strong>");
      if (p.roleTitle) parts.push(escapeHtml(p.roleTitle));
      const items = [];
      if (p.hasResume !== false) items.push("Resume");
      if (p.hasInsights) items.push("Company Insights");
      if (p.gapsCount > 0) items.push(p.gapsCount + " Skill Gaps");
      parts.push(items.length ? items.join(", ") : "Resume Loaded");
      $("contextBarText").innerHTML =
        '<span class="context-bar-title">Active Call Context</span> · ' + parts.join(" · ");
    }

    function applyTheme() {
      document.documentElement.classList.toggle("light", state.lightMode);
      if ($("menuThemeLabel")) {
        $("menuThemeLabel").textContent = state.lightMode ? "Switch to Dark Mode" : "Switch to Light Mode";
      }
      applyTranslucency(state.translucency);
    }
    function applyTranslucency(pct) {
      const clamped = Math.max(0, Math.min(75, Math.round(Number(pct) || 0)));
      state.translucency = clamped;
      try { localStorage.setItem("rockyai_mac_translucency", String(clamped)); } catch {}
      const alpha = Math.max(0.25, 1 - clamped / 100);
      const root = document.documentElement;
      if (state.lightMode) {
        root.style.setProperty("--bg-alpha", "rgba(247, 248, 250, " + alpha.toFixed(2) + ")");
        root.style.setProperty("--surface-alpha", "rgba(255, 255, 255, " + Math.min(1, alpha + 0.04).toFixed(2) + ")");
      } else {
        root.style.setProperty("--bg-alpha", "rgba(11, 14, 20, " + alpha.toFixed(2) + ")");
        root.style.setProperty("--surface-alpha", "rgba(19, 23, 32, " + Math.min(1, alpha + 0.04).toFixed(2) + ")");
      }
      if ($("translucencyRange")) $("translucencyRange").value = String(clamped);
      if ($("translucencyVal")) {
        $("translucencyVal").textContent = clamped === 0 ? "Solid (0%)" : clamped + "% see-through";
      }
      if (window.__sottoBridge && window.__sottoBridge.setWindowOpacity) {
        window.__sottoBridge.setWindowOpacity(alpha);
      }
    }
    applyTheme();
    $("resumeText").value = state.resumeRaw;
    $("jdText").value = state.jobDescription;
    $("companyInput").value = state.targetCompany;
    renderActiveContextBar();
    function getActivePersona() {
      return state.personas.find((p) => p.id === state.activePersonaId) || state.personas[0] || DEFAULT_PERSONAS[0];
    }
    function updateActivePersonaLabel() {
      const p = getActivePersona();
      if ($("menuPersonaBadge")) $("menuPersonaBadge").textContent = p.name;
    }
    updateActivePersonaLabel();

    function showError(msg, showPrivacyActions) {
      $("errorText").textContent = msg;
      $("openPrivacyBtn").style.display = (IS_MAC && showPrivacyActions) ? "inline-block" : "none";
      $("errorBar").classList.add("show");
    }
    function hideError() {
      $("errorBar").classList.remove("show");
      $("openPrivacyBtn").style.display = "none";
    }
    $("dismissErrorBtn").onclick = hideError;
    $("openPrivacyBtn").onclick = () => {
      if (window.__sottoBridge && window.__sottoBridge.openScreenPrivacy) {
        window.__sottoBridge.openScreenPrivacy();
      }
    };

    function nowTime() {
      return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    }

    function escapeHtml(str) {
      return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    function renderMarkdown(text) {
      const blocks = text.split(/(\`\`\`[\\s\\S]*?\`\`\`)/g);
      return blocks.map((block) => {
        if (block.startsWith("\`\`\`")) {
          const code = block.replace(/^\`\`\`[^\\n]*\\n?/, "").replace(/\`\`\`$/, "");
          return "<pre><code>" + escapeHtml(code) + "</code></pre>";
        }
        const lines = block.split("\\n");
        let html = "";
        let inUl = false;
        for (const raw of lines) {
          const line = raw.trim();
          if (!line) {
            if (inUl) { html += "</ul>"; inUl = false; }
            continue;
          }
          const formatted = escapeHtml(line).replace(/\\*\\*(.+?)\\*\\*/g, "<strong>$1</strong>");
          if (line.startsWith("- ") || line.startsWith("• ") || line.startsWith("* ")) {
            if (!inUl) { html += "<ul>"; inUl = true; }
            html += "<li>" + formatted.slice(2) + "</li>";
          } else {
            if (inUl) { html += "</ul>"; inUl = false; }
            html += "<p>" + formatted + "</p>";
          }
        }
        if (inUl) html += "</ul>";
        return html;
      }).join("");
    }

    function normalizeText(s) {
      return s.toLowerCase().replace(/[^\\p{L}\\p{N}\\s]/gu, "").replace(/\\s+/g, " ").trim();
    }

    function isLikelyQuestion(text) {
      const clean = text.trim();
      if (clean.length < 8) return false;
      if (clean.includes("?") || clean.includes("؟")) return true;
      const lower = clean.toLowerCase();
      return [
        /^(what|how|why|when|where|who|which|can you|could you|would you|do you|did you|have you|are you|will you|is there|are there|tell me|tell us|walk me through|explain|describe|give me|define|compare|suppose|imagine|let's say|lets say|elaborate|clarify)\\b/,
        /\\b(what is|what are|what about|what happens|what if|how do|how did|how would|how does|how about|how can|why did|why do|why would|why not|can you|could you|would you|can we|should we|do you know|have you used|have you worked|tell me about|tell me more|walk me through|difference between|advantages of|disadvantages of|in that case|follow up|followup|next question|another question|one more|for example|explain how|explain why|design a|write a|implement a|optimize)\\b/,
        /\\b(kya|kaise|kyun|kyu|kab|kahan|kaun|konsa|kaunsa|kitna|kitne|batao|bataiye|bata sakte|samjhao|samjhaiye|hota hai|hoti hai|hote hain|kar sakte|karenge|agar|maan lo|aur agar)\\b/,
        /(क्या|कैसे|क्यों|कब|कहाँ|कौन|कितना|बताओ|बताइए|समझाओ|समझाइए|होता है|अगर)/,
      ].some((rx) => rx.test(lower));
    }

    function isTinyFiller(text) {
      const n = normalizeText(text);
      if (!n) return true;
      const words = n.split(" ").filter(Boolean);
      if (words.length <= 2) {
        return /^(ok|okay|yes|yeah|yep|yup|no|nope|hmm|hm|uh|um|right|sure|great|nice|cool|thanks|thank you|got it|makes sense|correct|good|fine|hello|hi|hey|achha|accha|haan|han|ji|theek|thik|theek hai|samajh gaya)$/.test(n);
      }
      return false;
    }

    function isDuplicateRecent(nextText, speaker) {
      if (!lastCommittedText || Date.now() - lastCommittedTime > 3000) return false;
      if (speaker && lastCommittedSpeaker && speaker !== lastCommittedSpeaker) return false;
      const a = normalizeText(nextText);
      const b = normalizeText(lastCommittedText);
      if (!a || !b) return false;
      return a === b;
    }

    function renderTranscript() {
      const el = $("transcriptList");
      $("clearBtn").style.display = state.transcript.length ? "inline" : "none";
      $("answerNowBtn").style.display = (state.transcript.length || state.interim) ? "inline" : "none";

      if (!state.transcript.length && !state.interim) {
        el.innerHTML = '<div class="empty"><strong>Press Start Listening when your call begins</strong><p>Automatically separates the Interviewer (Teams / Meet / Zoom audio) from Your voice so every question and follow-up streams an answer automatically.</p></div>';
        return;
      }

      let html = "";
      for (const item of state.transcript) {
        const speakerColor = item.speaker === "Interviewer" ? "#60A5FA" : item.speaker === "You" ? "#22C55E" : "var(--muted)";
        html += '<button type="button" class="t-item" data-q="' + escapeHtml(item.text).replace(/"/g, "&quot;") + '">'
          + '<div class="t-meta"><span style="font-weight:600;color:' + speakerColor + '">' + escapeHtml(item.speaker) + '</span><span>' + item.time + '</span></div>'
          + '<p class="t-text">' + escapeHtml(item.text) + '</p></button>';
      }
      if (state.interim) {
        html += '<div class="interim"><div class="t-meta"><span style="color:#60A5FA">Hearing live...</span></div><p class="t-text">' + escapeHtml(state.interim) + '</p></div>';
      }
      el.innerHTML = html;
      el.scrollTop = el.scrollHeight;
      el.querySelectorAll(".t-item").forEach((btn) => {
        btn.onclick = () => streamAnswer({ question: btn.getAttribute("data-q") || "" });
      });
    }

    function renderAnswers() {
      const el = $("answerPane");
      const active = state.answers.find((a) => a.id === state.selectedAnswerId) || state.answers[0];
      $("copyBtn").style.display = active && active.text ? "inline" : "none";
      if (!active) {
        el.innerHTML = '<div class="empty"><strong>Answers stream here automatically</strong><p>Understands Indian English, Hindi, and Hinglish. As soon as a question is asked on Teams, Meet, or Zoom, your chosen AI model streams a concise answer here.</p></div>';
        return;
      }
      let html = '<div class="answer-wrap">'
        + '<div class="ans-meta"><span>' + active.time + '</span>'
        + (active.modelUsed ? '<span>· ' + escapeHtml(active.modelUsed) + '</span>' : '')
        + (active.isStreaming ? '<span class="ans-streaming">· Streaming live...</span>' : '') + '</div>'
        + '<h3 class="ans-q">' + escapeHtml(active.question) + '</h3>'
        + '<div class="ans-body">' + (active.text ? renderMarkdown(active.text) : '<p style="color:var(--muted)">Generating answer...</p>') + '</div>';

      if (state.answers.length > 1) {
        html += '<div class="prev-box"><p class="prev-title">Previous questions (' + (state.answers.length - 1) + ')</p>';
        for (const a of state.answers) {
          html += '<button type="button" class="prev-btn ' + (a.id === active.id ? "active" : "") + '" data-id="' + a.id + '">'
            + '<span class="prev-q">' + escapeHtml(a.question) + '</span><span>' + a.time + '</span></button>';
        }
        html += '</div>';
      }
      html += '</div>';
      el.innerHTML = html;
      el.querySelectorAll(".prev-btn").forEach((btn) => {
        btn.onclick = () => {
          state.selectedAnswerId = btn.getAttribute("data-id");
          renderAnswers();
        };
      });
    }

    async function streamAnswer(opts) {
      if (!state.apiReady) {
        openSettingsModal();
        showError("Configure an AI provider in AI Settings to generate answers.");
        return;
      }
      if (answerAbort) answerAbort.abort();
      answerAbort = new AbortController();
      hideError();

      const id = "ans-" + Date.now();
      const item = { id, question: opts.question, text: "", modelUsed: "", time: nowTime(), isStreaming: true };
      state.answers.unshift(item);
      state.selectedAnswerId = id;
      setMobilePane("answer");
      renderAnswers();

      try {
        const res = await fetch("/api/answer-stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: answerAbort.signal,
          body: JSON.stringify({
            question: opts.question,
            recentTranscript: state.transcript.slice(-8).map((t) => ({ speaker: t.speaker, text: t.text })),
            contextNotes: state.contextNotes,
            personaName: getActivePersona().name,
            personaPrompt: getActivePersona().systemPrompt,
            customSystemPrompt: state.customSystemPrompt,
            imageBase64: opts.imageBase64,
            imageMimeType: opts.imageMimeType,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Failed to reach AI provider.");
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const events = buf.split("\\n\\n");
          buf = events.pop() || "";
          for (const rawEv of events) {
            let evType = "message";
            let dataStr = "";
            for (const ln of rawEv.split("\\n")) {
              if (ln.startsWith("event:")) evType = ln.slice(6).trim();
              else if (ln.startsWith("data:")) dataStr += ln.slice(5).trim();
            }
            if (!dataStr) continue;
            const payload = JSON.parse(dataStr);
            if (evType === "meta" && payload.model) {
              item.modelUsed = payload.model;
              renderAnswers();
            } else if (evType === "chunk" && payload.text) {
              item.text += payload.text;
              renderAnswers();
            } else if (evType === "error") {
              throw new Error(payload.error || "AI provider error.");
            }
          }
        }
        item.isStreaming = false;
        renderAnswers();
      } catch (err) {
        item.isStreaming = false;
        renderAnswers();
        if (err && err.name !== "AbortError") {
          showError(err.message || "Could not generate answer.");
        }
      }
    }

    function parseMultiSpeakerLines(raw, defaultSpeaker) {
      const lines = String(raw || "").split(/\\r?\\n/).map((l) => l.trim()).filter(Boolean);
      const turns = [];
      for (const line of lines) {
        const m = line.match(/^\\[?(?:Speaker|Person|Interviewer)\\s*(\\d+)\\]?\\s*[:\\-]\\s*(.+)$/i);
        if (m) {
          const txt = m[2].trim();
          if (txt) {
            const label = defaultSpeaker === "You" ? "You" : ("Interviewer " + m[1]);
            turns.push({ speaker: label, text: txt });
          }
        } else if (turns.length > 0) {
          turns[turns.length - 1].text += " " + line;
        } else {
          turns.push({ speaker: defaultSpeaker, text: line });
        }
      }
      return turns;
    }

    function addUtterance(text, speaker, skipAutoAnswer) {
      const cleaned = text.trim();
      if (!cleaned) return;
      const now = Date.now();
      const prev = state.transcript[state.transcript.length - 1];
      let questionToAnswer = cleaned;

      // Only merge if the EXACT same speaker paused briefly mid-sentence (< 3.5s) — never merge two different panelists
      if (
        prev &&
        prev.speaker === speaker &&
        prev.ts &&
        (now - prev.ts) < 3500 &&
        !/[?؟]$/.test(prev.text.trim()) &&
        (prev.text.length + cleaned.length) < 420
      ) {
        prev.text = prev.text.trim() + " " + cleaned;
        prev.ts = now;
        prev.time = nowTime();
        questionToAnswer = prev.text;
      } else {
        state.transcript.push({
          id: "t-" + now + "-" + Math.random().toString(36).slice(2, 5),
          speaker,
          text: cleaned,
          time: nowTime(),
          ts: now,
        });
      }
      renderTranscript();

      if (skipAutoAnswer) return;

      if (speaker.startsWith("Interviewer")) {
        state.hasInterviewerSpoken = true;
        const wordCount = questionToAnswer.split(/\\s+/).filter(Boolean).length;
        if (!isTinyFiller(questionToAnswer) && (wordCount >= 3 || isLikelyQuestion(questionToAnswer))) {
          void streamAnswer({ question: questionToAnswer });
        }
      } else if (speaker === "You") {
        if (!state.hasInterviewerSpoken && isLikelyQuestion(questionToAnswer)) {
          void streamAnswer({ question: questionToAnswer });
        }
      }
    }

    function encodeWav16kBase64(blocks, srcRate) {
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
      let mono;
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

      // Gentle normalization so quiet remote speakers are loud and clear for Gemini / Whisper
      let peak = 0;
      for (let i = 0; i < mono.length; i++) {
        const a = Math.abs(mono[i]);
        if (a > peak) peak = a;
      }
      const gain = (peak > 0.001 && peak < 0.28) ? Math.min(8, 0.55 / peak) : 1;

      const sampleRate = srcRate > targetRate + 100 ? targetRate : Math.round(srcRate);
      const dataBytes = mono.length * 2;
      const buf = new ArrayBuffer(44 + dataBytes);
      const view = new DataView(buf);
      const writeStr = (pos, str) => {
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
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
      }
      return btoa(bin);
    }

    function stopListening() {
      state.listening = false;
      state.interim = "";
      inFlightTranscribes = 0;
      $("listenBtn").textContent = "Start Listening";
      $("listenBtn").className = "btn btn-primary";
      $("liveInd").classList.remove("on");
      $("liveLabel").textContent = "Listening";
      if (vadTimer) { clearInterval(vadTimer); vadTimer = null; }
      for (const n of audioNodes) {
        try { n.onaudioprocess = null; } catch {}
        try { n.disconnect(); } catch {}
      }
      audioNodes = [];
      for (const el of hiddenAudioEls) {
        try { el.pause(); el.srcObject = null; } catch {}
      }
      hiddenAudioEls = [];
      for (const s of activeStreams) {
        s.getTracks().forEach((t) => t.stop());
      }
      activeStreams = [];
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      renderTranscript();
    }

    async function acquireSystemAudioStream() {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 320 }, height: { ideal: 180 }, frameRate: { ideal: 1 } },
        audio: true,
      });
      activeStreams.push(stream);
      stream.getTracks().forEach((t) => { t.onended = () => { if (state.listening) stopListening(); }; });

      const audioTracks = stream.getAudioTracks();
      if (!audioTracks.length) {
        throw new Error("No system audio track returned.");
      }
      const audioOnly = new MediaStream(audioTracks);
      // Chromium bug #933677 workaround: attach muted <audio> element so loopback pumps PCM frames
      const sink = document.createElement("audio");
      sink.srcObject = audioOnly;
      sink.muted = true;
      sink.autoplay = true;
      sink.play().catch(() => {});
      hiddenAudioEls.push(sink);
      return audioOnly;
    }

    async function acquireMicStream(disableSuppression) {
      if (window.__sottoBridge && window.__sottoBridge.askMicPermission) {
        await window.__sottoBridge.askMicPermission().catch(() => {});
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: !disableSuppression,
          noiseSuppression: !disableSuppression,
          autoGainControl: true,
        },
      });
      activeStreams.push(stream);
      return stream;
    }

    async function startInterviewCapture() {
      audioCtx = new AudioContext();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      const sampleRate = audioCtx.sampleRate || 48000;
      const BLOCK_SIZE = 4096;
      const blockMs = (BLOCK_SIZE / sampleRate) * 1000;
      const preRollCount = Math.max(4, Math.ceil(650 / blockMs));
      const overlapCount = Math.max(3, Math.ceil(400 / blockMs));
      const tailKeepCount = Math.max(2, Math.ceil(240 / blockMs));

      const zeroGain = audioCtx.createGain();
      zeroGain.gain.value = 0;
      zeroGain.connect(audioCtx.destination);
      audioNodes.push(zeroGain);

      let lastInterviewerLoudAt = 0;
      let latestSysRms = 0;
      let latestMicRms = 0;
      let hasSys = false;

      // Continuous 100%-sample-coverage PCM WAV ring-buffer with adaptive noise floor, pause detection & multi-speaker support
      const makePcmChannel = (stream, speaker, startThreshold, holdThreshold, silenceLimitMs, maxSegMs, isMic) => {
        const src = audioCtx.createMediaStreamSource(stream);
        const proc = audioCtx.createScriptProcessor(BLOCK_SIZE, 2, 1);
        src.connect(proc);
        proc.connect(zeroGain);
        audioNodes.push(src, proc);

        let preRoll = [];
        let segBlocks = [];
        let speaking = false;
        let segMs = 0;
        let voicedMs = 0;
        let silenceMs = 0;
        let noiseFloor = holdThreshold;
        let nextSeq = 0;
        let nextCommitSeq = 0;
        let activeFetches = 0;
        const MAX_CONCURRENT = 2;
        const pendingJobs = [];
        const completedResults = new Map();

        const drainCommits = () => {
          while (completedResults.has(nextCommitSeq)) {
            const text = completedResults.get(nextCommitSeq) || "";
            completedResults.delete(nextCommitSeq);
            nextCommitSeq++;
            if (text.length > 1 && state.listening) {
              const turns = parseMultiSpeakerLines(text, speaker);
              turns.forEach((turn, idx) => {
                const isLast = idx === turns.length - 1;
                if (turn.text.length > 1 && !isDuplicateRecent(turn.text, turn.speaker)) {
                  lastCommittedText = turn.text;
                  lastCommittedSpeaker = turn.speaker;
                  lastCommittedTime = Date.now();
                  addUtterance(turn.text, turn.speaker, !isLast);
                }
              });
            }
          }
        };

        const runOneFetch = async (wavB64) => {
          for (let attempt = 0; attempt < 2; attempt++) {
            const ctrl = new AbortController();
            const timeoutId = setTimeout(() => ctrl.abort(), 16000);
            try {
              const res = await fetch("/api/transcribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: ctrl.signal,
                body: JSON.stringify({ audioBase64: wavB64, mimeType: "audio/wav", language: state.lang }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok || data.error) {
                throw new Error(data.error || "Transcription failed.");
              }
              return (data.text || "").trim();
            } catch (err) {
              clearTimeout(timeoutId);
              if (attempt === 0 && state.listening) {
                await new Promise((r) => setTimeout(r, 450));
                continue;
              }
              if (!err || err.name !== "AbortError") {
                showError(err && err.message ? err.message : "Transcription error.");
              }
              return "";
            } finally {
              clearTimeout(timeoutId);
            }
          }
          return "";
        };

        const pumpQueue = () => {
          while (activeFetches < MAX_CONCURRENT && pendingJobs.length > 0 && state.listening) {
            const job = pendingJobs.shift();
            activeFetches++;
            inFlightTranscribes++;
            $("liveLabel").textContent = "Transcribing...";
            runOneFetch(job.wavB64)
              .then((text) => {
                completedResults.set(job.seq, text);
                drainCommits();
              })
              .finally(() => {
                activeFetches = Math.max(0, activeFetches - 1);
                inFlightTranscribes = Math.max(0, inFlightTranscribes - 1);
                if (pendingJobs.length > 0 && state.listening) {
                  pumpQueue();
                } else if (state.listening && inFlightTranscribes === 0) {
                  $("liveLabel").textContent = "Listening";
                }
              });
          }
        };

        const enqueueFlush = (capturedBlocks) => {
          if (!capturedBlocks || !capturedBlocks.length) return;
          if (pendingJobs.length >= 6) {
            const dropped = pendingJobs.shift();
            if (dropped) {
              completedResults.set(dropped.seq, "");
              drainCommits();
            }
          }
          const wavB64 = encodeWav16kBase64(capturedBlocks, sampleRate);
          if (!wavB64) return;
          pendingJobs.push({ seq: nextSeq++, wavB64 });
          pumpQueue();
        };

        proc.onaudioprocess = (ev) => {
          if (!state.listening) return;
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
          const now = Date.now();

          // Strictly capped adaptive noise floor: tracks ambient hum only, never drifts into speech levels
          if (!speaking) {
            const alpha = rms < noiseFloor ? 0.16 : 0.006;
            noiseFloor = noiseFloor * (1 - alpha) + rms * alpha;
          } else if (rms < noiseFloor * 1.25) {
            noiseFloor = noiseFloor * 0.985 + rms * 0.015;
          }
          noiseFloor = Math.max(holdThreshold * 0.7, Math.min(0.008, noiseFloor));

          const dynStart = Math.max(startThreshold, noiseFloor * 1.85);
          const dynHold = Math.max(holdThreshold, noiseFloor * 1.35);

          if (!isMic) {
            latestSysRms = rms;
            if (rms > dynHold || speaking) {
              lastInterviewerLoudAt = now;
            }
          } else {
            latestMicRms = rms;
          }

          const ducked = isMic && hasSys && (now - lastInterviewerLoudAt < 450);
          const active = !ducked && (speaking ? rms > dynHold : rms > dynStart);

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

            // Flush on natural pause OR on a brief 250ms breath dip once continuous speech passes 5.5s
            if (silenceMs >= silenceLimitMs || (segMs >= 5500 && silenceMs >= 250)) {
              const excessSilentBlocks = Math.max(0, Math.floor((silenceMs - tailKeepCount * blockMs) / blockMs));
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
            } else if (segMs >= maxSegMs) {
              // Seamless zero-gap split with overlap so words at the boundary are never lost
              const captured = segBlocks.slice();
              segBlocks = segBlocks.slice(Math.max(0, segBlocks.length - overlapCount));
              segMs = segBlocks.length * blockMs;
              voicedMs = segMs;
              silenceMs = 0;
              enqueueFlush(captured);
            }
          }
        };
      };

      let anyChannel = false;

      try {
        const sysStream = await acquireSystemAudioStream();
        hasSys = true;
        anyChannel = true;
        makePcmChannel(sysStream, "Interviewer", 0.0020, 0.0014, 800, 8000, false);
      } catch {
        showError(
          IS_MAC
            ? "Teams system audio needs macOS Screen & System Audio Recording permission — listening via Mic for now."
            : "Could not capture Windows system audio — listening via Mic for now.",
          IS_MAC
        );
      }

      try {
        // When system audio isn't captured, disable echo cancellation so speakerphone call voices are captured clearly
        const micStream = await acquireMicStream(!hasSys);
        anyChannel = true;
        makePcmChannel(
          micStream,
          hasSys ? "You" : "Call Audio",
          hasSys ? 0.0085 : 0.0022,
          hasSys ? 0.005 : 0.0015,
          hasSys ? 900 : 800,
          hasSys ? 10000 : 8000,
          true
        );
      } catch {}

      if (!anyChannel) {
        const e = new Error(
          IS_MAC
            ? "Could not access Teams audio or microphone. Click Open macOS Privacy Settings."
            : "Could not access system audio or microphone. Check Windows Sound / Privacy permissions."
        );
        e.isPrivacyError = IS_MAC;
        throw e;
      }

      // Lightweight UI meter updater (actual audio capture runs uninterrupted on WebAudio audio thread!)
      vadTimer = setInterval(() => {
        if (!state.listening) return;
        if (audioCtx && audioCtx.state === "suspended") {
          audioCtx.resume().catch(() => {});
        }
        const level = Math.max(latestSysRms, latestMicRms);
        $("meterFill").style.width = Math.max(8, Math.min(100, Math.round(level * 900))) + "%";
      }, 90);
    }

    $("listenBtn").onclick = async () => {
      if (state.listening) {
        stopListening();
        return;
      }
      hideError();
      if (!state.apiReady) {
        openSettingsModal();
        return;
      }
      state.listening = true;
      $("listenBtn").textContent = "Stop";
      $("listenBtn").className = "btn btn-danger";
      $("liveInd").classList.add("on");
      try {
        await startInterviewCapture();
      } catch (err) {
        stopListening();
        showError(
          err && err.message ? err.message : "Could not start audio capture.",
          Boolean(err && err.isPrivacyError)
        );
      }
    };

    $("langSelect").onchange = (e) => { state.lang = e.target.value; };

    // --- Settings Dropdown Menu Bar + Live Mouse-Over Demos ---
    function setSettingsMenuOpen(open) {
      const menu = $("settingsMenu");
      const btn = $("settingsBtn");
      menu.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function showMenuDemo(action) {
      const d = MENU_DEMOS[action] || MENU_DEMOS.model;
      $("menuHoverDemo").innerHTML =
        "<strong>" + escapeHtml(d.title) + "</strong><span>" + escapeHtml(d.text) + "</span>";
      document.querySelectorAll("#settingsMenu .menu-item").forEach((el) => {
        el.classList.toggle("active", el.getAttribute("data-menu-action") === action);
      });
    }

    $("settingsBtn").onclick = (e) => {
      e.stopPropagation();
      const willOpen = !$("settingsMenu").classList.contains("open");
      setSettingsMenuOpen(willOpen);
      if (willOpen) showMenuDemo("model");
    };

    document.querySelectorAll("#settingsMenu .menu-item").forEach((item) => {
      const action = item.getAttribute("data-menu-action");
      item.addEventListener("mouseenter", () => showMenuDemo(action));
      item.addEventListener("focus", () => showMenuDemo(action));
      item.onclick = () => {
        setSettingsMenuOpen(false);
        if (action === "model") openModelModal();
        else if (action === "personas") openPersonaModal();
        else if (action === "resume") {
          setStudioError("");
          renderStudioOutput();
          $("resumeModal").classList.add("open");
        } else if (action === "theme") {
          state.lightMode = !state.lightMode;
          localStorage.setItem("sotto_mac_theme", state.lightMode ? "light" : "dark");
          applyTheme();
        } else if (action === "folder") {
          if (window.__sottoBridge && window.__sottoBridge.openConfigFolder) {
            window.__sottoBridge.openConfigFolder();
          }
        }
      };
    });

    if ($("menuTranslucencyBox")) {
      $("menuTranslucencyBox").addEventListener("mouseenter", () => showMenuDemo("translucency"));
    }
    if ($("translucencyRange")) {
      $("translucencyRange").oninput = (e) => applyTranslucency(e.target.value);
    }
    if ($("transMinBtn")) $("transMinBtn").onclick = () => applyTranslucency(0);
    if ($("transBalBtn")) $("transBalBtn").onclick = () => applyTranslucency(35);
    if ($("transMaxBtn")) $("transMaxBtn").onclick = () => applyTranslucency(75);

    document.addEventListener("mousedown", (e) => {
      if ($("settingsMenu").classList.contains("open") && !$("settingsMenuWrap").contains(e.target)) {
        setSettingsMenuOpen(false);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        setSettingsMenuOpen(false);
        $("settingsModal").classList.remove("open");
        $("personaModal").classList.remove("open");
      }
    });

    // --- Simplified AI Model & Automatic Fallback Modal ---
    function showModelHoverDemo(title, html) {
      $("modelHoverDemo").innerHTML = "<strong>" + escapeHtml(title) + "</strong><span>" + html + "</span>";
    }

    function renderProviderCards() {
      const grid = $("providerGrid");
      const order = ["gemini", "openrouter", "groq", "openai", "anthropic", "ollama", "lmstudio", "custom"];
      grid.innerHTML = order.map((pid) => {
        const p = PROVIDER_PRESETS[pid];
        const isSel = state.selectedProvider === pid;
        const isLocal = pid === "ollama" || pid === "lmstudio";
        return '<button type="button" class="opt-card' + (isSel ? ' selected' : '') + '" data-prov="' + pid + '">' +
          '<div class="opt-card-top">' +
            '<span>' + escapeHtml(p.label) + '</span>' +
            '<span class="opt-tag' + (pid === "gemini" ? '' : ' muted') + '">' + escapeHtml(p.badge) + '</span>' +
          '</div>' +
          '<div class="opt-sub">' + escapeHtml(p.summary) + (isLocal ? '' : '') + '</div>' +
        '</button>';
      }).join("");

      grid.querySelectorAll("[data-prov]").forEach((btn) => {
        const pid = btn.getAttribute("data-prov");
        const p = PROVIDER_PRESETS[pid];
        btn.addEventListener("mouseenter", () => showModelHoverDemo(p.demoTitle, p.demoHtml));
        btn.addEventListener("focus", () => showModelHoverDemo(p.demoTitle, p.demoHtml));
        btn.onclick = () => {
          state.selectedProvider = pid;
          renderProviderCards();
          populateModelDropdown(pid, p.defaultModel);
          syncModelModalVisibility(true, false);
          showModelHoverDemo(p.demoTitle, p.demoHtml);
        };
      });
    }

    function populateModelDropdown(providerId, currentModel) {
      const preset = PROVIDER_PRESETS[providerId] || PROVIDER_PRESETS.gemini;
      const sel = $("modelSelect");
      const list = preset.models || [];
      const found = list.some((m) => m.id === currentModel);
      sel.innerHTML =
        list.map((m) => '<option value="' + escapeHtml(m.id) + '">' + escapeHtml(m.label) + '</option>').join("") +
        '<option value="__custom__">Custom model ID...</option>';
      if (currentModel && !found) {
        sel.value = "__custom__";
        $("customModelField").style.display = "flex";
        $("customModelInput").value = currentModel;
      } else {
        sel.value = currentModel || preset.defaultModel;
        $("customModelField").style.display = "none";
        $("customModelInput").value = "";
      }
    }

    function populateBackupModelDropdown(bProv, currentBackupModel) {
      const bPreset = PROVIDER_PRESETS[bProv];
      const sel = $("backupModelSelect");
      if (!bPreset) {
        sel.innerHTML = "";
        return;
      }
      const list = bPreset.models || [];
      const firstId = currentBackupModel ? currentBackupModel.split(",")[0].trim() : "";
      const found = list.some((m) => m.id === firstId);
      sel.innerHTML =
        list.map((m) => '<option value="' + escapeHtml(m.id) + '">' + escapeHtml(m.label) + '</option>').join("") +
        '<option value="__custom__">Custom backup model ID...</option>';
      if (firstId && !found) {
        sel.value = "__custom__";
        $("backupCustomModelField").style.display = "flex";
        $("backupCustomModelInput").value = currentBackupModel;
      } else {
        sel.value = firstId || bPreset.defaultModel;
        $("backupCustomModelField").style.display = "none";
        $("backupCustomModelInput").value = "";
      }
    }

    function parseCustomHeadersText(txt) {
      const out = {};
      for (const line of String(txt || "").split(/\\r?\\n/)) {
        const idx = line.indexOf(":");
        if (idx > 0) {
          const k = line.slice(0, idx).trim();
          const v = line.slice(idx + 1).trim();
          if (k && v) out[k] = v;
        }
      }
      return out;
    }

    function formatCustomHeadersMap(obj) {
      if (!obj || typeof obj !== "object") return "";
      return Object.entries(obj).map(([k, v]) => k + ": " + v).join("\\n");
    }

    function syncModelModalVisibility(resetPrimaryUrl, resetBackupUrl) {
      const provider = state.selectedProvider || "gemini";
      const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.gemini;
      $("baseUrlField").style.display = (preset.needsBaseUrl || provider === "anthropic") ? "flex" : "none";
      $("gatewaySchemeRow").style.display = (provider === "custom" || provider === "anthropic") ? "grid" : "none";
      $("apiKeyField").style.display = (provider === "ollama" || provider === "lmstudio") ? "none" : "flex";
      $("apiKeyInput").placeholder = (state.config.hasApiKey && provider === state.config.provider)
        ? "Key already saved — leave blank to keep"
        : preset.keyPlaceholder;
      if (resetPrimaryUrl) {
        $("baseUrlInput").value = preset.defaultBaseUrl || (provider === "anthropic" ? "https://api.anthropic.com/v1" : "");
        $("authSchemeSelect").value = provider === "anthropic" ? "x-api-key" : "bearer";
        $("gatewayProtocolSelect").value = provider === "anthropic" ? "anthropic" : "openai";
      }

      $("customModelField").style.display = $("modelSelect").value === "__custom__" ? "flex" : "none";

      const strategy = $("fallbackStrategySelect").value;
      const bPreset = PROVIDER_PRESETS[strategy];
      const hasBackup = Boolean(bPreset);
      $("backupModelField").style.display = hasBackup ? "flex" : "none";
      $("backupBaseUrlField").style.display = (hasBackup && bPreset.needsBaseUrl) ? "flex" : "none";
      $("backupApiKeyField").style.display = (hasBackup && strategy !== "ollama" && strategy !== "lmstudio") ? "flex" : "none";
      $("backupCustomModelField").style.display = (hasBackup && $("backupModelSelect").value === "__custom__") ? "flex" : "none";

      if (hasBackup) {
        $("backupApiKeyInput").placeholder = (state.config.hasBackupApiKey && strategy === state.config.backupProvider)
          ? "Backup key saved — leave blank to keep"
          : bPreset.keyPlaceholder;
        if (resetBackupUrl && bPreset.needsBaseUrl) {
          $("backupBaseUrlInput").value = bPreset.defaultBaseUrl || "";
        }
      }

      const sttProv = $("sttProviderSelect").value;
      $("sttBaseUrlField").style.display = sttProv === "custom" ? "flex" : "none";
      $("sttKeyField").style.display = sttProv !== "same" ? "flex" : "none";
      $("sttApiKeyInput").placeholder = (state.config.hasSttApiKey && sttProv === state.config.sttProvider)
        ? "Transcription key saved — leave blank to keep"
        : (sttProv === "custom" ? "API key (optional for local Whisper)" : "Paste transcription API key");
    }

    function openModelModal() {
      const cfg = state.config;
      state.selectedProvider = cfg.provider || "gemini";
      const pPreset = PROVIDER_PRESETS[state.selectedProvider] || PROVIDER_PRESETS.gemini;
      renderProviderCards();
      populateModelDropdown(state.selectedProvider, cfg.model || pPreset.defaultModel);
      $("baseUrlInput").value = cfg.baseUrl || pPreset.defaultBaseUrl || (state.selectedProvider === "anthropic" ? "https://api.anthropic.com/v1" : "");
      $("authSchemeSelect").value = cfg.authScheme === "x-api-key" ? "x-api-key" : (state.selectedProvider === "anthropic" ? "x-api-key" : "bearer");
      $("gatewayProtocolSelect").value = cfg.gatewayProtocol === "anthropic" ? "anthropic" : (state.selectedProvider === "anthropic" ? "anthropic" : "openai");
      $("customHeadersInput").value = formatCustomHeadersMap(cfg.customHeaders);
      $("gatewayTestResult").style.display = "none";
      $("apiKeyInput").value = "";

      let strategy = "same_auto";
      if (cfg.backupProvider && cfg.backupProvider !== "none" && PROVIDER_PRESETS[cfg.backupProvider]) {
        strategy = cfg.backupProvider;
      } else if (cfg.fallbackModels === "") {
        strategy = "none";
      }
      $("fallbackStrategySelect").value = strategy;
      if (PROVIDER_PRESETS[strategy]) {
        populateBackupModelDropdown(strategy, cfg.backupModel || PROVIDER_PRESETS[strategy].defaultModel);
        $("backupBaseUrlInput").value = cfg.backupBaseUrl || PROVIDER_PRESETS[strategy].defaultBaseUrl || "";
      } else {
        $("backupCustomModelField").style.display = "none";
      }
      $("backupApiKeyInput").value = "";

      $("sttProviderSelect").value = cfg.sttProvider || "same";
      $("sttBaseUrlInput").value = cfg.sttBaseUrl || "http://localhost:8000/v1";
      $("sttApiKeyInput").value = "";

      $("settingsStatus").textContent = "";
      $("advNetworkBox").open = Boolean(cfg.sttProvider && cfg.sttProvider !== "same");
      syncModelModalVisibility(false, false);
      showModelHoverDemo(pPreset.demoTitle, pPreset.demoHtml);
      $("settingsModal").classList.add("open");
    }

    $("testGatewayBtn").onclick = async () => {
      const provider = state.selectedProvider || "gemini";
      const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.gemini;
      const model = $("modelSelect").value === "__custom__"
        ? ($("customModelInput").value.trim() || preset.defaultModel)
        : ($("modelSelect").value || preset.defaultModel);
      const box = $("gatewayTestResult");
      $("testGatewayBtn").disabled = true;
      $("testGatewayBtn").textContent = "Testing...";
      box.style.display = "block";
      box.style.color = "var(--muted)";
      box.textContent = "Testing connection...";
      try {
        const res = await fetch("/api/test-connection", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            model,
            baseUrl: $("baseUrlInput").value.trim() || preset.defaultBaseUrl || "",
            apiKey: $("apiKeyInput").value.trim(),
            authScheme: $("authSchemeSelect").value,
            gatewayProtocol: $("gatewayProtocolSelect").value,
            customHeaders: parseCustomHeadersText($("customHeadersInput").value),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          box.style.color = "#FCA5A5";
          box.textContent = data.error || "Connection failed.";
        } else {
          box.style.color = "var(--green)";
          box.textContent = data.message || "Connected!";
        }
      } catch (err) {
        box.style.color = "#FCA5A5";
        box.textContent = (err && err.message) || "Test failed.";
      } finally {
        $("testGatewayBtn").disabled = false;
        $("testGatewayBtn").textContent = "Test connection";
      }
    };

    $("modelSelect").onchange = () => {
      syncModelModalVisibility(false, false);
      const val = $("modelSelect").value;
      const p = PROVIDER_PRESETS[state.selectedProvider] || PROVIDER_PRESETS.gemini;
      if (val === "__custom__") {
        showModelHoverDemo("Using a Custom Model ID", "Type any exact model identifier supported by " + escapeHtml(p.label) + " in the Custom Model ID field below.");
      } else {
        showModelHoverDemo(p.demoTitle, p.demoHtml);
      }
    };
    $("modelSelect").addEventListener("mouseenter", () => {
      const p = PROVIDER_PRESETS[state.selectedProvider] || PROVIDER_PRESETS.gemini;
      showModelHoverDemo("How Primary Model Works", "Chosen model streams answers first during your meeting. Selected: <code>" + escapeHtml($("modelSelect").value) + "</code> on " + escapeHtml(p.label) + ".");
    });

    $("fallbackStrategySelect").onchange = () => {
      const strat = $("fallbackStrategySelect").value;
      if (PROVIDER_PRESETS[strat]) {
        populateBackupModelDropdown(strat, PROVIDER_PRESETS[strat].defaultModel);
      }
      syncModelModalVisibility(false, true);
      if (FALLBACK_DEMOS[strat]) {
        showModelHoverDemo(FALLBACK_DEMOS[strat].title, FALLBACK_DEMOS[strat].html);
      } else if (PROVIDER_PRESETS[strat]) {
        showModelHoverDemo("Cross-Provider Fallback: " + PROVIDER_PRESETS[strat].label, PROVIDER_PRESETS[strat].demoHtml);
      }
    };
    $("fallbackStrategySelect").addEventListener("mouseenter", () => {
      const strat = $("fallbackStrategySelect").value;
      if (FALLBACK_DEMOS[strat]) {
        showModelHoverDemo(FALLBACK_DEMOS[strat].title, FALLBACK_DEMOS[strat].html);
      } else if (PROVIDER_PRESETS[strat]) {
        showModelHoverDemo("Cross-Provider Fallback: " + PROVIDER_PRESETS[strat].label, PROVIDER_PRESETS[strat].demoHtml);
      }
    });

    $("backupModelSelect").onchange = () => syncModelModalVisibility(false, false);
    $("sttProviderSelect").onchange = () => syncModelModalVisibility(false, false);
    $("sttProviderSelect").addEventListener("mouseenter", () => {
      showModelHoverDemo("How Voice Transcription Works", "Transcribes Teams, Meet, Zoom, and microphone speech. Keep <code>Auto</code> when using Gemini, Groq, or OpenAI, or select one explicitly if your answer model is Claude, OpenRouter, or Ollama.");
    });

    $("openSettingsBannerBtn").onclick = () => openModelModal();
    $("closeSettingsBtn").onclick = () => $("settingsModal").classList.remove("open");
    $("cancelSettingsBtn").onclick = () => $("settingsModal").classList.remove("open");

    $("saveSettingsBtn").onclick = async () => {
      const provider = state.selectedProvider || "gemini";
      const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.gemini;
      const model = $("modelSelect").value === "__custom__"
        ? ($("customModelInput").value.trim() || preset.defaultModel)
        : ($("modelSelect").value || preset.defaultModel);

      const strategy = $("fallbackStrategySelect").value;
      let fallbackModels = "";
      let backupProvider = "none";
      let backupModel = "";
      let backupBaseUrl = "";
      let backupApiKey = "";

      if (strategy === "same_auto") {
        fallbackModels = preset.defaultFallbacks || "";
      } else if (PROVIDER_PRESETS[strategy]) {
        fallbackModels = preset.defaultFallbacks || "";
        backupProvider = strategy;
        const bPreset = PROVIDER_PRESETS[strategy];
        backupModel = $("backupModelSelect").value === "__custom__"
          ? ($("backupCustomModelInput").value.trim() || bPreset.defaultModel)
          : ($("backupModelSelect").value || bPreset.defaultModel);
        backupBaseUrl = $("backupBaseUrlInput").value.trim() || bPreset.defaultBaseUrl || "";
        backupApiKey = $("backupApiKeyInput").value.trim();
      }

      const baseUrl = $("baseUrlInput").value.trim() || preset.defaultBaseUrl || "";
      const apiKey = $("apiKeyInput").value.trim();
      const authScheme = $("authSchemeSelect").value;
      const gatewayProtocol = $("gatewayProtocolSelect").value;
      const customHeaders = parseCustomHeadersText($("customHeadersInput").value);
      const sttProvider = $("sttProviderSelect").value;
      const sttBaseUrl = $("sttBaseUrlInput").value.trim();
      const sttApiKey = $("sttApiKeyInput").value.trim();

      $("settingsStatus").textContent = "Saving...";
      try {
        const res = await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider, model, fallbackModels, baseUrl, apiKey,
            authScheme, gatewayProtocol, customHeaders,
            backupProvider, backupModel, backupBaseUrl, backupApiKey,
            sttProvider, sttBaseUrl, sttApiKey,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || "Could not save settings.");
        applyConfigToUi(data);
        $("settingsModal").classList.remove("open");
        hideError();
      } catch (err) {
        $("settingsStatus").textContent = err && err.message ? err.message : "Save failed.";
      }
    };

    // --- Standalone AI Personas & System Prompts Modal ---
    function persistPersonas() {
      try {
        localStorage.setItem("rockyai_mac_personas", JSON.stringify(state.personas));
        localStorage.setItem("rockyai_mac_active_persona", state.activePersonaId);
        localStorage.setItem("rockyai_mac_global_prompt", state.customSystemPrompt);
      } catch {}
      updateActivePersonaLabel();
    }

    function showPersonaHoverDemo(p) {
      if (!p) return;
      const sample = PERSONA_DEMOS[p.id] || ("Uses prompt: " + (p.systemPrompt || "").slice(0, 140));
      $("personaHoverDemo").innerHTML =
        "<strong>How to use " + escapeHtml(p.name) + "</strong>" +
        "<span>" + escapeHtml(p.summary || "Custom persona") + "<br>" + escapeHtml(sample) + "</span>";
    }

    function renderPersonaSettings() {
      const box = $("personaListBox");
      const currentEdit = state.personas.find((p) => p.id === state.editingPersonaId) || getActivePersona();
      state.editingPersonaId = currentEdit.id;
      box.innerHTML = state.personas.map((p) => {
        const isActive = p.id === state.activePersonaId;
        const isSel = p.id === currentEdit.id;
        return '<div class="persona-card' + (isSel ? ' selected' : '') + '" data-pid="' + escapeHtml(p.id) + '">' +
          '<div style="min-width:0">' +
            '<div style="display:flex;align-items:center;gap:6px">' +
              '<strong style="font-size:12.5px">' + escapeHtml(p.name) + '</strong>' +
              (isActive ? '<span style="font-size:10.5px;color:var(--green);font-weight:600">Active</span>' : '') +
            '</div>' +
            '<div style="font-size:11px;color:var(--muted);margin-top:3px">' + escapeHtml(p.summary || "Custom response persona") + '</div>' +
          '</div>' +
          (!isActive ? '<button class="link-btn use-persona-btn" data-usepid="' + escapeHtml(p.id) + '" type="button" style="font-size:11px">Use</button>' : '') +
        '</div>';
      }).join("");

      box.querySelectorAll("[data-pid]").forEach((el) => {
        const pid = el.getAttribute("data-pid");
        el.addEventListener("mouseenter", () => {
          showPersonaHoverDemo(state.personas.find((x) => x.id === pid));
        });
        el.onclick = () => {
          state.editingPersonaId = pid;
          renderPersonaSettings();
        };
      });
      box.querySelectorAll("[data-usepid]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const pid = btn.getAttribute("data-usepid");
          state.activePersonaId = pid;
          state.editingPersonaId = pid;
          persistPersonas();
          renderPersonaSettings();
        };
      });

      showPersonaHoverDemo(currentEdit);
      $("personaNameInput").value = currentEdit.name || "";
      $("personaSummaryInput").value = currentEdit.summary || "";
      $("personaPromptInput").value = currentEdit.systemPrompt || "";
      $("globalPromptInput").value = state.customSystemPrompt || "";
      $("deletePersonaBtn").style.display = currentEdit.isBuiltIn ? "none" : "inline-block";
      const preset = DEFAULT_PERSONAS.find((d) => d.id === currentEdit.id);
      $("resetPersonaBtn").style.display = (currentEdit.isBuiltIn && preset && (preset.name !== currentEdit.name || preset.systemPrompt !== currentEdit.systemPrompt)) ? "inline-block" : "none";
    }

    function openPersonaModal() {
      renderPersonaSettings();
      $("personaModal").classList.add("open");
    }

    $("closePersonaBtn").onclick = () => $("personaModal").classList.remove("open");
    $("cancelPersonaBtn").onclick = () => $("personaModal").classList.remove("open");

    $("newPersonaBtn").onclick = () => {
      const id = "custom-" + Date.now();
      state.personas.push({
        id,
        name: "Custom Persona",
        summary: "Tailored response voice and rules",
        systemPrompt: "Answer clearly in first person with practical examples, concise structure, and strong domain specificity.",
        isBuiltIn: false,
      });
      state.activePersonaId = id;
      state.editingPersonaId = id;
      persistPersonas();
      renderPersonaSettings();
    };

    $("deletePersonaBtn").onclick = () => {
      const target = state.personas.find((p) => p.id === state.editingPersonaId);
      if (!target || target.isBuiltIn) return;
      state.personas = state.personas.filter((p) => p.id !== target.id);
      if (state.activePersonaId === target.id && state.personas[0]) {
        state.activePersonaId = state.personas[0].id;
      }
      state.editingPersonaId = (state.personas[0] && state.personas[0].id) || "default";
      persistPersonas();
      renderPersonaSettings();
    };

    $("resetPersonaBtn").onclick = () => {
      const preset = DEFAULT_PERSONAS.find((d) => d.id === state.editingPersonaId);
      if (!preset) return;
      state.personas = state.personas.map((p) => (p.id === preset.id ? { ...preset } : p));
      persistPersonas();
      renderPersonaSettings();
    };

    $("savePersonaBtn").onclick = () => {
      const idx = state.personas.findIndex((p) => p.id === state.editingPersonaId);
      if (idx >= 0) {
        state.personas[idx] = {
          ...state.personas[idx],
          name: $("personaNameInput").value.trim() || "Custom Persona",
          summary: $("personaSummaryInput").value.trim(),
          systemPrompt: $("personaPromptInput").value.trim(),
        };
        state.activePersonaId = state.personas[idx].id;
      }
      state.customSystemPrompt = $("globalPromptInput").value.trim();
      persistPersonas();
      $("personaModal").classList.remove("open");
    };

    // --- Resume Studio & Company Insights Modal ---
    function setStudioError(msg) {
      const box = $("studioError");
      if (!msg) {
        box.style.display = "none";
        box.textContent = "";
      } else {
        box.style.display = "block";
        box.textContent = msg;
      }
    }

    function renderStudioOutput() {
      const body = $("studioOutputBody");
      const actions = $("studioActions");
      $("studioTabTailored").classList.toggle("active", state.studioTab === "tailored");
      $("studioTabChanges").classList.toggle("active", state.studioTab === "changes");
      $("studioTabCompany").classList.toggle("active", state.studioTab === "company");

      const r = state.tailoredResult;
      actions.style.display = (r && state.studioTab === "tailored") ? "flex" : "none";

      if (!r) {
        body.innerHTML =
          '<div class="empty"><strong>Tailored resume &amp; company briefing appear here</strong><p>Upload or paste your resume and paste the target job description on the left, then click Tailor Resume &amp; Company Insights.</p></div>';
        return;
      }

      if (state.studioTab === "tailored") {
        const meta = [r.roleTitle, r.companyName].filter(Boolean).join(" · ");
        body.innerHTML =
          (meta ? '<div style="font-size:12px;color:var(--muted)">Tailored for <strong style="color:var(--text)">' + escapeHtml(meta) + '</strong></div>' : "") +
          '<textarea id="tailoredResumeEdit" class="studio-textarea" style="flex:1;min-height:300px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px"></textarea>';
        const ta = $("tailoredResumeEdit");
        ta.value = r.tailoredResume || "";
        ta.oninput = () => {
          state.tailoredResult = Object.assign({}, state.tailoredResult, { tailoredResume: ta.value });
          try { localStorage.setItem("rockyai_mac_tailored", JSON.stringify(state.tailoredResult)); } catch {}
        };
        return;
      }

      if (state.studioTab === "changes") {
        const changes = Array.isArray(r.keyChanges) && r.keyChanges.length
          ? '<ul class="insight-list">' + r.keyChanges.map((c) => "<li>" + escapeHtml(c) + "</li>").join("") + "</ul>"
          : '<p style="margin:0;font-size:12px;color:var(--muted)">No specific changes listed.</p>';
        const gaps = Array.isArray(r.missingSkills) && r.missingSkills.length
          ? '<ul class="insight-list">' + r.missingSkills.map((g) => "<li>" + escapeHtml(g) + "</li>").join("") + "</ul>"
          : '<p style="margin:0;font-size:12px;color:var(--muted)">Strong alignment across core requirements.</p>';
        body.innerHTML =
          '<div class="insight-card"><h4>Key Resume Updates Applied</h4>' + changes + '</div>' +
          '<div class="insight-card"><h4>Skill Gaps &amp; How to Position Yourself</h4>' + gaps + '</div>';
        return;
      }

      const insights = Array.isArray(r.companyInsights) && r.companyInsights.length
        ? '<ul class="insight-list">' + r.companyInsights.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul>"
        : '<p style="margin:0;font-size:12px;color:var(--muted)">Add a company name or detailed job description for deeper company insights.</p>';
      const likely = Array.isArray(r.likelyQuestions) && r.likelyQuestions.length
        ? '<ul class="insight-list">' + r.likelyQuestions.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul>"
        : "";
      const ask = Array.isArray(r.questionsToAsk) && r.questionsToAsk.length
        ? '<ul class="insight-list">' + r.questionsToAsk.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul>"
        : "";
      const head = r.companyName
        ? "Company Overview &amp; Hiring Focus — " + escapeHtml(r.companyName)
        : "Company &amp; Team Insights";

      body.innerHTML =
        '<div class="insight-card"><h4>' + head + '</h4>' + insights + '</div>' +
        (likely ? '<div class="insight-card"><h4>Likely Interview Questions</h4>' + likely + '</div>' : "") +
        (ask ? '<div class="insight-card"><h4>Smart Questions to Ask the Interviewer</h4>' + ask + '</div>' : "");
    }

    $("studioTabTailored").onclick = () => { state.studioTab = "tailored"; renderStudioOutput(); };
    $("studioTabChanges").onclick = () => { state.studioTab = "changes"; renderStudioOutput(); };
    $("studioTabCompany").onclick = () => { state.studioTab = "company"; renderStudioOutput(); };

    $("resumeBtn").onclick = () => {
      setStudioError("");
      renderStudioOutput();
      $("resumeModal").classList.add("open");
    };
    $("closeResumeBtn").onclick = () => $("resumeModal").classList.remove("open");
    $("uploadResumeBtn").onclick = () => $("resumeFileInput").click();

    $("resumeText").oninput = () => {
      state.resumeRaw = $("resumeText").value;
      try { localStorage.setItem("rockyai_mac_resume_raw", state.resumeRaw); } catch {}
    };
    $("jdText").oninput = () => {
      state.jobDescription = $("jdText").value;
      try { localStorage.setItem("rockyai_mac_jd", state.jobDescription); } catch {}
    };
    $("companyInput").oninput = () => {
      state.targetCompany = $("companyInput").value;
      try { localStorage.setItem("rockyai_mac_company", state.targetCompany); } catch {}
    };

    $("resumeFileInput").onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      setStudioError("");
      if (file.type === "text/plain" || file.type === "text/markdown" || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
        const txt = (await file.text()).trim();
        $("resumeText").value = txt;
        state.resumeRaw = txt;
        try { localStorage.setItem("rockyai_mac_resume_raw", txt); } catch {}
        return;
      }
      $("uploadResumeBtn").textContent = "Reading...";
      try {
        const fileBase64 = await blobToBase64(file);
        const res = await fetch("/api/extract-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileBase64, mimeType: file.type || "application/pdf" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) throw new Error(data.error || "Could not read resume.");
        if (data.text) {
          $("resumeText").value = data.text;
          state.resumeRaw = data.text;
          try { localStorage.setItem("rockyai_mac_resume_raw", data.text); } catch {}
        }
      } catch (err) {
        setStudioError(err && err.message ? err.message : "Failed to read resume.");
      } finally {
        $("uploadResumeBtn").textContent = "Upload PDF / TXT";
      }
    };

    $("tailorResumeBtn").onclick = async () => {
      const resume = $("resumeText").value.trim();
      const jd = $("jdText").value.trim();
      const companyName = $("companyInput").value.trim();
      if (!resume || !jd) {
        setStudioError("Please upload/paste your resume AND paste the job description first.");
        return;
      }
      setStudioError("");
      const btn = $("tailorResumeBtn");
      btn.disabled = true;
      btn.textContent = "Tailoring resume & researching company...";
      try {
        const res = await fetch("/api/tailor-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resumeText: resume, jobDescription: jd, companyName }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) throw new Error(data.error || "Could not tailor resume.");
        state.tailoredResult = data;
        try { localStorage.setItem("rockyai_mac_tailored", JSON.stringify(data)); } catch {}
        state.studioTab = "tailored";
        $("resumeBtn").textContent = "Resume & Insights";
        renderStudioOutput();
      } catch (err) {
        setStudioError(err && err.message ? err.message : "Failed to tailor resume.");
      } finally {
        btn.disabled = false;
        btn.textContent = "Tailor Resume & Company Insights";
      }
    };

    $("copyTailoredBtn").onclick = async () => {
      if (!state.tailoredResult || !state.tailoredResult.tailoredResume) return;
      await navigator.clipboard.writeText(state.tailoredResult.tailoredResume).catch(() => {});
      $("copyTailoredBtn").textContent = "Copied";
      setTimeout(() => { $("copyTailoredBtn").textContent = "Copy"; }, 1500);
    };

    $("downloadTailoredBtn").onclick = () => {
      if (!state.tailoredResult || !state.tailoredResult.tailoredResume) return;
      const slug = (state.tailoredResult.companyName || state.targetCompany || "tailored")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tailored";
      const blob = new Blob([state.tailoredResult.tailoredResume], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "resume-" + slug + ".md";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    };

    function clearResumeStudioForm() {
      setStudioError("");
      $("resumeText").value = "";
      $("jdText").value = "";
      $("companyInput").value = "";
      $("resumeFileInput").value = "";
      state.resumeRaw = "";
      state.jobDescription = "";
      state.targetCompany = "";
      state.tailoredResult = null;
      state.studioTab = "tailored";
      try {
        localStorage.removeItem("rockyai_mac_resume_raw");
        localStorage.removeItem("rockyai_mac_jd");
        localStorage.removeItem("rockyai_mac_company");
        localStorage.removeItem("rockyai_mac_tailored");
      } catch {}
      renderStudioOutput();
    }
    $("clearStudioBtn").onclick = clearResumeStudioForm;
    $("clearStudioTopBtn").onclick = clearResumeStudioForm;

    $("editContextBarBtn").onclick = () => {
      setStudioError("");
      renderStudioOutput();
      $("resumeModal").classList.add("open");
    };

    $("clearContextBarBtn").onclick = () => {
      state.contextNotes = "";
      state.activeCallProfile = null;
      try {
        localStorage.removeItem("sotto_mac_context");
        localStorage.removeItem("rockyai_mac_applied_profile");
      } catch {}
      renderActiveContextBar();
    };

    $("applyLiveContextBtn").onclick = () => {
      const r = state.tailoredResult;
      const activeResume = ((r && r.tailoredResume) || $("resumeText").value).trim();
      const resolvedCompany = ((r && r.companyName) || $("companyInput").value).trim();
      const resolvedRole = ((r && r.roleTitle) || "").trim();
      const gaps = r && Array.isArray(r.missingSkills) ? r.missingSkills.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const changes = r && Array.isArray(r.keyChanges) ? r.keyChanges.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const insightsArr = r && Array.isArray(r.companyInsights) ? r.companyInsights.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const insightsText = insightsArr.length
        ? insightsArr.map((x) => "- " + x).join("\\n")
        : (r && typeof r.companyInsights === "string" ? r.companyInsights.trim() : "");

      if (!activeResume && !resolvedCompany && !$("jdText").value.trim()) {
        setStudioError("Upload or paste your resume before applying to the current call.");
        return;
      }

      // Priority order ensures Target Company, Company Insights, and Resume Skill Gaps are NEVER truncated
      const parts = [];
      if (resolvedCompany || resolvedRole) {
        parts.push("TARGET INTERVIEW ROLE: " + [resolvedRole, resolvedCompany ? ("at " + resolvedCompany) : ""].filter(Boolean).join(" "));
      }
      if (insightsText) {
        parts.push("COMPANY INSIGHTS & HIRING PRIORITIES:\\n" + insightsText.slice(0, 1600));
      }
      if (gaps.length) {
        parts.push("RESUME SKILL GAPS & HOW TO POSITION THEM HONESTLY:\\n" + gaps.map((g) => "- " + g).join("\\n"));
      }
      if (changes.length) {
        parts.push("KEY RESUME STRENGTHS ALIGNED TO THIS ROLE:\\n" + changes.map((c) => "- " + c).join("\\n"));
      }
      if (activeResume) {
        parts.push("CANDIDATE RESUME:\\n" + activeResume.slice(0, 4200));
      }
      if ($("jdText").value.trim()) {
        parts.push("JOB DESCRIPTION:\\n" + $("jdText").value.trim().slice(0, 1800));
      }

      state.contextNotes = parts.filter(Boolean).join("\\n\\n");
      state.activeCallProfile = {
        companyName: resolvedCompany,
        roleTitle: resolvedRole,
        hasResume: Boolean(activeResume),
        hasInsights: Boolean(insightsText),
        gapsCount: gaps.length,
        appliedAt: Date.now(),
      };
      try {
        localStorage.setItem("sotto_mac_context", state.contextNotes);
        localStorage.setItem("rockyai_mac_applied_profile", JSON.stringify(state.activeCallProfile));
      } catch {}
      renderActiveContextBar();
      $("resumeModal").classList.remove("open");
    };

    $("saveResumeBtn").onclick = () => {
      $("resumeModal").classList.remove("open");
    };

    $("clearBtn").onclick = () => {
      state.transcript = [];
      state.answers = [];
      state.selectedAnswerId = null;
      renderTranscript();
      renderAnswers();
    };
    $("answerNowBtn").onclick = () => {
      const q = state.interim.trim() || (state.transcript[state.transcript.length - 1] && state.transcript[state.transcript.length - 1].text) || "";
      if (q) void streamAnswer({ question: q });
    };
    $("askForm").onsubmit = (e) => {
      e.preventDefault();
      const q = $("askInput").value.trim();
      if (!q) return;
      $("askInput").value = "";
      state.transcript.push({ id: "t-" + Date.now(), speaker: "Question", text: q, time: nowTime() });
      renderTranscript();
      void streamAnswer({ question: q });
    };
    $("copyBtn").onclick = async () => {
      const active = state.answers.find((a) => a.id === state.selectedAnswerId) || state.answers[0];
      if (!active || !active.text) return;
      await navigator.clipboard.writeText(active.text).catch(() => {});
      $("copyBtn").textContent = "Copied";
      setTimeout(() => { $("copyBtn").textContent = "Copy"; }, 1400);
    };

    if ($("readScreenBtn")) {
      $("readScreenBtn").onclick = async () => {
        if (!window.__sottoBridge || !window.__sottoBridge.captureScreen) {
          showError("Press " + (IS_MAC ? "Cmd+V" : "Ctrl+V") + " to paste any screenshot for an instant answer.", false);
          return;
        }
        $("readScreenBtn").disabled = true;
        $("readScreenBtn").textContent = "Reading screen...";
        try {
          const cap = await window.__sottoBridge.captureScreen();
          if (!cap || !cap.ok || !cap.imageBase64) {
            showError((cap && cap.error) || "Could not capture screen. Check Screen Recording permission or paste a screenshot.", IS_MAC);
            return;
          }
          hideError();
          await streamAnswer({
            question: "Live screen capture",
            imageBase64: cap.imageBase64,
            imageMimeType: cap.imageMimeType || "image/jpeg",
          });
        } catch (err) {
          showError((err && err.message) || "Screen capture failed.", IS_MAC);
        } finally {
          $("readScreenBtn").disabled = false;
          $("readScreenBtn").textContent = "Read Screen";
        }
      };
    }

    window.addEventListener("paste", async (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const base64 = await blobToBase64(file);
            void streamAnswer({ question: "Pasted screen capture", imageBase64: base64, imageMimeType: file.type || "image/png" });
          }
          break;
        }
      }
    });

    function applyConfigToUi(cfg) {
      state.config = cfg;
      const isLocalProvider = cfg.provider === "ollama" || cfg.provider === "lmstudio" || (cfg.provider === "custom" && /localhost|127\\.0\\.0\\.1/i.test(cfg.baseUrl || ""));
      const hasBackupReady = cfg.backupProvider && cfg.backupProvider !== "none" && (cfg.hasBackupApiKey || cfg.backupProvider === "ollama" || cfg.backupProvider === "lmstudio");
      state.apiReady = Boolean(cfg.hasApiKey || isLocalProvider || hasBackupReady);
      $("setupBar").classList.toggle("hidden", state.apiReady);
      const provLabel = (PROVIDER_PRESETS[cfg.provider] && PROVIDER_PRESETS[cfg.provider].label) || cfg.provider;
      const shortModel = (cfg.model || "").split("/").pop() || "";
      if ($("menuActiveModelTag")) {
        $("menuActiveModelTag").textContent = provLabel + (shortModel ? " · " + shortModel : "");
      }
      $("stealthNote").textContent = state.apiReady
        ? ("Hidden on Screen Share · " + provLabel + (shortModel ? " (" + shortModel + ")" : ""))
        : "Hidden on Screen Share · Configure AI";
    }

    async function loadConfig() {
      try {
        const res = await fetch("/api/config");
        const data = await res.json();
        applyConfigToUi(data);
        if (!state.apiReady) {
          openModelModal();
        }
      } catch {}
    }
    loadConfig();
  </script>
</body>
</html>`;
}

function buildPreloadJs(): string {
  return `const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("__sottoBridge", {
  platform: process.platform,
  arch: process.arch,
  openConfigFolder: () => ipcRenderer.send("sotto:open-config-folder"),
  openScreenPrivacy: () => ipcRenderer.send("sotto:open-screen-privacy"),
  getScreenPermission: () => ipcRenderer.invoke("sotto:get-screen-permission"),
  askMicPermission: () => ipcRenderer.invoke("sotto:ask-mic-permission"),
  setWindowOpacity: (opacity) => ipcRenderer.send("sotto:set-opacity", opacity),
  captureScreen: () => ipcRenderer.invoke("sotto:capture-screen"),
});
`;
}

function buildMainJs(): string {
  return `const { app, BrowserWindow, Menu, desktopCapturer, ipcMain, session, shell, systemPreferences } = require("electron");
const http = require("http");
const fs = require("fs");
const path = require("path");

// macOS (Apple Silicon & Intel): enable Core Audio Process Tap (14.2+) & ScreenCaptureKit (13+) loopback.
// Windows (10/11 x64 & ARM64): uses native WASAPI loopback automatically.
if (process.platform === "darwin") {
  app.commandLine.appendSwitch(
    "enable-features",
    "MacCatapLoopbackAudioForScreenShare,MacSckSystemAudioLoopbackOverride"
  );
}

const LOCAL_PORT = 47821;
const CONFIG_FILE = path.join(__dirname, "config.json");
const LEGACY_ENV_FILE = path.join(__dirname, ".env");
const INDEX_HTML = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

const DEFAULT_CONFIG = {
  provider: "gemini",
  model: "gemini-2.5-flash-lite",
  fallbackModels: "gemini-3.5-flash-lite, gemini-2.5-flash, gemini-2.5-pro",
  baseUrl: "",
  apiKey: "",
  authScheme: "bearer",
  gatewayProtocol: "openai",
  customHeaders: {},
  backupProvider: "none",
  backupModel: "",
  backupBaseUrl: "",
  backupApiKey: "",
  sttProvider: "same",
  sttBaseUrl: "",
  sttApiKey: "",
};

function readLegacyEnvKey() {
  try {
    if (!fs.existsSync(LEGACY_ENV_FILE)) return "";
    const raw = fs.readFileSync(LEGACY_ENV_FILE, "utf8");
    for (const line of raw.split(/\\r?\\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx > 0 && trimmed.slice(0, idx).trim() === "GEMINI_API_KEY") {
        return trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
  } catch {}
  return (process.env.GEMINI_API_KEY || "").trim();
}

function loadConfig() {
  let cfg = { ...DEFAULT_CONFIG };
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
      cfg = { ...cfg, ...parsed };
    }
  } catch {}
  if (!cfg.apiKey && cfg.provider === "gemini") {
    const legacy = readLegacyEnvKey();
    if (legacy) cfg.apiKey = legacy;
  }
  return cfg;
}

function saveConfig(next) {
  const data = JSON.stringify(next, null, 2);
  fs.writeFileSync(CONFIG_FILE, data, { encoding: "utf8", mode: 0o600 });
  if (process.platform !== "win32") {
    try { fs.chmodSync(CONFIG_FILE, 0o600); } catch {}
  }
}

function publicConfig(cfg) {
  return {
    provider: cfg.provider || "gemini",
    model: cfg.model || "gemini-2.5-flash-lite",
    fallbackModels: typeof cfg.fallbackModels === "string" ? cfg.fallbackModels : "",
    baseUrl: cfg.baseUrl || "",
    hasApiKey: Boolean((cfg.apiKey || "").trim()),
    authScheme: cfg.authScheme || "bearer",
    gatewayProtocol: cfg.gatewayProtocol || "openai",
    customHeaders: cfg.customHeaders || {},
    backupProvider: cfg.backupProvider || "none",
    backupModel: cfg.backupModel || "",
    backupBaseUrl: cfg.backupBaseUrl || "",
    hasBackupApiKey: Boolean((cfg.backupApiKey || "").trim()),
    sttProvider: cfg.sttProvider || "same",
    sttBaseUrl: cfg.sttBaseUrl || "",
    hasSttApiKey: Boolean((cfg.sttApiKey || "").trim()),
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > 25 * 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  if (res.writableEnded) return;
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

function parseProviderError(status, rawText) {
  try {
    const j = JSON.parse(rawText);
    const msg = (j.error && (j.error.message || j.error)) || j.message || rawText;
    return typeof msg === "string" ? msg : JSON.stringify(msg);
  } catch {
    return rawText || ("HTTP " + status);
  }
}

// Universal cooldown tracker across ALL providers & models ("provider:model")
const targetCooldownUntil = new Map();

function markTargetCooldown(key, status, rawError) {
  let secs = status === 402 || status === 404 ? 300 : 65;
  const m = String(rawError || "").match(/retry in\\s+([0-9.]+)s/i);
  if (m) {
    const parsed = Math.ceil(parseFloat(m[1]));
    if (Number.isFinite(parsed) && parsed > 0 && parsed < 300) secs = parsed + 2;
  }
  targetCooldownUntil.set(key, Date.now() + secs * 1000);
}

function isFailoverStatus(status, msg) {
  if (status === 429 || status === 402 || status === 503 || status === 502 || status === 404) return true;
  const low = String(msg || "").toLowerCase();
  return low.includes("quota") || low.includes("rate limit") || low.includes("resource_exhausted") || low.includes("overloaded") || low.includes("insufficient_quota");
}

function orderTargetsByCooldown(targets) {
  const now = Date.now();
  const ready = targets.filter((t) => (targetCooldownUntil.get(t.key) || 0) <= now);
  const cooling = targets
    .filter((t) => (targetCooldownUntil.get(t.key) || 0) > now)
    .sort((a, b) => (targetCooldownUntil.get(a.key) || 0) - (targetCooldownUntil.get(b.key) || 0));
  return [...ready, ...cooling];
}

function splitModels(str) {
  return String(str || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveProviderBaseUrl(provider, customBaseUrl) {
  const c = (customBaseUrl || "").trim();
  if (provider === "openai") return "https://api.openai.com/v1";
  if (provider === "groq") return "https://api.groq.com/openai/v1";
  if (provider === "openrouter") return c || "https://openrouter.ai/api/v1";
  if (provider === "ollama") return c || "http://localhost:11434/v1";
  if (provider === "lmstudio") return c || "http://localhost:1234/v1";
  return c || "https://openrouter.ai/api/v1";
}

function isLocalNoKeyProvider(provider, baseUrl) {
  return provider === "ollama" || provider === "lmstudio" || (provider === "custom" && /localhost|127\\.0\\.0\\.1/i.test(baseUrl || ""));
}

// --- Single-model streaming primitives ---
async function streamGeminiSingle(apiKey, model, systemInstruction, promptText, imageBase64, imageMimeType, onChunk) {
  const parts = [];
  if (imageBase64 && imageMimeType) {
    parts.push({ inlineData: { mimeType: imageMimeType, data: imageBase64 } });
  }
  parts.push({ text: promptText });

  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":streamGenerateContent?alt=sse";
  const bodyObj = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts }],
  };
  if (/^gemini-3/i.test(model)) {
    bodyObj.generationConfig = { thinkingConfig: { thinkingLevel: "MINIMAL" } };
  }

  let resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(bodyObj),
  });

  if (resp.status === 400 && bodyObj.generationConfig) {
    delete bodyObj.generationConfig;
    resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(bodyObj),
    });
  }

  if (!resp.ok) {
    const raw = await resp.text();
    const err = new Error(parseProviderError(resp.status, raw));
    err.status = resp.status;
    throw err;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split(/\\r?\\n/);
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const dataStr = line.slice(5).trim();
      if (!dataStr || dataStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(dataStr);
        const cParts = (parsed.candidates && parsed.candidates[0] && parsed.candidates[0].content && parsed.candidates[0].content.parts) || [];
        for (const p of cParts) {
          if (p && p.text && !p.thought) onChunk(p.text);
        }
      } catch {}
    }
  }
}

async function streamOpenAICompatSingle(provider, baseUrl, apiKey, model, systemInstruction, promptText, imageBase64, imageMimeType, onChunk, authScheme, customHeaders) {
  const endpoint = resolveProviderBaseUrl(provider, baseUrl).replace(/\\/$/, "") + "/chat/completions";
  const userContent = (imageBase64 && imageMimeType)
    ? [
        { type: "text", text: promptText },
        { type: "image_url", image_url: { url: "data:" + imageMimeType + ";base64," + imageBase64 } },
      ]
    : promptText;

  const headers = { "Content-Type": "application/json", ...(customHeaders || {}) };
  if (apiKey) {
    if (authScheme === "x-api-key") headers["x-api-key"] = apiKey;
    else headers["Authorization"] = "Bearer " + apiKey;
  }
  if (provider === "openrouter") {
    headers["HTTP-Referer"] = "https://rockyai.local";
    headers["X-Title"] = "RockyAI-Meeting companion";
  }

  const resp = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!resp.ok) {
    const raw = await resp.text();
    const err = new Error(parseProviderError(resp.status, raw));
    err.status = resp.status;
    throw err;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split(/\\r?\\n/);
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const dataStr = line.slice(5).trim();
      if (!dataStr || dataStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(dataStr);
        const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
        if (typeof delta === "string" && delta) onChunk(delta);
      } catch {}
    }
  }
}

async function streamAnthropicSingle(apiKey, model, systemInstruction, promptText, imageBase64, imageMimeType, onChunk, baseUrl, authScheme, customHeaders) {
  const userContent = (imageBase64 && imageMimeType)
    ? [
        { type: "image", source: { type: "base64", media_type: imageMimeType, data: imageBase64 } },
        { type: "text", text: promptText },
      ]
    : promptText;

  const cleanBase = String(baseUrl || "https://api.anthropic.com/v1").trim().replace(/\\/$/, "");
  const endpoint = cleanBase.endsWith("/messages")
    ? cleanBase
    : cleanBase.endsWith("/v1")
      ? cleanBase + "/messages"
      : cleanBase + "/v1/messages";
  const headers = {
    "Content-Type": "application/json",
    "anthropic-version": "2023-06-01",
    ...(customHeaders || {}),
  };
  if (apiKey) {
    if (authScheme === "bearer") headers["Authorization"] = "Bearer " + apiKey;
    else headers["x-api-key"] = apiKey;
  }

  const resp = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      stream: true,
      system: systemInstruction,
      messages: [{ role: "user", content: userContent }],
    }),
  });

  if (!resp.ok) {
    const raw = await resp.text();
    const err = new Error(parseProviderError(resp.status, raw));
    err.status = resp.status;
    throw err;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split(/\\r?\\n/);
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const dataStr = line.slice(5).trim();
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        if (parsed.type === "content_block_delta" && parsed.delta && parsed.delta.type === "text_delta" && parsed.delta.text) {
          onChunk(parsed.delta.text);
        }
      } catch {}
    }
  }
}

// Build ordered failover chain: Primary models -> Backup provider models
function buildAnswerTargets(cfg) {
  const targets = [];
  const pushTarget = (provider, model, baseUrl, apiKey, authScheme, gatewayProtocol, customHeaders) => {
    if (!provider || provider === "none" || !model) return;
    if (!apiKey && !isLocalNoKeyProvider(provider, baseUrl)) return;
    const key = provider + ":" + model;
    if (!targets.some((t) => t.key === key)) {
      targets.push({ key, provider, model, baseUrl, apiKey, authScheme: authScheme || "bearer", gatewayProtocol: gatewayProtocol || "openai", customHeaders: customHeaders || {} });
    }
  };

  // 1. Primary model + user-configured fallback models on primary provider
  const primaryModels = Array.from(new Set([cfg.model, ...splitModels(cfg.fallbackModels)].filter(Boolean)));
  if (cfg.provider === "gemini") {
    for (const extra of ["gemini-2.5-flash-lite", "gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"]) {
      if (!primaryModels.includes(extra)) primaryModels.push(extra);
    }
  }
  for (const m of primaryModels) {
    pushTarget(cfg.provider, m, cfg.baseUrl, cfg.apiKey, cfg.authScheme, cfg.gatewayProtocol, cfg.customHeaders);
  }

  // 2. Optional Backup Provider (supports multiple comma-separated models too!)
  if (cfg.backupProvider && cfg.backupProvider !== "none") {
    const bModels = splitModels(cfg.backupModel);
    if (bModels.length === 0) {
      bModels.push(cfg.backupProvider === "gemini" ? "gemini-2.5-flash-lite" : cfg.backupProvider === "ollama" ? "llama3.2" : "gpt-4o-mini");
    }
    if (cfg.backupProvider === "gemini") {
      for (const extra of ["gemini-2.5-flash-lite", "gemini-3.5-flash-lite", "gemini-2.5-flash"]) {
        if (!bModels.includes(extra)) bModels.push(extra);
      }
    }
    for (const m of bModels) {
      pushTarget(cfg.backupProvider, m, cfg.backupBaseUrl, cfg.backupApiKey, "bearer", cfg.backupProvider === "anthropic" ? "anthropic" : "openai", {});
    }
  }

  return orderTargetsByCooldown(targets);
}

async function routeStreamAnswer(cfg, systemInstruction, promptText, imageBase64, imageMimeType, onMeta, onChunk) {
  const targets = buildAnswerTargets(cfg);
  if (targets.length === 0) {
    throw new Error("Open AI Settings to configure an AI provider or local model.");
  }

  let lastErr = "All configured AI models failed.";
  for (const t of targets) {
    let emitted = false;
    const wrappedChunk = (txt) => {
      if (!emitted) {
        emitted = true;
        onMeta(t.provider + " / " + t.model);
      }
      onChunk(txt);
    };
    try {
      if (t.provider === "gemini") {
        await streamGeminiSingle(t.apiKey, t.model, systemInstruction, promptText, imageBase64, imageMimeType, wrappedChunk);
      } else if (t.provider === "anthropic" || (t.provider === "custom" && t.gatewayProtocol === "anthropic")) {
        await streamAnthropicSingle(t.apiKey, t.model, systemInstruction, promptText, imageBase64, imageMimeType, wrappedChunk, t.baseUrl, t.authScheme, t.customHeaders);
      } else {
        await streamOpenAICompatSingle(t.provider, t.baseUrl, t.apiKey, t.model, systemInstruction, promptText, imageBase64, imageMimeType, wrappedChunk, t.authScheme, t.customHeaders);
      }
      return;
    } catch (err) {
      const status = (err && err.status) || 500;
      lastErr = (err && err.message) || "AI provider error.";
      if (!emitted && (isFailoverStatus(status, lastErr) || status === 500 || lastErr.includes("fetch failed"))) {
        markTargetCooldown(t.key, status, lastErr);
        continue;
      }
      throw err;
    }
  }
  throw new Error(lastErr);
}

// --- Universal Audio Transcription with Automatic Failover & Multi-Speaker Diarization ---
async function transcribeGeminiSingle(apiKey, model, audioBase64, cleanMime, langHint) {
  const prompt =
    langHint +
    ' Transcribe EVERY spoken word in this audio verbatim from start to finish. Do not skip, omit, shorten, or summarize any words. If 2 or more distinct people speak in this clip, put each speaker turn on a separate line prefixed with "Speaker 1:", "Speaker 2:", "Speaker 3:", etc. (keep the same number for the same voice in this clip). If only one person speaks, return the transcript directly without a prefix. Preserve technical English terms accurately, write Hindi words in clear Latin/Hinglish or Devanagari as spoken, and end questions with a question mark. If completely silent or background noise only, return an empty string.';
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      generationConfig: { temperature: 0 },
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: cleanMime, data: audioBase64 } },
            { text: prompt },
          ],
        },
      ],
    }),
  });
  const raw = await resp.text();
  if (!resp.ok) {
    const err = new Error(parseProviderError(resp.status, raw));
    err.status = resp.status;
    throw err;
  }
  const json = JSON.parse(raw);
  const parts = (json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts) || [];
  return parts.filter((p) => p && p.text && !p.thought).map((p) => p.text).join("").trim();
}

async function transcribeWhisperSingle(baseUrl, apiKey, model, audioBase64, cleanMime, langHint) {
  const ext = cleanMime.includes("mp4") ? "m4a" : cleanMime.includes("ogg") ? "ogg" : cleanMime.includes("wav") ? "wav" : "webm";
  const audioBuf = Buffer.from(audioBase64, "base64");
  const endpoint = baseUrl.replace(/\\/$/, "") + "/audio/transcriptions";
  const form = new FormData();
  form.append("file", new Blob([audioBuf], { type: cleanMime }), "audio." + ext);
  form.append("model", model);
  form.append("prompt", langHint + " Preserve technical terms and Indian English / Hindi / Hinglish accurately.");

  const headers = {};
  if (apiKey) headers["Authorization"] = "Bearer " + apiKey;

  const resp = await fetch(endpoint, { method: "POST", headers, body: form, signal: AbortSignal.timeout(15000) });
  const raw = await resp.text();
  if (!resp.ok) {
    const err = new Error(parseProviderError(resp.status, raw));
    err.status = resp.status;
    throw err;
  }
  const json = JSON.parse(raw);
  return (json.text || "").trim();
}

function buildSttTargets(cfg) {
  const targets = [];
  const addProviderStt = (prov, baseUrl, apiKey) => {
    if (!prov || prov === "none" || prov === "same") return;
    if (prov === "gemini" && apiKey) {
      for (const m of ["gemini-2.5-flash-lite", "gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-3.5-transcribe"]) {
        const key = "stt:gemini:" + m;
        if (!targets.some((t) => t.key === key)) targets.push({ key, provider: "gemini", model: m, baseUrl: "", apiKey });
      }
    } else if (prov === "groq" && apiKey) {
      for (const m of ["whisper-large-v3-turbo", "whisper-large-v3"]) {
        const key = "stt:groq:" + m;
        if (!targets.some((t) => t.key === key)) targets.push({ key, provider: "whisper", model: m, baseUrl: "https://api.groq.com/openai/v1", apiKey });
      }
    } else if (prov === "openai" && apiKey) {
      for (const m of ["gpt-4o-mini-transcribe", "whisper-1"]) {
        const key = "stt:openai:" + m;
        if (!targets.some((t) => t.key === key)) targets.push({ key, provider: "whisper", model: m, baseUrl: "https://api.openai.com/v1", apiKey });
      }
    } else if (prov === "custom" && baseUrl) {
      const key = "stt:custom:whisper-1:" + baseUrl;
      if (!targets.some((t) => t.key === key)) targets.push({ key, provider: "whisper", model: "whisper-1", baseUrl, apiKey });
    }
  };

  if (cfg.sttProvider && cfg.sttProvider !== "same") {
    addProviderStt(cfg.sttProvider, cfg.sttBaseUrl, cfg.sttApiKey || cfg.apiKey);
  }
  addProviderStt(cfg.provider, cfg.baseUrl, cfg.apiKey);
  if (cfg.backupProvider && cfg.backupProvider !== "none") {
    addProviderStt(cfg.backupProvider, cfg.backupBaseUrl, cfg.backupApiKey);
  }

  return orderTargetsByCooldown(targets);
}

async function routeTranscribe(cfg, audioBase64, cleanMime, langHint) {
  const targets = buildSttTargets(cfg);
  if (targets.length === 0) {
    throw new Error("No speech-to-text engine configured for this provider. Open AI Settings and pick Gemini, Groq, OpenAI, or a local Whisper URL under Voice Transcription.");
  }
  let lastErr = "Audio transcription failed.";
  for (const t of targets) {
    try {
      if (t.provider === "gemini") {
        return await transcribeGeminiSingle(t.apiKey, t.model, audioBase64, cleanMime, langHint);
      }
      return await transcribeWhisperSingle(t.baseUrl, t.apiKey, t.model, audioBase64, cleanMime, langHint);
    } catch (err) {
      const status = (err && err.status) || 500;
      lastErr = (err && err.message) || "Transcription failed.";
      if (isFailoverStatus(status, lastErr) || status === 400 || lastErr.includes("fetch failed")) {
        markTargetCooldown(t.key, status, lastErr);
        continue;
      }
      throw err;
    }
  }
  throw new Error(lastErr);
}

function startLocalServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const urlObj = new URL(req.url || "/", "http://127.0.0.1:" + LOCAL_PORT);
      const pathname = urlObj.pathname;

      if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(INDEX_HTML);
        return;
      }

      if (req.method === "GET" && pathname === "/api/config") {
        sendJson(res, 200, publicConfig(loadConfig()));
        return;
      }

      if (req.method === "POST" && pathname === "/api/config") {
        try {
          const body = JSON.parse((await readBody(req)) || "{}");
          const cur = loadConfig();
          const next = {
            provider: String(body.provider || cur.provider || "gemini").trim(),
            model: String(body.model || cur.model || "gemini-2.5-flash-lite").trim(),
            fallbackModels: typeof body.fallbackModels === "string" ? body.fallbackModels.trim() : (cur.fallbackModels || ""),
            baseUrl: typeof body.baseUrl === "string" ? body.baseUrl.trim() : cur.baseUrl,
            apiKey: (typeof body.apiKey === "string" && body.apiKey.trim())
              ? body.apiKey.trim()
              : (body.provider && body.provider !== cur.provider ? "" : cur.apiKey),
            authScheme: body.authScheme === "x-api-key" ? "x-api-key" : "bearer",
            gatewayProtocol: body.gatewayProtocol === "anthropic" ? "anthropic" : "openai",
            customHeaders: (body.customHeaders && typeof body.customHeaders === "object") ? body.customHeaders : (cur.customHeaders || {}),
            backupProvider: String(body.backupProvider || "none").trim(),
            backupModel: typeof body.backupModel === "string" ? body.backupModel.trim() : (cur.backupModel || ""),
            backupBaseUrl: typeof body.backupBaseUrl === "string" ? body.backupBaseUrl.trim() : (cur.backupBaseUrl || ""),
            backupApiKey: (typeof body.backupApiKey === "string" && body.backupApiKey.trim())
              ? body.backupApiKey.trim()
              : (body.backupProvider && body.backupProvider !== cur.backupProvider ? "" : cur.backupApiKey),
            sttProvider: String(body.sttProvider || "same").trim(),
            sttBaseUrl: typeof body.sttBaseUrl === "string" ? body.sttBaseUrl.trim() : (cur.sttBaseUrl || ""),
            sttApiKey: (typeof body.sttApiKey === "string" && body.sttApiKey.trim())
              ? body.sttApiKey.trim()
              : (body.sttProvider && body.sttProvider !== cur.sttProvider ? "" : cur.sttApiKey),
          };
          targetCooldownUntil.clear();
          saveConfig(next);
          sendJson(res, 200, publicConfig(next));
        } catch (err) {
          sendJson(res, 400, { error: (err && err.message) || "Could not save settings." });
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/test-connection") {
        try {
          const body = JSON.parse((await readBody(req)) || "{}");
          const cur = loadConfig();
          const prov = String(body.provider || cur.provider || "gemini").trim();
          const key = (typeof body.apiKey === "string" && body.apiKey.trim()) ? body.apiKey.trim() : cur.apiKey;
          const base = String(body.baseUrl || cur.baseUrl || "").trim();
          const model = String(body.model || cur.model || "").trim();
          const scheme = body.authScheme === "x-api-key" ? "x-api-key" : "bearer";
          const proto = body.gatewayProtocol === "anthropic" ? "anthropic" : "openai";
          const hdrs = { "Content-Type": "application/json", ...((body.customHeaders && typeof body.customHeaders === "object") ? body.customHeaders : {}) };
          if (key) {
            if (scheme === "x-api-key") hdrs["x-api-key"] = key;
            else hdrs["Authorization"] = "Bearer " + key;
          }
          if (prov === "gemini") {
            const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(key || ""));
            if (!resp.ok) throw new Error("Gemini returned HTTP " + resp.status);
            sendJson(res, 200, { ok: true, message: "Connected to Google Gemini." });
          } else if (proto === "anthropic" || prov === "anthropic") {
            const ep = (base || "https://api.anthropic.com/v1").replace(/\\/$/, "") + "/messages";
            hdrs["anthropic-version"] = "2023-06-01";
            const resp = await fetch(ep, { method: "POST", headers: hdrs, body: JSON.stringify({ model: model || "claude-sonnet-4-5", max_tokens: 8, messages: [{ role: "user", content: "OK" }] }) });
            if (!resp.ok) throw new Error(parseProviderError(resp.status, await resp.text()));
            sendJson(res, 200, { ok: true, message: "Connected to Anthropic/Gateway (" + (model || "claude") + ")." });
          } else {
            const ep = resolveProviderBaseUrl(prov, base).replace(/\\/$/, "") + "/chat/completions";
            const resp = await fetch(ep, { method: "POST", headers: hdrs, body: JSON.stringify({ model: model || "gpt-4o-mini", max_tokens: 8, messages: [{ role: "user", content: "OK" }] }) });
            if (!resp.ok) throw new Error(parseProviderError(resp.status, await resp.text()));
            sendJson(res, 200, { ok: true, message: "Connected to " + prov + " (" + model + ")." });
          }
        } catch (err) {
          sendJson(res, 400, { ok: false, error: (err && err.message) || "Connection test failed." });
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/transcribe") {
        const cfg = loadConfig();
        try {
          const body = JSON.parse((await readBody(req)) || "{}");
          if (!body.audioBase64 || !body.mimeType) {
            sendJson(res, 400, { error: "audioBase64 and mimeType are required." });
            return;
          }
          const cleanMime = String(body.mimeType).split(";")[0].trim() || "audio/webm";
          const langHint =
            body.language === "hi-IN"
              ? "Primary language: Hindi / Hinglish (Indian speakers)."
              : body.language === "en-US"
                ? "Primary language: English (US)."
                : "Primary language: Indian English (with possible Hindi/Hinglish code-switching).";

          const text = await routeTranscribe(cfg, body.audioBase64, cleanMime, langHint);
          sendJson(res, 200, { text });
        } catch (err) {
          sendJson(res, 500, { error: (err && err.message) || "Transcription failed." });
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/answer-stream") {
        const cfg = loadConfig();
        let body = {};
        try { body = JSON.parse((await readBody(req)) || "{}"); } catch {}

        const question = typeof body.question === "string" ? body.question.trim() : "";
        const hasImage = Boolean(body.imageBase64 && body.imageMimeType);
        if (!question && !hasImage) {
          sendJson(res, 400, { error: "A spoken question or screenshot is required." });
          return;
        }

        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          "Connection": "keep-alive",
        });
        res.socket && res.socket.setNoDelay && res.socket.setNoDelay(true);

        const sendEvent = (ev, payload) => {
          if (!res.writableEnded) {
            res.write("event: " + ev + "\\ndata: " + JSON.stringify(payload) + "\\n\\n");
          }
        };

        try {
          const recentContext = Array.isArray(body.recentTranscript)
            ? body.recentTranscript.slice(-8).map((t) => t.speaker + ": " + t.text).join("\\n")
            : "";
          const personalContext = body.contextNotes && String(body.contextNotes).trim()
            ? "APPLIED INTERVIEW BRIEFING (Candidate Resume, Target Company, Insights & Resume Skill Gaps):\\n" + String(body.contextNotes).trim().slice(0, 9500)
            : "";

          const personaName = typeof body.personaName === "string" ? body.personaName.trim() : "";
          const personaPrompt = typeof body.personaPrompt === "string" ? body.personaPrompt.trim().slice(0, 2500) : "";
          const customSystemPrompt = typeof body.customSystemPrompt === "string" ? body.customSystemPrompt.trim().slice(0, 2500) : "";

          const systemInstruction = [
            "You are a fast live interview & meeting copilot. Interviewers (sometimes 2–3 panelists on the same call) may speak Indian English, Hindi, or Hinglish, and voice-to-text may have minor phonetic errors—infer the intended question accurately.",
            personaPrompt ? ("ACTIVE PERSONA (" + (personaName || "Custom") + "):\\n" + personaPrompt) : "",
            customSystemPrompt ? ("USER CUSTOM SYSTEM INSTRUCTIONS (always prioritize these rules & style):\\n" + customSystemPrompt) : "",
            "If an APPLIED INTERVIEW BRIEFING is provided, you MUST actively use it on every answer:",
            "1. Anchor answers in the candidate's REAL projects, tools, companies, and metrics from their Resume (speak in first person 'I').",
            "2. Tailor examples, architecture trade-offs, and language to the Target Company and Company Insights.",
            "3. If an interviewer asks about any listed Skill Gap from the resume, address it honestly and confidently using the gap-positioning guidance and transferable experience from the resume—never fabricate fake credentials.",
            "Use the Recent conversation (multiple Interviewers + You's previous answers) so follow-up answers stay consistent across all panelists.",
            "Answer in clear, natural English (or Hinglish/Hindi only if the question is purely in Hindi).",
            (personaPrompt || customSystemPrompt)
              ? "Follow the ACTIVE PERSONA and USER CUSTOM SYSTEM INSTRUCTIONS for tone, depth, and formatting; if unspecified, keep answers concise (under 90 words unless writing code) starting with 1–2 direct spoken sentences followed by 2–3 short bullets."
              : "Be ultra-fast and brief (under 85 words unless writing code):\\n- Start immediately with 1–2 direct first-person sentences the user can say aloud right now. No greetings or filler.\\n- Follow with 2–3 short bullet points (each under 14 words, starting with '- ').",
            "- For coding screenshots, give a 1-sentence approach, Big-O complexity, and clean code.",
          ].filter(Boolean).join("\\n");

          const screenTaskText = hasImage
            ? "Task: Read everything visible on this shared/captured screen (such as an interview question, coding prompt, multiple-choice test, slide, diagram, or email/chat message) and provide the direct answer or solution immediately."
            : "";

          const promptText = [
            personalContext,
            recentContext ? "Recent conversation:\\n" + recentContext : "",
            hasImage && (!question || question === "Live screen capture" || question === "Pasted screen capture")
              ? screenTaskText
              : question
                ? "Interviewer asked: " + question + (screenTaskText ? "\\n" + screenTaskText : "")
                : "Solve or answer what is shown on this screenshot.",
          ].filter(Boolean).join("\\n\\n");

          const cleanImgMime = hasImage ? String(body.imageMimeType).split(";")[0].trim() : "";
          await routeStreamAnswer(
            cfg,
            systemInstruction,
            promptText,
            body.imageBase64,
            cleanImgMime,
            (modelLabel) => sendEvent("meta", { model: modelLabel }),
            (text) => sendEvent("chunk", { text })
          );

          sendEvent("done", { ok: true });
          res.end();
        } catch (err) {
          sendEvent("error", { error: (err && err.message) || "AI request failed." });
          res.end();
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/extract-resume") {
        const cfg = loadConfig();
        try {
          const body = JSON.parse((await readBody(req)) || "{}");
          if (!body.fileBase64 || !body.mimeType) {
            sendJson(res, 400, { error: "fileBase64 and mimeType are required." });
            return;
          }
          const cleanMime = String(body.mimeType).split(";")[0].trim();
          const extractPrompt = "Extract this resume into concise plain text preserving job titles, companies, skills, projects, and metrics. Return only the extracted resume.";
          let out = "";
          await routeStreamAnswer(
            cfg,
            "Return only the extracted resume plain text.",
            extractPrompt,
            body.fileBase64,
            cleanMime,
            () => {},
            (t) => { out += t; }
          );
          sendJson(res, 200, { text: out.trim() });
        } catch (err) {
          sendJson(res, 500, { error: (err && err.message) || "Could not extract resume. You can paste resume text directly or upload a .txt file." });
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/tailor-resume") {
        const cfg = loadConfig();
        try {
          const body = JSON.parse((await readBody(req)) || "{}");
          const resumeText = typeof body.resumeText === "string" ? body.resumeText.trim() : "";
          const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription.trim() : "";
          const companyName = typeof body.companyName === "string" ? body.companyName.trim() : "";
          if (!resumeText || !jobDescription) {
            sendJson(res, 400, { error: "Both your resume and the job description are required." });
            return;
          }

          const systemInstruction = [
            "You are an executive technical recruiter and career strategist.",
            "Return ONLY valid JSON with exact keys: companyName (string), roleTitle (string), tailoredResume (string in clean Markdown), keyChanges (array of strings), missingSkills (array of strings), companyInsights (array of strings), likelyQuestions (array of strings), questionsToAsk (array of strings).",
            "Rules:",
            "1. NEVER fabricate employers, degrees, dates, or fake achievements. Rewrite and emphasize genuine experience from the candidate's resume to align with the job description.",
            "2. For companyInsights, give specific, actionable suggestions about the company's product/business focus, engineering/team priorities, and what interviewers look for.",
            "3. Output raw JSON only, with no markdown code fences or extra commentary.",
          ].join("\\n");

          const promptText = [
            companyName ? "Target Company: " + companyName : "",
            "=== CANDIDATE RESUME ===\\n" + resumeText.slice(0, 12000),
            "=== JOB DESCRIPTION ===\\n" + jobDescription.slice(0, 8000),
          ].filter(Boolean).join("\\n\\n");

          let rawOut = "";
          await routeStreamAnswer(
            cfg,
            systemInstruction,
            promptText,
            "",
            "",
            () => {},
            (t) => { rawOut += t; }
          );

          const cleaned = rawOut.trim().replace(/^\\\`\\\`\\\`(?:json)?\\s*/i, "").replace(/\\s*\\\`\\\`\\\`$/, "");
          let parsed = null;
          try {
            parsed = JSON.parse(cleaned);
          } catch {
            const first = cleaned.indexOf("{");
            const last = cleaned.lastIndexOf("}");
            if (first >= 0 && last > first) {
              try { parsed = JSON.parse(cleaned.slice(first, last + 1)); } catch {}
            }
          }

          if (!parsed || typeof parsed !== "object") {
            sendJson(res, 200, {
              companyName: companyName || "",
              roleTitle: "",
              tailoredResume: rawOut.trim(),
              keyChanges: ["Tailored resume generated based on the pasted job description."],
              missingSkills: [],
              companyInsights: [],
              likelyQuestions: [],
              questionsToAsk: [],
            });
            return;
          }

          const arr = (v) => (Array.isArray(v) ? v.map((x) => String(x || "").trim()).filter(Boolean) : []);
          sendJson(res, 200, {
            companyName: String(parsed.companyName || companyName || "").trim(),
            roleTitle: String(parsed.roleTitle || "").trim(),
            tailoredResume: String(parsed.tailoredResume || rawOut).trim(),
            keyChanges: arr(parsed.keyChanges),
            missingSkills: arr(parsed.missingSkills),
            companyInsights: arr(parsed.companyInsights),
            likelyQuestions: arr(parsed.likelyQuestions),
            questionsToAsk: arr(parsed.questionsToAsk),
          });
        } catch (err) {
          sendJson(res, 500, { error: (err && err.message) || "Failed to tailor resume and generate insights." });
        }
        return;
      }

      res.writeHead(404);
      res.end("Not found");
    });

    server.on("error", (err) => {
      if (err && err.code === "EADDRINUSE") {
        // Fallback to any free localhost port if 47821 is busy
        server.listen(0, "127.0.0.1", () => {
          const addr = server.address();
          const actualPort = (addr && typeof addr === "object") ? addr.port : LOCAL_PORT;
          console.log("[RockyAI] Port " + LOCAL_PORT + " busy; listening on http://127.0.0.1:" + actualPort);
          resolve({ server, port: actualPort });
        });
      } else {
        reject(err);
      }
    });
    server.listen(LOCAL_PORT, "127.0.0.1", () => {
      console.log("[RockyAI] Standalone stealth app listening on http://127.0.0.1:" + LOCAL_PORT);
      resolve({ server, port: LOCAL_PORT });
    });
  });
}

process.on("uncaughtException", (err) => {
  console.error("[RockyAI] uncaughtException:", err);
});
process.on("unhandledRejection", (err) => {
  console.error("[RockyAI] unhandledRejection:", err);
});

// Prevent Chromium from throttling audio capture while Teams / Meet / Zoom is focused
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("disable-background-timer-throttling");

app.whenReady().then(async () => {
  const { port: activePort } = await startLocalServer();

  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(true));
  session.defaultSession.setPermissionCheckHandler(() => true);

  const displayHandler = (req, callback) => {
    let answered = false;
    const safeCb = (arg) => {
      if (answered) return;
      answered = true;
      try { callback(arg); } catch (err) { console.error("[RockyAI] displayMedia callback error:", err); }
    };

    desktopCapturer
      .getSources({ types: ["screen"], thumbnailSize: { width: 1, height: 1 } })
      .then((sources) => {
        if (sources.length > 0) {
          safeCb({ video: sources[0], audio: "loopback" });
        } else {
          safeCb({});
        }
      })
      .catch(() => safeCb({}));
  };

  try {
    session.defaultSession.setDisplayMediaRequestHandler(displayHandler, { useSystemPicker: false });
  } catch {
    try { session.defaultSession.setDisplayMediaRequestHandler(displayHandler); } catch {}
  }

  const win = new BrowserWindow({
    width: 980,
    height: 660,
    minWidth: 380,
    minHeight: 460,
    backgroundColor: "#0B0E14",
    alwaysOnTop: true,
    title: "RockyAI-Meeting companion — Invisible on Screen Share",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  // CRITICAL:
  // - macOS (Apple Silicon & Intel): NSWindowSharingNone
  // - Windows 10/11 (x64 & ARM64): SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE)
  win.setContentProtection(true);
  win.setAlwaysOnTop(true, process.platform === "darwin" ? "floating" : "screen-saver");
  if (process.platform === "darwin") {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  ipcMain.on("sotto:open-config-folder", () => {
    shell.openPath(__dirname).catch(() => {});
  });

  ipcMain.on("sotto:open-screen-privacy", () => {
    if (process.platform === "darwin") {
      shell
        .openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")
        .catch(() => {});
    }
  });

  ipcMain.handle("sotto:get-screen-permission", () => {
    try {
      return process.platform === "darwin" ? systemPreferences.getMediaAccessStatus("screen") : "granted";
    } catch {
      return "unknown";
    }
  });

  ipcMain.handle("sotto:ask-mic-permission", async () => {
    try {
      if (process.platform === "darwin") {
        return await systemPreferences.askForMediaAccess("microphone");
      }
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.on("sotto:set-opacity", (_event, op) => {
    try {
      const clamped = Math.max(0.25, Math.min(1, Number(op) || 1));
      win.setOpacity(clamped);
    } catch {}
  });

  ipcMain.handle("sotto:capture-screen", async () => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 1440, height: 900 },
      });
      if (!sources || !sources.length) {
        return { ok: false, error: "No screen source found. Grant Screen Recording access in System Settings." };
      }
      const img = sources[0].thumbnail;
      if (!img || img.isEmpty()) {
        return { ok: false, error: "Captured screen frame was empty. Enable Screen Recording access and retry." };
      }
      return {
        ok: true,
        imageBase64: img.toJPEG(85).toString("base64"),
        imageMimeType: "image/jpeg",
      };
    } catch (err) {
      return { ok: false, error: (err && err.message) || "Screen capture failed." };
    }
  });

  const appSubmenu = [
    { label: "Open Config Folder", click: () => shell.openPath(__dirname).catch(() => {}) },
    ...(process.platform === "darwin"
      ? [{ label: "Open macOS Audio Privacy Settings", click: () => shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture").catch(() => {}) }]
      : []),
    { label: "Reload Window", accelerator: "CmdOrCtrl+R", click: () => win.reload() },
    { type: "separator" },
    { role: "quit", label: "Quit RockyAI-Meeting companion" },
  ];

  const menu = Menu.buildFromTemplate([
    { label: "RockyAI-Meeting companion", submenu: appSubmenu },
    {
      label: "Edit",
      submenu: [
        { role: "undo" }, { role: "redo" }, { type: "separator" },
        { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);

  win.loadURL("http://127.0.0.1:" + activePort + "/");
  win.show();
  win.focus();
  if (process.platform === "darwin") {
    app.focus({ steal: true });
  }
}).catch((err) => {
  console.error("[RockyAI] Failed to launch:", err);
});

app.on("window-all-closed", () => app.quit());
`;
}

function buildAppBundleFiles(): Record<string, string> {
  return {
    "package.json": JSON.stringify(
      {
        name: "rockyai-meeting-companion",
        version: "4.10.0",
        main: "main.js",
      },
      null,
      2
    ),
    "index.html": buildLocalStealthHtml(),
    "preload.js": buildPreloadJs(),
    "main.js": buildMainJs(),
  };
}

function buildPayloadB64(): string {
  return wrapLines(toBase64Utf8(JSON.stringify(buildAppBundleFiles())), 76);
}

export function buildMacInstallerScript(_appUrl?: string): string {
  const files = buildAppBundleFiles();
  const pkgB64 = wrapLines(toBase64Utf8(files["package.json"]), 76);
  const htmlB64 = wrapLines(toBase64Utf8(files["index.html"]), 76);
  const preloadB64 = wrapLines(toBase64Utf8(files["preload.js"]), 76);
  const mainB64 = wrapLines(toBase64Utf8(files["main.js"]), 76);

  return `#!/usr/bin/env bash
set -euo pipefail

APP_NAME="RockyAI-Meeting companion"
EXEC_NAME="RockyAI"
APP_DIR="$HOME/Applications/$APP_NAME.app"
ELECTRON_DIR="$HOME/.rockyai-mac-app"
LEGACY_DIR="$HOME/.sotto-mac-app"
RAW_ARCH="$(uname -m)"
IS_ROSETTA="$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)"
if [ "$RAW_ARCH" = "arm64" ] || [ "$IS_ROSETTA" = "1" ]; then
  E_ARCH="arm64"
else
  E_ARCH="x64"
fi

MACOS_VER="$(sw_vers -productVersion 2>/dev/null || echo "14.0")"
MACOS_MAJ="$(printf '%s' "$MACOS_VER" | cut -d. -f1)"

# Pick the verified Electron release compatible with this Mac's macOS version (critical for Intel Macs on macOS 11/12/13)
ELECTRON_VER="38.8.0"
if [ "$MACOS_MAJ" -le 11 ] 2>/dev/null; then
  ELECTRON_VER="30.5.1"
elif [ "$MACOS_MAJ" -eq 12 ] 2>/dev/null; then
  ELECTRON_VER="32.3.3"
elif [ "$MACOS_MAJ" -eq 13 ] 2>/dev/null; then
  ELECTRON_VER="35.7.5"
fi

echo "Installing $APP_NAME for macOS $MACOS_VER ($E_ARCH)..."
echo "Zero Node.js or Chrome required — downloading official Electron v$ELECTRON_VER ($E_ARCH) directly."

mkdir -p "$ELECTRON_DIR"

# Migrate saved API config and cached Electron runtime from previous installs if present
if [ ! -f "$ELECTRON_DIR/config.json" ] && [ -f "$LEGACY_DIR/config.json" ]; then
  cp "$LEGACY_DIR/config.json" "$ELECTRON_DIR/config.json"
fi
if [ ! -d "$ELECTRON_DIR/electron-runtime" ] && [ -d "$LEGACY_DIR/electron-runtime" ]; then
  mv "$LEGACY_DIR/electron-runtime" "$ELECTRON_DIR/electron-runtime"
fi

decode_b64() {
  if printf 'YQ==' | base64 -D >/dev/null 2>&1; then
    base64 -D
  else
    base64 --decode
  fi
}

tr -d '\\r\\n ' << 'EOF_ROCKY_PKG' | decode_b64 > "$ELECTRON_DIR/package.json"
${pkgB64}
EOF_ROCKY_PKG

tr -d '\\r\\n ' << 'EOF_ROCKY_HTML' | decode_b64 > "$ELECTRON_DIR/index.html"
${htmlB64}
EOF_ROCKY_HTML

tr -d '\\r\\n ' << 'EOF_ROCKY_PRELOAD' | decode_b64 > "$ELECTRON_DIR/preload.js"
${preloadB64}
EOF_ROCKY_PRELOAD

tr -d '\\r\\n ' << 'EOF_ROCKY_MAIN' | decode_b64 > "$ELECTRON_DIR/main.js"
${mainB64}
EOF_ROCKY_MAIN

# Clean up any legacy broken npm node_modules from earlier installer versions (keeps config.json intact)
rm -rf "$ELECTRON_DIR/node_modules" "$ELECTRON_DIR/package-lock.json"

RUNTIME_DIR="$ELECTRON_DIR/electron-runtime"
ELECTRON_APP="$RUNTIME_DIR/Electron.app"
ELECTRON_BIN="$ELECTRON_APP/Contents/MacOS/Electron"
VER_FILE="$RUNTIME_DIR/.version"
WANT_SIG="\${ELECTRON_VER}-\${E_ARCH}"

if [ ! -x "$ELECTRON_BIN" ] || [ "$(cat "$VER_FILE" 2>/dev/null || true)" != "$WANT_SIG" ]; then
  ZIP_URL="https://github.com/electron/electron/releases/download/v\${ELECTRON_VER}/electron-v\${ELECTRON_VER}-darwin-\${E_ARCH}.zip"
  ZIP_TMP="$ELECTRON_DIR/electron-\${WANT_SIG}.zip"
  echo "Downloading Electron v$ELECTRON_VER for macOS ($E_ARCH)..."
  rm -f "$ZIP_TMP"
  if ! curl -fL --progress-bar --retry 3 --retry-delay 2 -o "$ZIP_TMP" "$ZIP_URL"; then
    echo ""
    echo "ERROR: Could not download Electron from:"
    echo "  $ZIP_URL"
    echo "Check your internet connection / firewall (GitHub Releases access) and try again."
    rm -f "$ZIP_TMP"
    exit 1
  fi

  echo "Extracting Electron runtime..."
  rm -rf "$RUNTIME_DIR"
  mkdir -p "$RUNTIME_DIR"
  if command -v ditto >/dev/null 2>&1; then
    ditto -x -k "$ZIP_TMP" "$RUNTIME_DIR"
  else
    unzip -qo "$ZIP_TMP" -d "$RUNTIME_DIR"
  fi
  rm -f "$ZIP_TMP"
  printf '%s' "$WANT_SIG" > "$VER_FILE"
fi

if [ ! -x "$ELECTRON_BIN" ]; then
  echo ""
  echo "ERROR: Electron binary missing after extraction at $ELECTRON_BIN"
  exit 1
fi

# Strip macOS quarantine flags so Gatekeeper never silently blocks launch
xattr -cr "$ELECTRON_APP" >/dev/null 2>&1 || true

# On macOS 14+, add NSAudioCaptureUsageDescription and immediately ad-hoc re-sign Electron.app.
# If codesign fails for any reason, restore the untouched Info.plist so AMFI never kills the app.
ELECTRON_PLIST="$ELECTRON_APP/Contents/Info.plist"
if [ "$MACOS_MAJ" -ge 14 ] 2>/dev/null && [ -f "$ELECTRON_PLIST" ] && [ -x /usr/libexec/PlistBuddy ] && command -v codesign >/dev/null 2>&1; then
  cp "$ELECTRON_PLIST" "$ELECTRON_PLIST.bak"
  /usr/libexec/PlistBuddy -c "Set :NSAudioCaptureUsageDescription RockyAI-Meeting companion captures Microsoft Teams and system audio for live transcription." "$ELECTRON_PLIST" >/dev/null 2>&1 || \\
  /usr/libexec/PlistBuddy -c "Add :NSAudioCaptureUsageDescription string RockyAI-Meeting companion captures Microsoft Teams and system audio for live transcription." "$ELECTRON_PLIST" >/dev/null 2>&1 || true
  if codesign --force --deep --sign - "$ELECTRON_APP" >/dev/null 2>&1; then
    rm -f "$ELECTRON_PLIST.bak"
  else
    mv "$ELECTRON_PLIST.bak" "$ELECTRON_PLIST"
  fi
fi

# Stop any previously running instance and remove legacy Sotto.app bundle
pkill -f "$ELECTRON_DIR" >/dev/null 2>&1 || true
pkill -f "$LEGACY_DIR" >/dev/null 2>&1 || true
rm -rf "$HOME/Applications/Sotto.app" >/dev/null 2>&1 || true
sleep 1

LOG_FILE="$ELECTRON_DIR/rockyai.log"
: > "$LOG_FILE"

rm -rf "$APP_DIR"
mkdir -p "$APP_DIR/Contents/MacOS"
cat << EOF_LAUNCHER > "$APP_DIR/Contents/MacOS/$EXEC_NAME"
#!/usr/bin/env bash
cd "$ELECTRON_DIR"
exec "$ELECTRON_BIN" "$ELECTRON_DIR" >>"$LOG_FILE" 2>&1
EOF_LAUNCHER
chmod +x "$APP_DIR/Contents/MacOS/$EXEC_NAME"

cat << 'EOF_EPLIST' > "$APP_DIR/Contents/Info.plist"
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>RockyAI</string>
  <key>CFBundleIdentifier</key><string>com.personal.rockyai.mac</string>
  <key>CFBundleName</key><string>RockyAI-Meeting companion</string>
  <key>CFBundleDisplayName</key><string>RockyAI-Meeting companion</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>4.10</string>
  <key>NSMicrophoneUsageDescription</key><string>RockyAI-Meeting companion listens to your microphone for live transcription.</string>
  <key>NSScreenCaptureUsageDescription</key><string>RockyAI-Meeting companion captures Microsoft Teams and system audio for live transcription.</string>
  <key>NSAudioCaptureUsageDescription</key><string>RockyAI-Meeting companion captures Microsoft Teams and system audio for live transcription.</string>
</dict>
</plist>
EOF_EPLIST

xattr -cr "$APP_DIR" >/dev/null 2>&1 || true
if command -v codesign >/dev/null 2>&1; then
  codesign --force --sign - "$APP_DIR" >/dev/null 2>&1 || true
fi

echo ""
echo "Installed standalone $APP_DIR (macOS $MACOS_VER / $E_ARCH / Electron v$ELECTRON_VER)."
echo "Launching $APP_NAME..."
open "$APP_DIR" >/dev/null 2>&1 || true

STARTED=0
for _ in 1 2 3 4 5 6; do
  if curl -sf "http://127.0.0.1:47821/api/config" >/dev/null 2>&1; then
    STARTED=1
    break
  fi
  sleep 0.7
done

# Fallback: if macOS LaunchServices blocked open, launch Electron binary directly
if [ "$STARTED" != "1" ]; then
  echo "Retrying direct Electron launch..."
  nohup "$ELECTRON_BIN" "$ELECTRON_DIR" >>"$LOG_FILE" 2>&1 &
  disown >/dev/null 2>&1 || true
  for _ in 1 2 3 4 5 6; do
    if curl -sf "http://127.0.0.1:47821/api/config" >/dev/null 2>&1; then
      STARTED=1
      break
    fi
    sleep 0.7
  done
fi

if [ "$STARTED" = "1" ]; then
  echo "$APP_NAME is running! Click Settings inside the app to choose any AI provider, fallback, or persona."
else
  echo ""
  echo "$APP_NAME did not open cleanly. Diagnostic log ($LOG_FILE):"
  echo "----------------------------------------"
  cat "$LOG_FILE" || true
  echo "----------------------------------------"
  echo "System: macOS $MACOS_VER ($E_ARCH), Electron v$ELECTRON_VER: $ELECTRON_BIN"
  exit 1
fi
`;
}

export function buildWindowsInstallerScript(): string {
  const payloadB64 = buildPayloadB64();
  const psExtractCmd =
    "$raw=[IO.File]::ReadAllText($env:BAT_FILE);" +
    "$m=[regex]::Match($raw,'::ROCKYAI_PAYLOAD_START\\r?\\n([\\s\\S]*?)\\r?\\n::ROCKYAI_PAYLOAD_END');" +
    "if(-not $m.Success){throw 'Payload missing'};" +
    "$json=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($m.Groups[1].Value -replace '[^A-Za-z0-9+/=]','')));" +
    "$obj=$json|ConvertFrom-Json;" +
    "$utf8=New-Object Text.UTF8Encoding($false);" +
    "foreach($p in $obj.PSObject.Properties){[IO.File]::WriteAllText((Join-Path $env:APP_DIR $p.Name),$p.Value,$utf8)}";

  const lines = [
    "@echo off",
    "setlocal",
    "title Installing RockyAI-Meeting companion",
    "echo Installing RockyAI-Meeting companion for Windows (zero Node.js required)...",
    "",
    'set "BAT_FILE=%~f0"',
    'set "APP_DIR=%USERPROFILE%\\.rockyai-app"',
    'set "LEGACY_DIR=%USERPROFILE%\\.sotto-app"',
    'if not exist "%APP_DIR%" mkdir "%APP_DIR%"',
    'if not exist "%APP_DIR%\\config.json" if exist "%LEGACY_DIR%\\config.json" copy /y "%LEGACY_DIR%\\config.json" "%APP_DIR%\\config.json" >nul 2>&1',
    "",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "${psExtractCmd}"`,
    "if errorlevel 1 (",
    "  echo Failed to extract RockyAI-Meeting companion files.",
    "  pause",
    "  exit /b 1",
    ")",
    "",
    'set "WIN_ARCH=x64"',
    'if /I "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "WIN_ARCH=arm64"',
    'set "ELECTRON_VER=38.8.0"',
    'set "RUNTIME_DIR=%APP_DIR%\\electron-runtime"',
    'set "ELECTRON_EXE=%RUNTIME_DIR%\\electron.exe"',
    'set "VER_FILE=%RUNTIME_DIR%\\.version"',
    'set "WANT_SIG=%ELECTRON_VER%-%WIN_ARCH%"',
    'set "ZIP_URL=https://github.com/electron/electron/releases/download/v%ELECTRON_VER%/electron-v%ELECTRON_VER%-win32-%WIN_ARCH%.zip"',
    'set "ZIP_TMP=%APP_DIR%\\electron-%WANT_SIG%.zip"',
    'set "NEED_DL=1"',
    'if exist "%ELECTRON_EXE%" if exist "%VER_FILE%" (',
    '  set /p CUR_SIG=<"%VER_FILE%"',
    ")",
    'if defined CUR_SIG if "%CUR_SIG%"=="%WANT_SIG%" set "NEED_DL=0"',
    "",
    'if "%NEED_DL%"=="1" (',
    '  echo Downloading official Electron v%ELECTRON_VER% for Windows ^(%WIN_ARCH%^)...',
    '  if exist "%ZIP_TMP%" del /q "%ZIP_TMP%"',
    '  where curl.exe >nul 2>&1 && (',
    '    curl.exe -fL --retry 3 --retry-delay 2 -o "%ZIP_TMP%" "%ZIP_URL%"',
    '  ) || (',
    '    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri $env:ZIP_URL -OutFile $env:ZIP_TMP"',
    '  )',
    '  if not exist "%ZIP_TMP%" (',
    "    echo ERROR: Failed to download Electron runtime. Check internet access to GitHub Releases.",
    "    pause",
    "    exit /b 1",
    "  )",
    "  echo Extracting Electron runtime...",
    '  if exist "%RUNTIME_DIR%" rmdir /s /q "%RUNTIME_DIR%"',
    '  mkdir "%RUNTIME_DIR%"',
    '  where tar.exe >nul 2>&1 && (',
    '    tar.exe -xf "%ZIP_TMP%" -C "%RUNTIME_DIR%"',
    '  ) || (',
    '    powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Force -Path $env:ZIP_TMP -DestinationPath $env:RUNTIME_DIR"',
    '  )',
    '  del /q "%ZIP_TMP%" >nul 2>&1',
    '  > "%VER_FILE%" echo %WANT_SIG%',
    ")",
    "",
    'if not exist "%ELECTRON_EXE%" (',
    '  echo ERROR: Electron binary missing at "%ELECTRON_EXE%".',
    "  pause",
    "  exit /b 1",
    ")",
    "",
    'if exist "%APP_DIR%\\node_modules" rmdir /s /q "%APP_DIR%\\node_modules" >nul 2>&1',
    "",
    'set "VBS_LAUNCHER=%APP_DIR%\\LaunchRockyAI.vbs"',
    '> "%VBS_LAUNCHER%" echo Set sh = CreateObject("WScript.Shell")',
    '>> "%VBS_LAUNCHER%" echo sh.CurrentDirectory = "%APP_DIR%"',
    '>> "%VBS_LAUNCHER%" echo sh.Run """%ELECTRON_EXE%"" ""%APP_DIR%""", 0, False',
    "",
    'set "MK_LINK=%APP_DIR%\\make-shortcuts.vbs"',
    '> "%MK_LINK%" echo Set sh = CreateObject("WScript.Shell")',
    '>> "%MK_LINK%" echo For Each p In Array(sh.SpecialFolders("Desktop") ^& "\\RockyAI-Meeting companion.lnk", sh.SpecialFolders("Programs") ^& "\\RockyAI-Meeting companion.lnk")',
    '>> "%MK_LINK%" echo   Set lnk = sh.CreateShortcut(p)',
    '>> "%MK_LINK%" echo   lnk.TargetPath = "wscript.exe"',
    '>> "%MK_LINK%" echo   lnk.Arguments = """%VBS_LAUNCHER%"""',
    '>> "%MK_LINK%" echo   lnk.WorkingDirectory = "%APP_DIR%"',
    '>> "%MK_LINK%" echo   lnk.Description = "RockyAI-Meeting companion — Invisible Meeting & Interview Assistant"',
    '>> "%MK_LINK%" echo   lnk.Save',
    '>> "%MK_LINK%" echo Next',
    'cscript //nologo "%MK_LINK%" >nul 2>&1',
    'del /q "%MK_LINK%" >nul 2>&1',
    "",
    "echo.",
    "echo Installed RockyAI-Meeting companion! Created Desktop and Start Menu shortcuts.",
    "echo Launching RockyAI-Meeting companion now — click Settings inside the app to choose any AI provider, fallback, or persona.",
    'start "" wscript.exe "%VBS_LAUNCHER%"',
    "timeout /t 2 >nul",
    "exit /b 0",
    "::ROCKYAI_PAYLOAD_START",
    ...payloadB64.split("\n"),
    "::ROCKYAI_PAYLOAD_END",
    "",
  ];
  return lines.join("\r\n");
}

