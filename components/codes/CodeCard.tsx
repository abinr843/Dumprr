"use client";

import React, { useState, useRef } from "react";
import {
  Copy,
  Check,
  Download,
  WrapText,
  MousePointerClick,
  Code2,
  FileCode,
  Calendar,
  Sparkles,
  ExternalLink,
  Eye,
  Trash2,
  Edit2,
} from "lucide-react";
import type { CodeItem } from "@/types/code";
import { toast } from "@/components/ui/Toast";

interface CodeCardProps {
  item: CodeItem;
  isAdmin?: boolean;
  onEdit?: (item: CodeItem) => void;
  onDelete?: (id: string) => void;
}

const LANGUAGE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  c: { label: "C", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.12)" },
  cpp: { label: "C++", color: "#60a5fa", bg: "rgba(96, 165, 250, 0.12)" },
  python: { label: "Python", color: "#34d399", bg: "rgba(52, 211, 153, 0.12)" },
  html: { label: "HTML", color: "#fb923c", bg: "rgba(251, 146, 60, 0.12)" },
  javascript: { label: "JavaScript", color: "#facc15", bg: "rgba(250, 204, 21, 0.12)" },
  typescript: { label: "TypeScript", color: "#818cf8", bg: "rgba(129, 140, 248, 0.12)" },
  sql: { label: "SQL", color: "#c084fc", bg: "rgba(192, 132, 252, 0.12)" },
  java: { label: "Java", color: "#f87171", bg: "rgba(248, 113, 113, 0.12)" },
  css: { label: "CSS", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.12)" },
};

export function CodeCard({ item, isAdmin = false, onEdit, onDelete }: CodeCardProps) {
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);
  const codeRef = useRef<HTMLPreElement>(null);

  const lines = (item.code || "").split("\n");
  const langKey = (item.language || "c").toLowerCase();
  const langInfo = LANGUAGE_CONFIG[langKey] || {
    label: item.language.toUpperCase(),
    color: "var(--color-primary-light)",
    bg: "rgba(99, 102, 241, 0.12)",
  };

  // 1. One-Click Copy Full Code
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
    <article className={`code-card ${item.is_pinned ? "code-card-pinned" : ""}`} id={`code-${item.id}`}>
      {/* ── Top Header Bar ── */}
      <div className="code-header">
        <div className="code-header-left">
          {item.is_pinned && (
            <span className="pinned-badge">
              <Sparkles size={12} />
              Pinned
            </span>
          )}
          <h3 className="code-title">{item.title}</h3>
          {item.subject && (
            <span className="subject-pill">{item.subject}</span>
          )}
        </div>

        <div className="code-header-right">
          <span className="code-date">
            <Calendar size={13} />
            {new Date(item.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>

          {isAdmin && (
            <div className="admin-actions">
              {onEdit && (
                <button
                  type="button"
                  className="icon-action-btn edit"
                  onClick={() => onEdit(item)}
                  title="Edit code"
                  aria-label="Edit code"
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
                  aria-label="Delete code"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Sticky Toolbar ── */}
      <div className="code-toolbar">
        <div className="toolbar-info">
          <span
            className="lang-badge"
            style={{ color: langInfo.color, background: langInfo.bg, borderColor: `${langInfo.color}33` }}
          >
            {langInfo.label}
          </span>
          <span className="filename-text">
            <FileCode size={13} className="filename-icon" />
            {item.filename}
          </span>
          <span className="line-count">({lines.length} lines)</span>
        </div>

        {/* Toolbar Utilities */}
        <div className="toolbar-buttons">
          {langKey === "html" && (
            <button
              type="button"
              onClick={() => setShowHtmlPreview(!showHtmlPreview)}
              className={`tool-btn html-toggle ${showHtmlPreview ? "active" : ""}`}
            >
              <Eye size={13} />
              <span>{showHtmlPreview ? "Show Source" : "▶ Live Preview"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setWrapLines(!wrapLines)}
            className={`tool-btn ${wrapLines ? "active" : ""}`}
            title="Toggle word wrapping"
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

          <button
            type="button"
            onClick={handleCopy}
            className={`tool-btn copy-btn ${copied ? "copied" : ""}`}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "Copied!" : "Copy Code"}</span>
          </button>
        </div>
      </div>

      {/* ── Code Body (100% Unclamped) ── */}
      {showHtmlPreview && langKey === "html" ? (
        <div className="html-preview-frame">
          <div className="preview-browser-bar">
            <div className="window-dots">
              <span className="dot red" />
              <span className="dot yellow" />
              <span className="dot green" />
            </div>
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

          {/* Full Source Code */}
          <pre
            ref={codeRef}
            className={`code-pre ${wrapLines ? "wrap-enabled" : ""}`}
          >
            <code>{item.code}</code>
          </pre>
        </div>
      )}

      {/* ── Optional Note / Output Footer ── */}
      {item.description && (
        <div className="code-footer">
          <span className="note-label">Expected Output / Note:</span>
          <p className="note-text">{item.description}</p>
        </div>
      )}

      <style jsx>{`
        .code-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-default);
          border-radius: var(--radius-xl);
          overflow: hidden;
          box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.4);
          transition: transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
          display: flex;
          flex-direction: column;
        }
        .code-card:hover {
          border-color: rgba(99, 102, 241, 0.35);
          box-shadow: 0 8px 30px -4px rgba(0, 0, 0, 0.6);
        }
        .code-card-pinned {
          border-color: rgba(245, 158, 11, 0.4);
          box-shadow: 0 0 25px -5px rgba(245, 158, 11, 0.15);
        }

        /* ── Header ── */
        .code-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 14px 20px;
          background: var(--bg-card);
          border-bottom: 1px solid var(--border-subtle);
        }
        .code-header-left {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
        }
        .pinned-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 8px;
          border-radius: var(--radius-full, 9999px);
          font-size: 11px;
          font-weight: 700;
          color: #fbbf24;
          background: rgba(245, 158, 11, 0.12);
          border: 1px solid rgba(245, 158, 11, 0.3);
          letter-spacing: 0.02em;
        }
        .code-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0;
          letter-spacing: -0.01em;
        }
        .subject-pill {
          display: inline-block;
          font-size: 11px;
          font-weight: 600;
          color: var(--color-primary-light);
          background: rgba(99, 102, 241, 0.12);
          border: 1px solid rgba(99, 102, 241, 0.22);
          padding: 2px 10px;
          border-radius: var(--radius-full, 9999px);
        }
        .code-header-right {
          display: flex;
          align-items: center;
          gap: 14px;
        }
        .code-date {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          color: var(--text-muted);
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
          width: 28px;
          height: 28px;
          border-radius: var(--radius-md);
          color: var(--text-muted);
          border: 1px solid var(--border-subtle);
          background: rgba(255, 255, 255, 0.04);
          transition: all 120ms;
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

        /* ── Toolbar ── */
        .code-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 8px 16px;
          background: rgba(18, 20, 29, 0.95);
          border-bottom: 1px solid var(--border-subtle);
        }
        .toolbar-info {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .lang-badge {
          display: inline-block;
          font-size: 11px;
          font-weight: 800;
          font-family: var(--font-mono, monospace);
          text-transform: uppercase;
          padding: 2px 8px;
          border-radius: 5px;
          border: 1px solid;
          letter-spacing: 0.05em;
        }
        .filename-text {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          font-family: var(--font-mono, monospace);
          color: var(--text-secondary);
        }
        .filename-icon {
          color: var(--text-muted);
        }
        .line-count {
          font-size: 11px;
          color: var(--text-muted);
          opacity: 0.8;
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
          padding: 5px 10px;
          border-radius: var(--radius-md);
          font-size: 12px;
          font-weight: 500;
          color: var(--text-secondary);
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid var(--border-subtle);
          cursor: pointer;
          transition: all 140ms ease;
        }
        .tool-btn:hover {
          color: var(--text-primary);
          background: rgba(255, 255, 255, 0.1);
          border-color: var(--border-default);
        }
        .tool-btn.active {
          color: var(--color-primary-light);
          background: rgba(99, 102, 241, 0.15);
          border-color: rgba(99, 102, 241, 0.4);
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
          border-color: rgba(52, 211, 153, 0.4);
          background: rgba(52, 211, 153, 0.1);
        }
        .copy-btn {
          background: var(--color-primary);
          color: white;
          border-color: var(--color-primary-hover);
          font-weight: 600;
        }
        .copy-btn:hover {
          background: var(--color-primary-hover);
          color: white;
        }
        .copy-btn.copied {
          background: #10b981;
          border-color: #059669;
          color: white;
        }

        /* ── Code Viewer ── */
        .code-viewer-container {
          display: flex;
          overflow-x: auto;
          background: #090d16;
          padding: 16px 0;
          font-family: "JetBrains Mono", "Fira Code", Consolas, Menlo, monospace;
          font-size: 13px;
          line-height: 1.65;
        }
        .line-numbers-gutter {
          user-select: none;
          padding: 0 16px 0 18px;
          text-align: right;
          color: rgba(255, 255, 255, 0.25);
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          font-size: 12px;
        }
        .line-num {
          height: 21.45px;
        }
        .code-pre {
          flex: 1;
          margin: 0;
          padding: 0 20px;
          color: #e2e8f0;
          white-space: pre;
          overflow-x: auto;
        }
        .code-pre.wrap-enabled {
          white-space: pre-wrap;
          word-break: break-word;
        }

        /* ── Live HTML Preview ── */
        .html-preview-frame {
          background: #ffffff;
          border-radius: 0 0 var(--radius-xl) var(--radius-xl);
          overflow: hidden;
        }
        .preview-browser-bar {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 10px 16px;
          background: #1e293b;
          border-bottom: 1px solid #334155;
        }
        .window-dots {
          display: flex;
          gap: 6px;
        }
        .dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }
        .dot.red { background: #ef4444; }
        .dot.yellow { background: #f59e0b; }
        .dot.green { background: #10b981; }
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
          padding: 12px 20px;
          background: rgba(14, 17, 26, 0.85);
          border-top: 1px solid var(--border-subtle);
          font-size: 12px;
          color: var(--text-secondary);
        }
        .note-label {
          font-weight: 700;
          color: var(--color-primary-light);
          margin-right: 6px;
        }
        .note-text {
          display: inline;
          margin: 0;
          color: var(--text-muted);
        }

        @media (max-width: 768px) {
          .code-header, .code-toolbar {
            padding: 12px 14px;
          }
          .btn-label {
            display: none;
          }
        }
      `}</style>
    </article>
  );
}

