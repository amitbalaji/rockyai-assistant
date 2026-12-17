import React, { useEffect, useState } from "react";
import { Check, Plus, RotateCcw, SlidersHorizontal, Trash2, X } from "lucide-react";

export interface AnswerPersona {
  id: string;
  name: string;
  summary: string;
  systemPrompt: string;
  isBuiltIn?: boolean;
}

export const DEFAULT_PERSONAS: AnswerPersona[] = [
  {
    id: "default",
    name: "Interview Copilot",
    summary: "Direct spoken answer first, anchored in your resume and company insights.",
    systemPrompt:
      "Speak in first person ('I') so the user can read the opening 1–2 sentences aloud right away, followed by 2–3 crisp supporting bullets under 14 words each.",
    isBuiltIn: true,
  },
  {
    id: "technical-architect",
    name: "Technical Architect",
    summary: "Deep system design, scalability trade-offs, fault tolerance & production metrics.",
    systemPrompt:
      "Adopt the mindset of a Staff / Principal Technical Architect. Lead directly with the architectural decision, then break down scalability, latency, data flow, reliability/failure modes, and concrete trade-offs grounded in the candidate's real systems.",
    isBuiltIn: true,
  },
  {
    id: "senior-recruiter",
    name: "Senior Recruiter",
    summary: "Behavioral STAR framing, leadership signals, culture fit & team outcomes.",
    systemPrompt:
      "Respond through a Senior Talent Partner & Behavioral Interview lens. Structure answers cleanly with STAR (Situation, Task, Action, Result), highlight cross-functional alignment, ownership, conflict resolution, and measurable people/delivery impact.",
    isBuiltIn: true,
  },
  {
    id: "executive",
    name: "Executive",
    summary: "C-suite / VP clarity: lead with business ROI, strategy & stakeholder alignment.",
    systemPrompt:
      "Respond like a VP / Executive leader. Open immediately with the bottom-line business outcome, ROI, and strategic thesis in 1–2 sharp sentences, followed by 2–3 high-leverage points covering risk mitigation, stakeholder buy-in, and execution velocity.",
    isBuiltIn: true,
  },
];

const PERSONA_DEMOS: Record<string, { howTo: string; sample: string }> = {
  default: {
    howTo:
      "Best for general interviews: gives you a natural opening line to read aloud immediately, backed by bullets from your resume.",
    sample:
      "Demo answer: \"In my last role I cut checkout latency by 38% using Redis caching and async workers.\" + 2 short metric bullets.",
  },
  "technical-architect": {
    howTo:
      "Best for system design & staff rounds: focuses on architecture choices, scalability bottlenecks, fault tolerance, and concrete trade-offs.",
    sample:
      "Demo answer: \"I'd decouple ingestion via Kafka partitioned by tenant ID, keeping p99 under 40ms with backpressure.\" + trade-off bullets.",
  },
  "senior-recruiter": {
    howTo:
      "Best for HR, hiring manager & behavioral screens: structures every story cleanly using STAR (Situation, Task, Action, Result).",
    sample:
      "Demo answer: \"When two teams disagreed on API ownership, I aligned both leads around shared SLAs and shipped 2 weeks early.\"",
  },
  executive: {
    howTo:
      "Best for VP/Director/Leadership panels: leads with business ROI, risk control, and strategic alignment in minimal words.",
    sample:
      "Demo answer: \"We consolidated three regional pipelines, saving $420K/year while improving enterprise SLA compliance to 99.95%.\"",
  },
};

interface PersonaSettingsModalProps {
  open: boolean;
  onClose: () => void;
  personas: AnswerPersona[];
  activePersonaId: string;
  customSystemPrompt: string;
  onSelectPersona: (id: string) => void;
  onSavePersonas: (next: AnswerPersona[]) => void;
  onCustomSystemPromptChange: (val: string) => void;
}

export const PersonaSettingsModal: React.FC<PersonaSettingsModalProps> = ({
  open,
  onClose,
  personas,
  activePersonaId,
  customSystemPrompt,
  onSelectPersona,
  onSavePersonas,
  onCustomSystemPromptChange,
}) => {
  const [editingId, setEditingId] = useState<string>(activePersonaId || "default");
  const [draftName, setDraftName] = useState("");
  const [draftSummary, setDraftSummary] = useState("");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [draftGlobalPrompt, setDraftGlobalPrompt] = useState(customSystemPrompt);
  const [savedNotice, setSavedNotice] = useState(false);
  const [hoveredPersonaId, setHoveredPersonaId] = useState<string>(activePersonaId || "default");

  const selectedForEdit =
    personas.find((p) => p.id === editingId) ||
    personas.find((p) => p.id === activePersonaId) ||
    personas[0];

  useEffect(() => {
    if (!open) return;
    const target =
      personas.find((p) => p.id === activePersonaId) || personas[0];
    if (target) {
      setEditingId(target.id);
      setDraftName(target.name);
      setDraftSummary(target.summary);
      setDraftPrompt(target.systemPrompt);
    }
    setDraftGlobalPrompt(customSystemPrompt);
    setSavedNotice(false);
  }, [open, activePersonaId, customSystemPrompt, personas]);

  if (!open) return null;

  const handleLoadIntoEditor = (p: AnswerPersona) => {
    setEditingId(p.id);
    setDraftName(p.name);
    setDraftSummary(p.summary);
    setDraftPrompt(p.systemPrompt);
    setSavedNotice(false);
  };

  const handleCreateNew = () => {
    const newId = `custom-${Date.now()}`;
    const newPersona: AnswerPersona = {
      id: newId,
      name: "Custom Persona",
      summary: "Tailored response voice and rules",
      systemPrompt:
        "Answer clearly in first person with practical examples, concise structure, and strong domain specificity.",
      isBuiltIn: false,
    };
    const nextList = [...personas, newPersona];
    onSavePersonas(nextList);
    onSelectPersona(newId);
    handleLoadIntoEditor(newPersona);
  };

  const handleSaveCurrent = (activate = true) => {
    const cleanName = draftName.trim() || "Custom Persona";
    const cleanSummary = draftSummary.trim();
    const cleanPrompt = draftPrompt.trim();

    const nextList = personas.map((p) =>
      p.id === selectedForEdit?.id
        ? {
            ...p,
            name: cleanName,
            summary: cleanSummary,
            systemPrompt: cleanPrompt,
          }
        : p
    );
    onSavePersonas(nextList);
    onCustomSystemPromptChange(draftGlobalPrompt.trim());
    if (activate && selectedForEdit) {
      onSelectPersona(selectedForEdit.id);
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleDeleteCustom = (id: string) => {
    const target = personas.find((p) => p.id === id);
    if (!target || target.isBuiltIn) return;
    const nextList = personas.filter((p) => p.id !== id);
    const fallback = nextList[0];
    onSavePersonas(nextList);
    if (activePersonaId === id && fallback) {
      onSelectPersona(fallback.id);
    }
    if (editingId === id && fallback) {
      handleLoadIntoEditor(fallback);
    }
  };

  const handleResetBuiltIn = (id: string) => {
    const preset = DEFAULT_PERSONAS.find((d) => d.id === id);
    if (!preset) return;
    const nextList = personas.map((p) => (p.id === id ? { ...preset } : p));
    onSavePersonas(nextList);
    handleLoadIntoEditor(preset);
  };

  const builtInMatch = selectedForEdit?.isBuiltIn
    ? DEFAULT_PERSONAS.find((d) => d.id === selectedForEdit.id)
    : null;
  const isBuiltInModified = Boolean(
    builtInMatch &&
      (builtInMatch.name !== draftName.trim() ||
        builtInMatch.summary !== draftSummary.trim() ||
        builtInMatch.systemPrompt !== draftPrompt.trim())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/55 backdrop-blur-xs">
      <div className="w-full max-w-4xl h-[90dvh] sm:h-[82dvh] bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
                AI Answer Personas &amp; System Prompts
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Choose or customize how live answers are framed, structured, and spoken during your call.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 overflow-y-auto md:overflow-hidden">
          {/* Left: Persona List */}
          <div className="md:col-span-5 flex flex-col min-h-0 bg-[#F7F8FA] dark:bg-[#0B0E14]">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Personas ({personas.length})
              </span>
              <button
                type="button"
                onClick={handleCreateNew}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Persona</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {personas.map((p) => {
                const isActive = p.id === activePersonaId;
                const isSelected = p.id === selectedForEdit?.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-white dark:bg-[#131720] border-[#2563EB] dark:border-[#60A5FA]"
                        : "bg-white/75 dark:bg-[#131720]/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                    onMouseEnter={() => setHoveredPersonaId(p.id)}
                    onClick={() => handleLoadIntoEditor(p)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {p.name}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-medium text-[#16A34A] dark:text-emerald-400 shrink-0">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {p.summary || "Custom response persona"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!isActive && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectPersona(p.id);
                              handleLoadIntoEditor(p);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded cursor-pointer"
                          >
                            Use
                          </button>
                        )}
                        {!p.isBuiltIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCustom(p.id);
                            }}
                            aria-label={`Delete ${p.name}`}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Persona & System Prompt Editor */}
          <div className="md:col-span-7 flex flex-col min-h-0 bg-white dark:bg-[#131720]">
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {selectedForEdit?.isBuiltIn ? "Edit Preset Persona" : "Edit Custom Persona"}
                </span>
                {selectedForEdit?.isBuiltIn && isBuiltInModified && (
                  <button
                    type="button"
                    onClick={() => handleResetBuiltIn(selectedForEdit.id)}
                    className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset default</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="persona-name-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Persona Name
                  </label>
                  <input
                    id="persona-name-input"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="e.g. Technical Architect"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="persona-summary-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Short Focus Note (optional)
                  </label>
                  <input
                    id="persona-summary-input"
                    type="text"
                    value={draftSummary}
                    onChange={(e) => setDraftSummary(e.target.value)}
                    placeholder="e.g. System design, latency & trade-offs"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="persona-prompt-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Persona System Prompt
                </label>
                <textarea
                  id="persona-prompt-input"
                  value={draftPrompt}
                  onChange={(e) => setDraftPrompt(e.target.value)}
                  rows={5}
                  placeholder="Describe tone, structure, depth, and how AI should frame answers for this role..."
                  className="w-full px-3 py-2.5 text-xs sm:text-sm leading-relaxed bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 resize-y"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Combined automatically with your active Resume Studio context, Company Insights, and Skill Gaps on every live answer.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <label
                  htmlFor="global-system-prompt-input"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Always-On Custom Instructions (applies across all personas)
                </label>
                <textarea
                  id="global-system-prompt-input"
                  value={draftGlobalPrompt}
                  onChange={(e) => setDraftGlobalPrompt(e.target.value)}
                  rows={3}
                  placeholder="Optional global rules, e.g. 'Keep answers under 60 words', 'Highlight Kubernetes & FinOps metrics when relevant', or 'Always mention AWS trade-offs'."
                  className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 resize-y"
                />
              </div>

              {/* Mouse-Over Live Demo Preview */}
              {(() => {
                const hp = personas.find((x) => x.id === hoveredPersonaId) || selectedForEdit;
                const presetDemo = hp ? PERSONA_DEMOS[hp.id] : undefined;
                return hp ? (
                  <div className="p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      How to use “{hp.name}”
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {presetDemo?.howTo || hp.summary || "Applies your custom instructions and framing to every live answer."}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {presetDemo?.sample || `Prompt applied: "${(hp.systemPrompt || "").slice(0, 140)}${(hp.systemPrompt || "").length > 140 ? "…" : ""}"`}
                    </p>
                  </div>
                ) : null;
              })()}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-[#0F131B] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {savedNotice ? (
                  <span className="text-[#16A34A] dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Saved &amp; applied to live answers
                  </span>
                ) : (
                  <span>Changes persist locally and update live answers immediately.</span>
                )}
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSaveCurrent(true);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save &amp; Use Persona</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
