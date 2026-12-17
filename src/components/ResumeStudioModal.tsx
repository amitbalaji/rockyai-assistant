import React, { useRef, useState } from "react";
import {
  Building2,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AnswerContent } from "./AnswerContent";

export interface TailoredResumeResult {
  companyName: string;
  roleTitle: string;
  tailoredResume: string;
  keyChanges: string[];
  missingSkills: string[];
  companyInsights: string;
  likelyQuestions: string[];
  questionsToAsk: string[];
}

export interface AppliedCallProfile {
  companyName: string;
  roleTitle: string;
  hasResume: boolean;
  hasInsights: boolean;
  gapsCount: number;
  appliedAt: number;
}

interface ResumeStudioModalProps {
  open: boolean;
  onClose: () => void;
  resumeText: string;
  onResumeTextChange: (val: string) => void;
  jobDescription: string;
  onJobDescriptionChange: (val: string) => void;
  companyName: string;
  onCompanyNameChange: (val: string) => void;
  result: TailoredResumeResult | null;
  onResultChange: (res: TailoredResumeResult | null) => void;
  isExtractingResume: boolean;
  onUploadFile: (file: File) => Promise<void>;
  onApplyForCall: (combinedContext: string, profile: AppliedCallProfile) => void;
  onClearForm: () => void;
}

type ResultTab = "resume" | "improvements" | "insights";

export const ResumeStudioModal: React.FC<ResumeStudioModalProps> = ({
  open,
  onClose,
  resumeText,
  onResumeTextChange,
  jobDescription,
  onJobDescriptionChange,
  companyName,
  onCompanyNameChange,
  result,
  onResultChange,
  isExtractingResume,
  onUploadFile,
  onApplyForCall,
  onClearForm,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("resume");
  const [isTailoring, setIsTailoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedResume, setCopiedResume] = useState(false);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      await onUploadFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read file.");
    }
  };

  const handleTailor = async () => {
    if (!resumeText.trim()) {
      setError("Upload or paste your resume first.");
      return;
    }
    if (!jobDescription.trim()) {
      setError("Paste the Job Description to tailor your resume and generate company insights.");
      return;
    }

    setError(null);
    setIsTailoring(true);
    try {
      const res = await fetch("/api/tailor-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: resumeText.trim(),
          jobDescription: jobDescription.trim(),
          companyName: companyName.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        throw new Error(data.error || "Could not tailor resume.");
      }
      onResultChange(data as TailoredResumeResult);
      setActiveTab("resume");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not tailor resume.");
    } finally {
      setIsTailoring(false);
    }
  };

  const handleCopyTailored = async () => {
    if (!result?.tailoredResume) return;
    try {
      await navigator.clipboard.writeText(result.tailoredResume);
      setCopiedResume(true);
      window.setTimeout(() => setCopiedResume(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleDownloadTailored = () => {
    if (!result?.tailoredResume) return;
    const slug = (result.companyName || result.roleTitle || "tailored")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    const blob = new Blob([result.tailoredResume], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resume-${slug || "tailored"}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleUseForLiveCall = () => {
    const activeResume = result?.tailoredResume?.trim() || resumeText.trim();
    const resolvedCompany = (result?.companyName || companyName).trim();
    const resolvedRole = (result?.roleTitle || "").trim();
    const gaps = (result?.missingSkills || []).map((g) => g.trim()).filter(Boolean);
    const changes = (result?.keyChanges || []).map((c) => c.trim()).filter(Boolean);
    const insights = (result?.companyInsights || "").trim();

    // Priority order ensures Company, Insights, and Resume Skill Gaps are NEVER truncated
    const parts: string[] = [];
    if (resolvedCompany || resolvedRole) {
      parts.push(
        `TARGET INTERVIEW ROLE: ${[resolvedRole, resolvedCompany ? `at ${resolvedCompany}` : ""].filter(Boolean).join(" ")}`
      );
    }
    if (insights) {
      parts.push(`COMPANY INSIGHTS & HIRING PRIORITIES:\n${insights.slice(0, 1600)}`);
    }
    if (gaps.length > 0) {
      parts.push(
        `RESUME SKILL GAPS & HOW TO POSITION THEM HONESTLY:\n${gaps.map((g) => `- ${g}`).join("\n")}`
      );
    }
    if (changes.length > 0) {
      parts.push(
        `KEY RESUME STRENGTHS ALIGNED TO THIS ROLE:\n${changes.map((c) => `- ${c}`).join("\n")}`
      );
    }
    if (activeResume) {
      parts.push(`CANDIDATE RESUME:\n${activeResume.slice(0, 4200)}`);
    }
    if (jobDescription.trim()) {
      parts.push(`JOB DESCRIPTION:\n${jobDescription.trim().slice(0, 1800)}`);
    }

    onApplyForCall(parts.join("\n\n"), {
      companyName: resolvedCompany,
      roleTitle: resolvedRole,
      hasResume: Boolean(activeResume),
      hasInsights: Boolean(insights),
      gapsCount: gaps.length,
      appliedAt: Date.now(),
    });
    onClose();
  };

  const handleClear = () => {
    setError(null);
    setActiveTab("resume");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onClearForm();
  };

  const hasFormContent = Boolean(
    resumeText.trim() || companyName.trim() || jobDescription.trim() || result
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/55 backdrop-blur-xs">
      <div className="w-full max-w-6xl h-[92dvh] sm:h-[88dvh] bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
              Resume Studio &amp; Company Insights
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Upload your resume and paste a job description to tailor your resume and prepare company insights.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isTailoring || !hasFormContent}
              onClick={handleClear}
              title="Clear resume, company, job description, and generated output"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Form</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Close resume studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Error */}
        {error && (
          <div className="px-4 sm:px-6 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 flex items-center justify-between gap-3 text-xs text-red-800 dark:text-red-300 shrink-0">
            <span className="break-words">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="font-medium underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Responsive 2-Column Body (stacks cleanly on mobile/tablet) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-y-auto lg:overflow-hidden">
          {/* LEFT: Inputs (Resume Upload + JD Paste) */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#F7F8FA] dark:bg-[#0B0E14]">
            <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-4 lg:overflow-y-auto flex flex-col">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="studio-resume-input"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Your Resume
                </label>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,.doc,.docx,image/png,image/jpeg"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isExtractingResume}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isExtractingResume ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Reading file...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload PDF / TXT</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                id="studio-resume-input"
                value={resumeText}
                onChange={(e) => onResumeTextChange(e.target.value)}
                rows={7}
                placeholder="Upload your resume file or paste your current resume text here..."
                className="w-full px-3 py-2.5 text-xs sm:text-sm leading-relaxed bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="studio-company-input"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Target Company (optional)
              </label>
              <input
                id="studio-company-input"
                type="text"
                value={companyName}
                onChange={(e) => onCompanyNameChange(e.target.value)}
                placeholder="e.g. Stripe, Atlassian, Microsoft, Swiggy"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              />
            </div>

            <div className="space-y-1.5 flex-1 flex flex-col">
              <label
                htmlFor="studio-jd-input"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Job Description
              </label>
              <textarea
                id="studio-jd-input"
                value={jobDescription}
                onChange={(e) => onJobDescriptionChange(e.target.value)}
                rows={7}
                placeholder="Paste the full job description (responsibilities, required skills, about the company)..."
                className="w-full flex-1 min-h-[140px] px-3 py-2.5 text-xs sm:text-sm leading-relaxed bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 resize-y"
              />
            </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F7F8FA] dark:bg-[#0B0E14] flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isTailoring || !resumeText.trim() || !jobDescription.trim()}
                onClick={handleTailor}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {isTailoring ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Tailoring Resume &amp; Insights...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Tailor Resume &amp; Company Insights</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isTailoring || !hasFormContent}
                onClick={handleClear}
                title="Clear resume, company, job description, and generated output"
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Generated Tailored Resume, Match Improvements & Company Insights */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-white dark:bg-[#131720]">
            {/* Tab Bar + Quick Actions */}
            <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg overflow-x-auto max-w-full"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "resume"}
                  onClick={() => setActiveTab("resume")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === "resume"
                      ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  Tailored Resume
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "improvements"}
                  onClick={() => setActiveTab("improvements")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === "improvements"
                      ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  Match &amp; Gaps
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "insights"}
                  onClick={() => setActiveTab("insights")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === "insights"
                      ? "bg-white dark:bg-[#1E2432] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  Company Insights
                </button>
              </div>

              {result && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyTailored}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copiedResume ? (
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
                  <button
                    type="button"
                    onClick={handleDownloadTailored}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              )}
            </div>

            {/* Result Content */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
              {isTailoring ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3 text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" />
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      Rewriting resume &amp; analyzing company insights...
                    </p>
                    <p className="text-xs mt-1">
                      Aligning your real experience with the JD keywords and interview focus areas.
                    </p>
                  </div>
                </div>
              ) : !result ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center max-w-md mx-auto px-4">
                  <div className="flex items-center gap-2 text-slate-400 mb-3">
                    <FileText className="w-5 h-5" />
                    <Building2 className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                    Tailored resume &amp; company insights appear here
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Upload your resume and paste the job description on the left. You&apos;ll get an ATS-ready updated resume, missing skill tips, company insights, and likely interview questions.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Metadata header (clean unboxed text with separators) */}
                  {(result.companyName || result.roleTitle) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
                      {result.companyName && (
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {result.companyName}
                        </span>
                      )}
                      {result.companyName && result.roleTitle && <span aria-hidden="true">·</span>}
                      {result.roleTitle && <span>{result.roleTitle}</span>}
                    </div>
                  )}

                  {activeTab === "resume" && (
                    <div className="space-y-3">
                      <textarea
                        value={result.tailoredResume}
                        onChange={(e) =>
                          onResultChange({ ...result, tailoredResume: e.target.value })
                        }
                        rows={18}
                        aria-label="Tailored resume text"
                        className="w-full px-4 py-3 text-xs sm:text-sm leading-relaxed font-sans bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                      />
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        You can edit the tailored resume above directly before copying, downloading, or applying it to live call answers.
                      </p>
                    </div>
                  )}

                  {activeTab === "improvements" && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2.5">
                          Key Resume Updates &amp; JD Alignment
                        </h3>
                        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {(result.keyChanges || []).map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span className="text-[#16A34A] dark:text-emerald-400 font-semibold shrink-0">
                                •
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                        <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2.5">
                          Skill Gaps to Watch &amp; How to Position Them
                        </h3>
                        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {(result.missingSkills || []).map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span className="text-[#D97706] dark:text-amber-400 font-semibold shrink-0">
                                •
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === "insights" && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2.5">
                          Company Overview &amp; Hiring Focus
                        </h3>
                        <AnswerContent text={result.companyInsights || ""} />
                      </div>

                      {result.likelyQuestions?.length > 0 && (
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                          <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2.5">
                            Likely Interview Questions for You
                          </h3>
                          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                            {result.likelyQuestions.map((q, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <span className="font-mono tabular-nums text-xs text-slate-400 mt-1 shrink-0">
                                  {idx + 1}.
                                </span>
                                <span>{q}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {result.questionsToAsk?.length > 0 && (
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                          <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2.5">
                            Smart Questions to Ask the Interviewer
                          </h3>
                          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                            {result.questionsToAsk.map((q, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <span className="text-[#2563EB] dark:text-[#60A5FA] font-semibold shrink-0">
                                  •
                                </span>
                                <span>{q}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 dark:bg-[#0F131B] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Applying loads your resume, company insights, and skill gaps directly into live call answers.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!resumeText.trim() && !result?.tailoredResume}
              onClick={handleUseForLiveCall}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply to Current Call</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
