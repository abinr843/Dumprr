"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  X,
  Code2,
  FileCode,
  Sparkles,
  Pin,
  Loader2,
  Check,
  Terminal,
  FileText,
} from "lucide-react";
import gsap from "gsap";
import { toast } from "@/components/ui/Toast";
import type { CodeItem } from "@/types/code";

const EXTENSION_MAP: Record<string, string> = {
  c: "c",
  h: "c",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  py: "python",
  html: "html",
  htm: "html",
  css: "css",
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  sql: "sql",
  java: "java",
};

const SUBJECT_SUGGESTIONS = [
  "Data Structures",
  "Algorithms",
  "Web Lab",
  "DBMS / SQL",
  "Python Lab",
  "Operating Systems",
  "Computer Networks",
];

const LANGUAGE_BADGES: Record<string, { label: string; color: string; bg: string }> = {
  c: { label: "C", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.15)" },
  cpp: { label: "C++", color: "#60a5fa", bg: "rgba(96, 165, 250, 0.15)" },
  python: { label: "Python", color: "#34d399", bg: "rgba(52, 211, 153, 0.15)" },
  html: { label: "HTML", color: "#fb923c", bg: "rgba(251, 146, 60, 0.15)" },
  css: { label: "CSS", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.15)" },
  javascript: { label: "JavaScript", color: "#facc15", bg: "rgba(250, 204, 21, 0.15)" },
  typescript: { label: "TypeScript", color: "#818cf8", bg: "rgba(129, 140, 248, 0.15)" },
  sql: { label: "SQL", color: "#c084fc", bg: "rgba(192, 132, 252, 0.15)" },
  java: { label: "Java", color: "#f87171", bg: "rgba(248, 113, 113, 0.15)" },
};

interface CreateCodeModalProps {
  onClose: () => void;
  onSuccess: (code: CodeItem) => void;
  initialCode?: CodeItem | null;
}

export function CreateCodeModal({ onClose, onSuccess, initialCode }: CreateCodeModalProps) {
  const [title, setTitle] = useState(initialCode?.title || "");
  const [filename, setFilename] = useState(initialCode?.filename || "");
  const [language, setLanguage] = useState(initialCode?.language || "c");
  const [subject, setSubject] = useState(initialCode?.subject || "Data Structures");
  const [code, setCode] = useState(initialCode?.code || "");
  const [description, setDescription] = useState(initialCode?.description || "");
  const [isPinned, setIsPinned] = useState(initialCode?.is_pinned || false);
  const [loading, setLoading] = useState(false);

  const backdropRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  // GSAP Smooth Entrance Animation
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    if (backdropRef.current && modalRef.current) {
      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.24, ease: "power2.out" }
      );
      gsap.fromTo(
        modalRef.current,
        { scale: 0.94, opacity: 0, y: 16 },
        { scale: 1, opacity: 1, y: 0, duration: 0.32, ease: "power3.out" }
      );
    }
  }, []);

  const handleSmoothClose = () => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !backdropRef.current || !modalRef.current) {
      onClose();
      return;
    }

    gsap.to(backdropRef.current, { opacity: 0, duration: 0.18, ease: "power2.in" });
    gsap.to(modalRef.current, {
      scale: 0.95,
      opacity: 0,
      y: 10,
      duration: 0.2,
      ease: "power2.in",
      onComplete: onClose,
    });
  };

  // Auto-detect language when typing filename
  const handleFilenameChange = (val: string) => {
    setFilename(val);
    const ext = val.split(".").pop()?.toLowerCase();
    if (ext && EXTENSION_MAP[ext]) {
      setLanguage(EXTENSION_MAP[ext]);
    }
  };

  // Support Tab key indentation inside textarea
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextCode = code.substring(0, start) + "  " + code.substring(end);
      setCode(nextCode);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  // Sync line numbers gutter scroll with textarea
  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  const lineCount = useMemo(() => {
    return Math.max(1, code.split("\n").length);
  }, [code]);

  const charCount = useMemo(() => code.length, [code]);

  const estimatedKb = useMemo(() => {
    const bytes = new Blob([code]).size;
    return (bytes / 1024).toFixed(1);
  }, [code]);

  const currentBadge = LANGUAGE_BADGES[language] || {
    label: language.toUpperCase(),
    color: "#818cf8",
    bg: "rgba(129, 140, 248, 0.15)",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !filename.trim() || !code.trim()) {
      toast.error("Title, filename, and code are required.");
      return;
    }

    setLoading(true);
    try {
      const isEditing = Boolean(initialCode);
      const url = isEditing ? `/api/codes/${initialCode!.id}` : "/api/codes";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          filename: filename.trim(),
          language: language.toLowerCase(),
          subject: subject.trim() || "General",
          code,
          description: description.trim() || null,
          is_pinned: isPinned,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || errorData?.message || "Failed to save code");
      }

      const resData = await res.json();
      toast.success(isEditing ? "Code updated successfully!" : "Code published to repository!");
      onSuccess(resData.code);
      handleSmoothClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div ref={backdropRef} className="modal-backdrop" onClick={handleSmoothClose} />
      <div className="modal-wrapper" role="dialog" aria-modal="true">
        <form ref={modalRef} onSubmit={handleSubmit} className="ide-workbench">
          {/* ── IDE Titlebar ── */}
          <div className="ide-titlebar">
            <div className="window-dots">
              <span className="dot red" />
              <span className="dot yellow" />
              <span className="dot green" />
            </div>

            <div className="titlebar-center">
              <div className="ide-tab">
                <FileCode size={13} className="tab-icon" />
                <span className="tab-title">
                  {filename.trim() ? filename : "untitled.c"}
                </span>
                <span
                  className="tab-lang-badge"
                  style={{
                    color: currentBadge.color,
                    background: currentBadge.bg,
                    borderColor: `${currentBadge.color}40`,
                  }}
                >
                  {currentBadge.label}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSmoothClose}
              className="close-btn"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>
          </div>

          {/* ── Metadata Workbench Inputs ── */}
          <div className="workbench-body">
            <div className="meta-strip">
              {/* Program Title */}
              <div className="meta-field flex-2">
                <label className="field-label">Program Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Circular Queue Implementation using Array"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="meta-input"
                />
              </div>

              {/* Subject / Course */}
              <div className="meta-field flex-1">
                <label className="field-label">Subject / Course</label>
                <input
                  type="text"
                  placeholder="e.g. Data Structures"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="meta-input"
                />
              </div>
            </div>

            {/* Subject Suggestion Chips */}
            <div className="chips-row">
              <span className="chips-label">Quick Suggestions:</span>
              {SUBJECT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip-pill ${subject === s ? "active" : ""}`}
                  onClick={() => setSubject(s)}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Filename & Language Bar */}
            <div className="meta-strip">
              <div className="meta-field flex-2">
                <label className="field-label">
                  Source Filename * <span className="hint-text">(auto-detects language)</span>
                </label>
                <div className="input-with-icon">
                  <Terminal size={14} className="input-icon" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. circular_queue.c"
                    value={filename}
                    onChange={(e) => handleFilenameChange(e.target.value)}
                    className="meta-input font-mono"
                  />
                </div>
              </div>

              <div className="meta-field flex-1">
                <label className="field-label">Target Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="meta-select"
                >
                  <option value="c">C (.c)</option>
                  <option value="cpp">C++ (.cpp)</option>
                  <option value="python">Python (.py)</option>
                  <option value="html">HTML (.html)</option>
                  <option value="css">CSS (.css)</option>
                  <option value="javascript">JavaScript (.js)</option>
                  <option value="typescript">TypeScript (.ts)</option>
                  <option value="sql">SQL (.sql)</option>
                  <option value="java">Java (.java)</option>
                </select>
              </div>
            </div>

            {/* ── True IDE Editor Canvas ── */}
            <div className="editor-container">
              <div className="editor-top-bar">
                <div className="editor-status-left">
                  <span className="editor-mode-pill">SOURCE CODE</span>
                  <span className="editor-hint">Tab key creates 2-space indentation</span>
                </div>
                <div className="editor-status-right">
                  <span className="stat-pill">{lineCount} lines</span>
                  <span className="stat-pill">{estimatedKb} KB</span>
                </div>
              </div>

              <div className="editor-canvas">
                {/* Gutter with line numbers */}
                <div ref={gutterRef} className="editor-gutter" aria-hidden="true">
                  {Array.from({ length: lineCount }).map((_, i) => (
                    <div key={i} className="gutter-num">
                      {i + 1}
                    </div>
                  ))}
                </div>

                {/* Textarea */}
                <textarea
                  ref={textareaRef}
                  required
                  placeholder="// Paste or write complete source code here...
#include <stdio.h>

int main() {
    printf(&quot;Hello, DUMPR!\\n&quot;);
    return 0;
}"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onScroll={handleScroll}
                  className="editor-textarea"
                  spellCheck={false}
                />
              </div>

              {/* Editor bottom status bar */}
              <div className="editor-bottom-bar">
                <div className="bottom-info">
                  <span>UTF-8</span>
                  <span className="dot-sep">·</span>
                  <span>Spaces: 2</span>
                  <span className="dot-sep">·</span>
                  <span>{charCount} characters</span>
                </div>
                <div className="bottom-lang">
                  <span
                    className="lang-pill"
                    style={{ color: currentBadge.color }}
                  >
                    ● {currentBadge.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Note / Sample Output */}
            <div className="meta-field">
              <label className="field-label">Compilation Note or Sample Output (Optional)</label>
              <input
                type="text"
                placeholder="e.g. gcc -o queue circular_queue.c | Output: Queue overflow at item 5"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="meta-input"
              />
            </div>

            {/* Pinned Toggle */}
            <label className="pin-toggle">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="checkbox"
              />
              <Pin size={15} className={isPinned ? "text-amber" : "text-muted"} />
              <span className="pin-label">Pin snippet to top of repository feed</span>
            </label>
          </div>

          {/* ── Footer ── */}
          <div className="ide-footer">
            <button
              type="button"
              onClick={handleSmoothClose}
              className="cancel-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="publish-btn"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <>
                  <Check size={15} />
                  <span>{initialCode ? "Save Snippet" : "Publish to Repository"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <style jsx>{`
        .modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(4, 7, 15, 0.82);
          backdrop-filter: blur(10px);
          z-index: 990;
        }
        .modal-wrapper {
          position: fixed;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 991;
          padding: 20px;
        }

        .ide-workbench {
          width: 100%;
          max-width: 960px;
          max-height: 94vh;
          background: #090e1a;
          border: 1px solid rgba(99, 102, 241, 0.28);
          border-radius: var(--radius-xl, 16px);
          box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.8), 0 0 40px -10px rgba(99, 102, 241, 0.2);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        /* ── Titlebar ── */
        .ide-titlebar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 18px;
          background: #070a14;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        }
        .window-dots {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 60px;
        }
        .dot {
          width: 11px;
          height: 11px;
          border-radius: 50%;
        }
        .dot.red { background: #ef4444; box-shadow: 0 0 6px rgba(239, 68, 68, 0.4); }
        .dot.yellow { background: #f59e0b; box-shadow: 0 0 6px rgba(245, 158, 11, 0.4); }
        .dot.green { background: #10b981; box-shadow: 0 0 6px rgba(16, 185, 129, 0.4); }

        .titlebar-center {
          display: flex;
          align-items: center;
        }
        .ide-tab {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 5px 14px;
          background: #0d1424;
          border: 1px solid rgba(99, 102, 241, 0.3);
          border-radius: var(--radius-md, 8px);
        }
        .tab-icon {
          color: var(--color-primary-light, #818cf8);
        }
        .tab-title {
          font-family: var(--font-mono, "JetBrains Mono", monospace);
          font-size: 12.5px;
          color: #e2e8f0;
          font-weight: 600;
        }
        .tab-lang-badge {
          font-size: 10px;
          font-weight: 700;
          padding: 2px 7px;
          border-radius: 9999px;
          border: 1px solid;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .close-btn {
          width: 28px;
          height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: var(--radius-md, 6px);
          color: var(--text-muted, #94a3b8);
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          cursor: pointer;
          transition: all 140ms ease;
        }
        .close-btn:hover {
          color: white;
          background: rgba(239, 68, 68, 0.25);
          border-color: #ef4444;
        }

        /* ── Workbench Body ── */
        .workbench-body {
          padding: 18px 22px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 14px;
          max-height: calc(94vh - 120px);
        }

        .meta-strip {
          display: flex;
          gap: 14px;
        }
        .flex-1 { flex: 1; }
        .flex-2 { flex: 2; }

        .meta-field {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .field-label {
          font-size: 11.5px;
          font-weight: 600;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        .hint-text {
          font-weight: 400;
          color: #64748b;
          text-transform: none;
        }

        .meta-input, .meta-select {
          width: 100%;
          padding: 8px 12px;
          border-radius: var(--radius-md, 8px);
          background: #0d1322;
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #f1f5f9;
          font-size: 13px;
          outline: none;
          transition: all 140ms ease;
        }
        .meta-input:focus, .meta-select:focus {
          border-color: var(--color-primary, #6366f1);
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25);
        }
        .font-mono {
          font-family: var(--font-mono, "JetBrains Mono", monospace);
        }

        .input-with-icon {
          position: relative;
          display: flex;
          align-items: center;
        }
        .input-icon {
          position: absolute;
          left: 12px;
          color: #38bdf8;
          pointer-events: none;
        }
        .input-with-icon .meta-input {
          padding-left: 36px;
          color: #38bdf8;
        }

        /* Chips */
        .chips-row {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: -4px;
        }
        .chips-label {
          font-size: 11px;
          color: #64748b;
        }
        .chip-pill {
          font-size: 11px;
          padding: 3px 10px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: #94a3b8;
          cursor: pointer;
          transition: all 130ms;
        }
        .chip-pill:hover {
          color: #e2e8f0;
          background: rgba(99, 102, 241, 0.12);
          border-color: rgba(99, 102, 241, 0.3);
        }
        .chip-pill.active {
          color: #a5b4fc;
          background: rgba(99, 102, 241, 0.22);
          border-color: #6366f1;
          font-weight: 600;
        }

        /* ── Editor Canvas ── */
        .editor-container {
          display: flex;
          flex-direction: column;
          background: #060911;
          border: 1px solid rgba(99, 102, 241, 0.25);
          border-radius: var(--radius-lg, 10px);
          overflow: hidden;
          box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.5);
        }
        .editor-top-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 6px 12px;
          background: #090e1c;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .editor-status-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .editor-mode-pill {
          font-size: 10px;
          font-weight: 700;
          color: #a5b4fc;
          background: rgba(99, 102, 241, 0.18);
          padding: 2px 7px;
          border-radius: 4px;
          letter-spacing: 0.05em;
        }
        .editor-hint {
          font-size: 11px;
          color: #64748b;
        }
        .editor-status-right {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .stat-pill {
          font-size: 10.5px;
          color: #94a3b8;
          background: rgba(255, 255, 255, 0.04);
          padding: 2px 7px;
          border-radius: 4px;
          border: 1px solid rgba(255, 255, 255, 0.06);
        }

        .editor-canvas {
          display: flex;
          position: relative;
          min-height: 280px;
          max-height: 380px;
        }
        .editor-gutter {
          width: 48px;
          background: #080c18;
          border-right: 1px solid rgba(255, 255, 255, 0.06);
          padding: 12px 6px;
          text-align: right;
          user-select: none;
          overflow: hidden;
        }
        .gutter-num {
          font-family: var(--font-mono, "JetBrains Mono", monospace);
          font-size: 12px;
          line-height: 1.6;
          color: #475569;
        }

        .editor-textarea {
          flex: 1;
          padding: 12px 14px;
          background: transparent;
          border: none;
          color: #e2e8f0;
          font-family: var(--font-mono, "JetBrains Mono", Consolas, monospace);
          font-size: 12.5px;
          line-height: 1.6;
          outline: none;
          resize: none;
          white-space: pre;
          overflow-wrap: normal;
          overflow-x: auto;
          overflow-y: auto;
          tab-size: 2;
        }

        .editor-bottom-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 5px 12px;
          background: #090e1c;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          font-size: 11px;
          color: #64748b;
        }
        .bottom-info {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .dot-sep {
          color: #334155;
        }
        .lang-pill {
          font-weight: 600;
          font-size: 11px;
        }

        /* Pin Toggle */
        .pin-toggle {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          color: #cbd5e1;
          cursor: pointer;
          user-select: none;
          margin-top: 2px;
        }
        .checkbox {
          cursor: pointer;
          accent-color: var(--color-primary, #6366f1);
          width: 16px;
          height: 16px;
        }
        .text-amber { color: #f59e0b; }
        .text-muted { color: #64748b; }

        /* ── Footer ── */
        .ide-footer {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 12px;
          padding: 14px 22px;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
          background: #070a14;
        }
        .cancel-btn {
          padding: 8px 18px;
          font-size: 13px;
          font-weight: 500;
          color: #94a3b8;
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--radius-md, 8px);
          cursor: pointer;
          transition: all 130ms;
        }
        .cancel-btn:hover {
          color: white;
          background: rgba(255, 255, 255, 0.05);
        }
        .publish-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 22px;
          font-size: 13px;
          font-weight: 600;
          color: white;
          background: linear-gradient(135deg, #4f46e5, #3b82f6);
          border: 1px solid #6366f1;
          border-radius: var(--radius-md, 8px);
          box-shadow: 0 4px 18px rgba(79, 70, 229, 0.4);
          cursor: pointer;
          transition: all 150ms ease;
        }
        .publish-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 24px rgba(79, 70, 229, 0.55);
        }
        .publish-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 680px) {
          .meta-strip {
            flex-direction: column;
            gap: 12px;
          }
          .ide-workbench {
            max-height: 96vh;
          }
          .editor-canvas {
            min-height: 220px;
          }
        }
      `}</style>
    </>
  );
}
