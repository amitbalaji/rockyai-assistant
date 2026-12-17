import React, { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Cpu,
  Eye,
  FileText,
  Laptop,
  Moon,
  SlidersHorizontal,
  Sun,
} from "lucide-react";

interface MenuActionMeta {
  id: string;
  label: string;
  currentValue: string;
  demoTitle: string;
  demoText: string;
  demoTip: string;
  icon: React.ReactNode;
  onClick: () => void;
}

interface SettingsMenuBarProps {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  activePersonaName: string;
  activeModelLabel: string;
  fallbackLabel: string;
  hasResumeContext: boolean;
  darkMode: boolean;
  translucency: number;
  isStealthDesktop: boolean;
  onTranslucencyChange: (value: number) => void;
  onOpenPersonas: () => void;
  onOpenModels: () => void;
  onOpenResume: () => void;
  onOpenDesktop: () => void;
  onToggleTheme: () => void;
}

export const SettingsMenuBar: React.FC<SettingsMenuBarProps> = ({
  open,
  onClose,
  anchorRef,
  activePersonaName,
  activeModelLabel,
  fallbackLabel,
  hasResumeContext,
  darkMode,
  translucency,
  isStealthDesktop,
  onTranslucencyChange,
  onOpenPersonas,
  onOpenModels,
  onOpenResume,
  onOpenDesktop,
  onToggleTheme,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string>("models");

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        (!anchorRef.current || !anchorRef.current.contains(target))
      ) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const actions: MenuActionMeta[] = [
    {
      id: "models",
      label: "AI Model & Fallback",
      currentValue: `${activeModelLabel} · ${fallbackLabel}`,
      demoTitle: "How to use AI Model Configuration",
      demoText:
        "Choose your Primary cloud model, Thinking depth, and Automatic Fallback so quota limits never interrupt a live interview.",
      demoTip: "No local model is ever forced as default.",
      icon: <Cpu className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
      onClick: () => {
        onClose();
        onOpenModels();
      },
    },
    {
      id: "personas",
      label: "AI Personas & System Prompts",
      currentValue: activePersonaName,
      demoTitle: "How to use AI Personas",
      demoText:
        "Switch between Technical Architect, Senior Recruiter, Executive, or write your own custom instructions to shape every answer.",
      demoTip: "Applies immediately mid-call without restarting audio.",
      icon: <SlidersHorizontal className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
      onClick: () => {
        onClose();
        onOpenPersonas();
      },
    },
    {
      id: "resume",
      label: "Resume Studio & Insights",
      currentValue: hasResumeContext ? "Applied to Call" : "Upload Resume & JD",
      demoTitle: "How to use Resume Studio",
      demoText:
        "Upload your resume and paste the job description to generate a tailored resume, company insights, and skill-gap guidance.",
      demoTip: "Click Apply to Current Call to ground answers in your experience.",
      icon: <FileText className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
      onClick: () => {
        onClose();
        onOpenResume();
      },
    },
    ...(!isStealthDesktop
      ? [
          {
            id: "desktop",
            label: "Desktop App (macOS & Windows)",
            currentValue: "Stealth + Translucent Overlay",
            demoTitle: "How to use Standalone Desktop App",
            demoText:
              "Install the standalone desktop app to float invisibly above Teams/Meet/Zoom with true background translucency and optional 3rd-party AI keys.",
            demoTip: "One-command install on Mac or double-click .bat on Windows.",
            icon: <Laptop className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
            onClick: () => {
              onClose();
              onOpenDesktop();
            },
          },
        ]
      : []),
    {
      id: "theme",
      label: darkMode ? "Switch to Light Mode" : "Switch to Dark Mode",
      currentValue: darkMode ? "Dark" : "Light",
      demoTitle: "Appearance Toggle",
      demoText:
        "Switch between high-contrast Light mode and low-glare Dark mode so answers stay easy to read during video calls.",
      demoTip: "Works seamlessly alongside Translucent Strength.",
      icon: darkMode ? (
        <Sun className="w-4 h-4 text-amber-500" />
      ) : (
        <Moon className="w-4 h-4 text-slate-600 dark:text-slate-300" />
      ),
      onClick: () => {
        onToggleTheme();
        onClose();
      },
    },
  ];

  const translucencyDemo = {
    id: "translucency",
    demoTitle: "How to use Translucent Strength (Min – Max)",
    demoText:
      "Drag from Min (0% solid) toward Max (75% see-through) so your background meeting window, coding problem, or notes stay visible right behind RockyAI.",
    demoTip: `Current strength: ${translucency}% translucent (${100 - translucency}% window opacity).`,
  };

  const activeDemo =
    hoveredId === "translucency"
      ? translucencyDemo
      : actions.find((a) => a.id === hoveredId) || actions[0];

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Settings menu"
      className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full sm:mt-2 w-[calc(100vw-1rem)] sm:w-84 bg-white/95 dark:bg-[#131720]/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden"
    >
      <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Settings Menu
        </span>
        <span className="text-[11px] text-slate-400">Hover option for demo</span>
      </div>

      <div className="p-1.5 space-y-0.5">
        {actions.map((item) => {
          const isHovered = activeDemo?.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onMouseEnter={() => setHoveredId(item.id)}
              onFocus={() => setHoveredId(item.id)}
              onClick={item.onClick}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                isHovered
                  ? "bg-slate-100 dark:bg-slate-800/80"
                  : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.currentValue}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          );
        })}

        {/* Inline Translucent Strength Slider (Min to Max) */}
        <div
          onMouseEnter={() => setHoveredId("translucency")}
          onFocus={() => setHoveredId("translucency")}
          className={`px-2.5 py-2.5 mt-1 rounded-lg border transition-colors ${
            hoveredId === "translucency"
              ? "bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700"
              : "bg-slate-50/70 dark:bg-[#0B0E14]/60 border-slate-200/70 dark:border-slate-800"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="web-translucency-slider"
              className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              <Eye className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>Translucent Strength</span>
            </label>
            <span className="font-mono tabular-nums text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
              {translucency}%
            </span>
          </div>

          <input
            id="web-translucency-slider"
            type="range"
            min={0}
            max={75}
            step={5}
            value={translucency}
            onChange={(e) => onTranslucencyChange(Number(e.target.value))}
            className="w-full accent-[#2563EB] cursor-pointer h-1.5"
          />

          <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400 mt-1">
            <button
              type="button"
              onClick={() => onTranslucencyChange(0)}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Min (Solid)
            </button>
            <button
              type="button"
              onClick={() => onTranslucencyChange(35)}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Balanced (35%)
            </button>
            <button
              type="button"
              onClick={() => onTranslucencyChange(75)}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Max (See-Through)
            </button>
          </div>
        </div>
      </div>

      {/* Live Mouse-Over How-To Demo Box */}
      {activeDemo && (
        <div className="px-3.5 py-3 bg-[#F7F8FA] dark:bg-[#0B0E14] border-t border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
            {activeDemo.demoTitle}
          </div>
          <p className="text-[11.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
            {activeDemo.demoText}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {activeDemo.demoTip}
          </p>
        </div>
      )}
    </div>
  );
};
