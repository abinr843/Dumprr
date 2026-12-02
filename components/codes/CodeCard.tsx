"use client";

import React, { useState, useRef, useEffect, useCallback, useId } from "react";
import {
  Copy,
  Check,
  Download,
  WrapText,
  MousePointerClick,
  FileCode,
  Calendar,
  Sparkles,
  ExternalLink,
  Eye,
  Trash2,
  Edit2,
  ChevronDown,
  Terminal,
} from "lucide-react";
import type { CodeItem } from "@/types/code";
import { toast } from "@/components/ui/Toast";
import { HighlightedCode } from "./highlightCode";

interface CodeCardProps {
  item: CodeItem;
  isAdmin?: boolean;
  isOpen?: boolean;
  onToggle?: (id: string, nextOpen: boolean) => void;
  onEdit?: (item: CodeItem) => void;
  onDelete?: (id: string) => void;
}

const LANGUAGE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  c: { label: "C", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.14)" },
  cpp: { label: "C++", color: "#60a5fa", bg: "rgba(96, 165, 250, 0.14)" },
  python: { label: "Python", color: "#34d399", bg: "rgba(52, 211, 153, 0.14)" },
  html: { label: "HTML", color: "#fb923c", bg: "rgba(251, 146, 60, 0.14)" },
  javascript: { label: "JS", color: "#facc15", bg: "rgba(250, 204, 21, 0.14)" },
  typescript: { label: "TS", color: "#818cf8", bg: "rgba(129, 140, 248, 0.14)" },
  sql: { label: "SQL", color: "#c084fc", bg: "rgba(192, 132, 252, 0.14)" },
  java: { label: "Java", color: "#f87171", bg: "rgba(248, 113, 113, 0.14)" },
  css: { label: "CSS", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.14)" },
};

export function CodeCard({
  item,
  isAdmin = false,
  isOpen: controlledOpen,
  onToggle,
  onEdit,
  onDelete,
}: CodeCardProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);
  const codeRef = useRef<HTMLPreElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpenState = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onToggle?.(item.id, next);
    },
    [isControlled, item.id, onToggle]
  );

  // Sync hidden="until-found" and listen for browser Find-in-Page (beforematch)
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    if (!open) {
      el.setAttribute("hidden", "until-found");
    } else {
      el.removeAttribute("hidden");
    }

    const handleBeforeMatch = () => {
      setOpenState(true);
    };

    el.addEventListener("beforematch", handleBeforeMatch);
    return () => el.removeEventListener("beforematch", handleBeforeMatch);
  }, [open, setOpenState]);

  const lines = (item.code || "").split("\n");
  const langKey = (item.language || "c").toLowerCase();
  const langInfo = LANGUAGE_CONFIG[langKey] || {
    label: item.language.toUpperCase(),
    color: "#818cf8",
    bg: "rgba(99, 102, 241, 0.14)",
  };

  const formattedDate = new Date(item.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // 1. One-Click Copy Full Code (always available even when collapsed)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopied(true);
      toast.success("Code copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy code");
    }
  };

  // 2. Direct Source File Download (.c, .py, .html) via in-memory Blob
  const handleDownload = () => {
    try {
      const blob = new Blob([item.code], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = item.filename || `snippet.${item.language}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${item.filename}`);
    } catch {
      toast.error("Download failed");
    }
  };

  // 3. One-Click Select All
  const handleSelectAll = () => {
    if (!codeRef.current) return;
    const range = document.createRange();
    range.selectNodeContents(codeRef.current);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    toast.info("Full code selected");
  };

  return (
    <article
      className={`code-card ${item.is_pinned ? "code-card-pinned" : ""} ${open ? "is-open" : ""}`}
      id={`code-${item.id}`}
      style={{ "--lang-accent": langInfo.color } as React.CSSProperties}
    >
      {/* Subtle language-tinted accent stripe */}
      <div
        aria-hidden="true"
        className="card-accent-bar"
        style={{ background: langInfo.color }}
      />

      {/* ── Always-Visible Dropdown Header Bar ── */}
      <div className="code-header">
        {/* Heading wraps native button per ARIA & Accordion Best Practices */}
        <h3 className="code-heading">
          <button
            type="button"
            className="code-trigger"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpenState(!open)}
          >
            {/* Left Chevron Indicator */}
            <span className={`chevron-badge ${open ? "open" : ""}`} aria-hidden="true">
              <ChevronDown size={16} />
            </span>

            {/* Language Tag */}
            <span
              className="lang-chip"
              style={{
                color: langInfo.color,
                background: langInfo.bg,
                borderColor: `${langInfo.color}38`,
              }}
            >
              {langInfo.label}
            </span>

            {/* Title + Compact Metadata */}
            <span className="trigger-content">
              <span className="trigger-title-row">
                <span className="code-title">{item.title}</span>
                {item.is_pinned && (
                  <span className="pinned-badge">
                    <Sparkles size={11} />
                    Pinned
                  </span>
                )}
                {item.subject && <span className="subject-pill">{item.subject}</span>}
              </span>

              <span className="trigger-meta-row">
                <span className="meta-filename">
                  <FileCode size={12} />
                  {item.filename}
                </span>
                <span className="meta-dot" aria-hidden="true">·</span>
                <span className="meta-lines">{lines.length} lines</span>
                <span className="meta-dot" aria-hidden="true">·</span>
                <span className="meta-date">
                  <Calendar size={11} />
                  {formattedDate}
                </span>
                <span className="meta-hint">
                  {open ? "Click to collapse" : "Click to view code"}
                </span>
              </span>
            </span>
          </button>
        </h3>

        {/* Always-Visible Right Action Controls (Siblings, Never Nested Inside Trigger) */}
        <div className="code-header-actions">
          <button
            type="button"
            onClick={handleCopy}
            className={`copy-pill-btn ${copied ? "copied" : ""}`}
            aria-label={copied ? `Copied code for ${item.title}` : `Copy code for ${item.title}`}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? "Copied!" : "Copy Code"}</span>
          </button>

          {isAdmin && (
            <div className="admin-actions">
              {onEdit && (
                <button
                  type="button"
                  className="icon-action-btn edit"
                  onClick={() => onEdit(item)}
                  title="Edit code"
                  aria-label={`Edit ${item.title}`}
                >
                  <Edit2 size={13} />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  className="icon-action-btn delete"
                  onClick={() => onDelete(item.id)}
                  title="Delete code"
                  aria-label={`Delete ${item.title}`}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Collapsible Dropdown Body (hidden="until-found" for Ctrl+F searchability) ── */}
      <div
        ref={panelRef}
        id={panelId}
        className="code-dropdown-panel"
        hidden={open ? undefined : ("until-found" as unknown as boolean)}
      >
        <div className="code-dropdown-inner">
          {/* Code Toolbar */}
          <div className="code-toolbar">
            <div className="toolbar-info">
              <div className="window-dots" aria-hidden="true">
                <span className="dot red" />
                <span className="dot yellow" />
                <span className="dot green" />
              </div>
              <span className="filename-text">
                <FileCode size={13} className="filename-icon" />
                {item.filename}
              </span>
              <span className="line-count">{lines.length} lines</span>
            </div>

            <div className="toolbar-buttons">
              {langKey === "html" && (
                <button
                  type="button"
                  onClick={() => setShowHtmlPreview(!showHtmlPreview)}
                  className={`tool-btn html-toggle ${showHtmlPreview ? "active" : ""}`}
                >
                  <Eye size={13} />
                  <span>{showHtmlPreview ? "Show Source" : "Live Preview"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setWrapLines(!wrapLines)}
                className={`tool-btn ${wrapLines ? "active" : ""}`}
                title="Toggle word wrapping"
                aria-pressed={wrapLines}
              >
                <WrapText size={13} />
                <span className="btn-label">{wrapLines ? "Unwrap" : "Wrap"}</span>
              </button>

              <button
                type="button"
                onClick={handleSelectAll}
                className="tool-btn"
                title="Highlight all code for copying"
              >
                <MousePointerClick size={13} />
                <span className="btn-label">Select All</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="tool-btn download"
                title={`Download ${item.filename} directly to your device`}
              >
                <Download size={13} />
                <span>Download</span>
              </button>
            </div>
          </div>

          {/* Code Body (100% Unclamped) or HTML Live Preview */}
          {showHtmlPreview && langKey === "html" ? (
            <div className="html-preview-frame">
              <div className="preview-browser-bar">
                <div className="address-bar">
                  <ExternalLink size={11} />
                  <span>live-preview://{item.filename}</span>
                </div>
              </div>
              <iframe
                title={item.title}
                srcDoc={item.code}
                sandbox="allow-scripts"
                className="preview-iframe"
              />
            </div>
          ) : (
            <div className="code-viewer-container">
              {/* Monospace Line Numbers */}
              <div aria-hidden="true" className="line-numbers-gutter">
                {lines.map((_, idx) => (
                  <div key={idx} className="line-num">
                    {idx + 1}
                  </div>
                ))}
              </div>

              {/* Syntax-Highlighted Source Code */}
              <pre
                ref={codeRef}
                className={`code-pre ${wrapLines ? "wrap-enabled" : ""}`}
              >
                <code>
                  <HighlightedCode code={item.code} language={langKey} />
                </code>
              </pre>
            </div>
          )}

          {/* Optional Note / Output Footer */}
          {item.description && (
            <div className="code-footer">
              <span className="note-label">
                <Terminal size={12} />
                Expected Output / Note:
              </span>
              <p className="note-text">{item.description}</p>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .code-card {
          position: relative;
          background: var(--bg-card);
          border: 1px solid var(--border-default);
          border-radius: var(--radius-xl);
          overflow: hidden;
          box-shadow: var(--shadow-card);
          transition:
            transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
            border-color 180ms ease,
            box-shadow 220ms ease;
          display: flex;
          flex-direction: column;
        }
        .code-card:hover {
          border-color: color-mix(in srgb, var(--lang-accent, #6366f1) 45%, transparent);
          box-shadow:
            0 12px 32px -8px rgba(0, 0, 0, 0.45),
            0 0 0 1px color-mix(in srgb, var(--lang-accent, #6366f1) 18%, transparent);
          transform: translateY(-1px);
        }
        .code-card.is-open {
          border-color: color-mix(in srgb, var(--lang-accent, #6366f1) 50%, transparent);
          box-shadow:
            0 18px 44px -12px rgba(0, 0, 0, 0.58),
            0 0 28px -8px color-mix(in srgb, var(--lang-accent, #6366f1) 24%, transparent);
        }
        .code-card-pinned {
          border-color: rgba(245, 158, 11, 0.42);
        }
        .code-card-pinned:hover,
        .code-card-pinned.is-open {
          border-color: rgba(245, 158, 11, 0.65);
        }

        .card-accent-bar {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 3px;
          opacity: 0.72;
          transition: opacity 180ms ease, width 180ms ease;
          pointer-events: none;
          z-index: 2;
        }
        .code-card:hover .card-accent-bar,
        .code-card.is-open .card-accent-bar {
          opacity: 1;
          width: 4px;
        }

        /* ── Dropdown Header ── */
        .code-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 14px 18px;
          background: linear-gradient(
            135deg,
            color-mix(in srgb, var(--lang-accent, #6366f1) 6%, var(--bg-card)),
            var(--bg-surface)
          );
          transition: background 180ms ease;
        }
        .code-card.is-open .code-header {
          border-bottom: 1px solid var(--border-subtle);
        }

        .code-heading {
          flex: 1;
          min-width: 0;
          margin: 0;
          font-size: inherit;
          font-weight: inherit;
        }

        .code-trigger {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 12px;
          text-align: left;
          background: transparent;
          border: none;
          padding: 4px 6px 4px 2px;
          border-radius: var(--radius-md);
          cursor: pointer;
          color: inherit;
          min-height: 44px;
        }
        .code-trigger:focus-visible {
          outline: 2px solid var(--color-primary);
          outline-offset: 2px;
        }

        .chevron-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: var(--radius-md);
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          flex-shrink: 0;
          transform: rotate(-90deg);
          transition:
            transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
            background 160ms ease,
            color 160ms ease,
            border-color 160ms ease;
        }
        .code-trigger:hover .chevron-badge {
          background: rgba(99, 102, 241, 0.14);
          border-color: rgba(99, 102, 241, 0.35);
          color: var(--text-primary);
        }
        .chevron-badge.open {
          transform: rotate(0deg);
          background: rgba(99, 102, 241, 0.18);
          border-color: rgba(99, 102, 241, 0.45);
          color: var(--color-primary-light);
        }

        .lang-chip {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 38px;
          height: 32px;
          padding: 0 9px;
          border-radius: var(--radius-md);
          border: 1px solid;
          font-family: var(--font-mono, monospace);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          flex-shrink: 0;
        }

        .trigger-content {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
          flex: 1;
        }
        .trigger-title-row {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }
        .code-title {
          font-size: 1.02rem;
          font-weight: 700;
          color: var(--text-primary);
          letter-spacing: -0.015em;
          line-height: 1.3;
        }
        .code-trigger:hover .code-title {
          color: var(--color-primary-light);
        }
        .pinned-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 8px;
          border-radius: var(--radius-full, 9999px);
          font-size: 10.5px;
          font-weight: 700;
          color: #fbbf24;
          background: rgba(245, 158, 11, 0.14);
          border: 1px solid rgba(245, 158, 11, 0.32);
          letter-spacing: 0.02em;
        }
        .subject-pill {
          display: inline-flex;
          align-items: center;
          font-size: 11px;
          font-weight: 600;
          color: var(--color-primary-light);
          background: rgba(99, 102, 241, 0.12);
          border: 1px solid rgba(99, 102, 241, 0.25);
          padding: 2px 10px;
          border-radius: var(--radius-full, 9999px);
        }

        .trigger-meta-row {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px;
          font-size: 12px;
          color: var(--text-secondary);
        }
        .meta-filename {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-family: var(--font-mono, monospace);
          font-size: 11.5px;
          color: var(--text-secondary);
        }
        .meta-dot {
          opacity: 0.45;
        }
        .meta-lines {
          font-size: 11.5px;
          color: var(--text-muted);
        }
        .meta-date {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11.5px;
          color: var(--text-muted);
        }
        .meta-hint {
          font-size: 11px;
          font-weight: 500;
          color: var(--color-primary-light);
          opacity: 0;
          transform: translateX(-4px);
          transition: opacity 160ms ease, transform 160ms ease;
          margin-left: 4px;
        }
        .code-trigger:hover .meta-hint,
        .code-trigger:focus-visible .meta-hint {
          opacity: 0.9;
          transform: translateX(0);
        }

        /* ── Always-Visible Right Action Controls ── */
        .code-header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .copy-pill-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 36px;
          padding: 0 15px;
          border-radius: var(--radius-lg);
          font-size: 12.5px;
          font-weight: 600;
          color: #ffffff;
          background: linear-gradient(135deg, var(--color-primary), #4f46e5);
          border: 1px solid rgba(129, 140, 248, 0.45);
          box-shadow: 0 4px 14px -2px rgba(99, 102, 241, 0.45);
          cursor: pointer;
          transition:
            transform 140ms ease,
            box-shadow 160ms ease,
            background 160ms ease,
            border-color 160ms ease;
          white-space: nowrap;
        }
        .copy-pill-btn:hover {
          transform: translateY(-1px);
          background: linear-gradient(135deg, var(--color-primary-hover), #4338ca);
          box-shadow: 0 6px 20px -2px rgba(99, 102, 241, 0.6);
        }
        .copy-pill-btn:active {
          transform: translateY(0) scale(0.98);
        }
        .copy-pill-btn.copied {
          background: linear-gradient(135deg, #10b981, #059669);
          border-color: rgba(52, 211, 153, 0.6);
          box-shadow: 0 4px 16px -2px rgba(16, 185, 129, 0.5);
        }

        .admin-actions {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .icon-action-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: var(--radius-md);
          color: var(--text-muted);
          border: 1px solid var(--border-subtle);
          background: rgba(255, 255, 255, 0.04);
          transition: all 140ms ease;
          cursor: pointer;
        }
        .icon-action-btn:hover.edit {
          color: var(--color-primary-light);
          border-color: var(--color-primary);
          background: rgba(99, 102, 241, 0.15);
        }
        .icon-action-btn:hover.delete {
          color: #f87171;
          border-color: #ef4444;
          background: rgba(239, 68, 68, 0.15);
        }

        /* ── Expanded Dropdown Inner Wrapper ── */
        .code-dropdown-inner {
          display: flex;
          flex-direction: column;
        }

        /* ── Code Toolbar ── */
        .code-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 9px 18px;
          background: #0b101d;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .toolbar-info {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .window-dots {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-right: 4px;
        }
        .dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
        }
        .dot.red { background: #ef4444; opacity: 0.85; }
        .dot.yellow { background: #f59e0b; opacity: 0.85; }
        .dot.green { background: #10b981; opacity: 0.85; }

        .filename-text {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          font-family: var(--font-mono, monospace);
          color: #cbd5e1;
        }
        .filename-icon {
          color: #64748b;
        }
        .line-count {
          font-size: 11px;
          color: #64748b;
          background: rgba(255, 255, 255, 0.04);
          padding: 2px 7px;
          border-radius: 9999px;
        }
        .toolbar-buttons {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .tool-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 28px;
          padding: 4px 10px;
          border-radius: var(--radius-md);
          font-size: 12px;
          font-weight: 500;
          color: #94a3b8;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
          cursor: pointer;
          transition: all 140ms ease;
        }
        .tool-btn:hover {
          color: #f8fafc;
          background: rgba(255, 255, 255, 0.1);
          border-color: rgba(255, 255, 255, 0.16);
        }
        .tool-btn.active {
          color: #a5b4fc;
          background: rgba(99, 102, 241, 0.18);
          border-color: rgba(99, 102, 241, 0.45);
        }
        .tool-btn.html-toggle {
          color: #38bdf8;
          background: rgba(56, 189, 248, 0.1);
          border-color: rgba(56, 189, 248, 0.3);
        }
        .tool-btn.html-toggle:hover {
          background: rgba(56, 189, 248, 0.2);
        }
        .tool-btn.download:hover {
          color: #34d399;
          border-color: rgba(52, 211, 153, 0.45);
          background: rgba(52, 211, 153, 0.12);
        }

        /* ── Code Viewer ── */
        .code-viewer-container {
          display: flex;
          overflow-x: auto;
          background: #070b14;
          padding: 16px 0;
          font-family: "JetBrains Mono", "Fira Code", Consolas, Menlo, monospace;
          font-size: 13px;
          line-height: 22px;
        }
        .line-numbers-gutter {
          user-select: none;
          padding: 0 16px 0 18px;
          text-align: right;
          color: rgba(148, 163, 184, 0.32);
          border-right: 1px solid rgba(255, 255, 255, 0.07);
          font-size: 12px;
          flex-shrink: 0;
        }
        .line-num {
          height: 22px;
          line-height: 22px;
        }
        .code-pre {
          flex: 1;
          margin: 0;
          padding: 0 20px;
          color: #e2e8f0;
          white-space: pre;
          overflow-x: auto;
          line-height: 22px;
        }
        .code-pre.wrap-enabled {
          white-space: pre-wrap;
          word-break: break-word;
        }

        /* ── Live HTML Preview ── */
        .html-preview-frame {
          background: #ffffff;
          overflow: hidden;
        }
        .preview-browser-bar {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 8px 16px;
          background: #1e293b;
          border-bottom: 1px solid #334155;
        }
        .address-bar {
          display: flex;
          align-items: center;
          gap: 6px;
          background: #0f172a;
          color: #94a3b8;
          font-size: 11px;
          font-family: monospace;
          padding: 4px 12px;
          border-radius: 6px;
          flex: 1;
          max-width: 420px;
        }
        .preview-iframe {
          width: 100%;
          height: 380px;
          border: none;
          display: block;
        }

        /* ── Footer ── */
        .code-footer {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 8px;
          padding: 12px 20px;
          background: #0b101d;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          font-size: 12.5px;
          color: #cbd5e1;
        }
        .note-label {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-weight: 700;
          color: #818cf8;
          flex-shrink: 0;
        }
        .note-text {
          margin: 0;
          color: #94a3b8;
          line-height: 1.5;
        }

        @media (max-width: 768px) {
          .code-header {
            padding: 12px 14px;
            flex-wrap: wrap;
          }
          .code-header-actions {
            width: 100%;
            justify-content: flex-end;
            padding-top: 4px;
            border-top: 1px solid var(--border-subtle);
          }
          .code-toolbar {
            padding: 8px 14px;
          }
          .btn-label,
          .meta-hint {
            display: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .code-card,
          .card-accent-bar,
          .chevron-badge,
          .meta-hint,
          .copy-pill-btn {
            transition: none !important;
          }
        }
      `}</style>
    </article>
  );
}
