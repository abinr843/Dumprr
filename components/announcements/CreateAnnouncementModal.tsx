"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  Megaphone,
  Info,
  Flame,
  AlertTriangle,
  Pin,
  Paperclip,
  Calendar,
  Loader2,
  Check,
  Eye,
  Edit3,
  Sparkles,
  FileText,
  Clock,
  Radio,
} from "lucide-react";
import gsap from "gsap";
import { toast } from "@/components/ui/Toast";
import type { AnnouncementItem, AnnouncementPriority } from "@/types/announcement";

interface CreateAnnouncementModalProps {
  onClose: () => void;
  onSuccess: (item: AnnouncementItem) => void;
  initialItem?: AnnouncementItem | null;
}

interface VaultFileOption {
  id: string;
  name: string;
  display_name?: string | null;
  size_bytes?: number;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

const PRIORITY_THEMES = {
  info: {
    label: "Information",
    icon: Info,
    badgeBg: "rgba(59, 130, 246, 0.16)",
    badgeColor: "#60a5fa",
    border: "rgba(59, 130, 246, 0.35)",
    cardBg: "linear-gradient(135deg, rgba(30, 58, 138, 0.16), rgba(15, 23, 42, 0.85))",
    glow: "0 0 24px -2px rgba(59, 130, 246, 0.22)",
    accent: "#3b82f6",
  },
  important: {
    label: "Important Notice",
    icon: Flame,
    badgeBg: "rgba(245, 158, 11, 0.18)",
    badgeColor: "#fbbf24",
    border: "rgba(245, 158, 11, 0.42)",
    cardBg: "linear-gradient(135deg, rgba(120, 53, 15, 0.18), rgba(15, 23, 42, 0.85))",
    glow: "0 0 26px -2px rgba(245, 158, 11, 0.26)",
    accent: "#f59e0b",
  },
  urgent: {
    label: "Urgent Broadcast",
    icon: AlertTriangle,
    badgeBg: "rgba(239, 68, 68, 0.22)",
    badgeColor: "#f87171",
    border: "rgba(239, 68, 68, 0.55)",
    cardBg: "linear-gradient(135deg, rgba(127, 29, 29, 0.24), rgba(15, 23, 42, 0.9))",
    glow: "0 0 32px -2px rgba(239, 68, 68, 0.35)",
    accent: "#ef4444",
  },
};

export function CreateAnnouncementModal({
  onClose,
  onSuccess,
  initialItem,
}: CreateAnnouncementModalProps) {
  const [activeTab, setActiveTab] = useState<"compose" | "preview">("compose");
  const [title, setTitle] = useState(initialItem?.title || "");
  const [message, setMessage] = useState(initialItem?.message || "");
  const [priority, setPriority] = useState<AnnouncementPriority>(
    initialItem?.priority || "info"
  );
  const [isPinned, setIsPinned] = useState(initialItem?.is_pinned || false);
  const [attachedFileId, setAttachedFileId] = useState<string>(
    initialItem?.attached_file_id || ""
  );
  const [expiresAt, setExpiresAt] = useState(
    initialItem?.expires_at ? initialItem.expires_at.slice(0, 16) : ""
  );
  const [files, setFiles] = useState<VaultFileOption[]>([]);
  const [loading, setLoading] = useState(false);

  const backdropRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // GSAP Smooth Entrance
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

    gsap.to(backdropRef.current, { opacity: 0, duration: 0.16, ease: "power2.in" });
    gsap.to(modalRef.current, {
      scale: 0.95,
      opacity: 0,
      y: 10,
      duration: 0.18,
      ease: "power2.in",
      onComplete: onClose,
    });
  };

  // Fetch active files for attachment dropdown
  useEffect(() => {
    async function loadVaultFiles() {
      try {
        const res = await fetch("/api/files?limit=50");
        if (res.ok) {
          const data = await res.json();
          setFiles(data.files || []);
        }
      } catch {
        /* noop */
      }
    }
    loadVaultFiles();
  }, []);

  // Quick Expiration Presets
  const applyExpiryPreset = (hours: number) => {
    const target = new Date(Date.now() + hours * 3600 * 1000);
    // Format to YYYY-MM-DDTHH:mm for datetime-local
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const formatted = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(
      target.getDate()
    )}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
    setExpiresAt(formatted);
  };

  // Selected file details for live preview
  const selectedFile = useMemo(() => {
    if (!attachedFileId) return null;
    return files.find((f) => f.id === attachedFileId) || null;
  }, [attachedFileId, files]);

  // Real-time character & word counts
  const charCount = message.length;
  const wordCount = message.trim() ? message.trim().split(/\s+/).length : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast.error("Title and message are required.");
      return;
    }

    setLoading(true);
    try {
      const isEditing = Boolean(initialItem);
      const url = isEditing
        ? `/api/announcements/${initialItem!.id}`
        : "/api/announcements";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          priority,
          is_pinned: isPinned,
          attached_file_id: attachedFileId || null,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(
          errorData?.error || errorData?.message || "Failed to broadcast announcement"
        );
      }

      const resData = await res.json();
      toast.success(
        isEditing
          ? "Announcement updated!"
          : "Announcement broadcasted successfully!"
      );
      onSuccess(resData.announcement);
      handleSmoothClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const currentTheme = PRIORITY_THEMES[priority];
  const PriorityIcon = currentTheme.icon;

  return (
    <>
      <div ref={backdropRef} className="modal-backdrop" onClick={handleSmoothClose} />
      <div
        className="modal-wrapper"
        role="dialog"
        aria-modal="true"
        data-lenis-prevent="true"
      >
        <form
          ref={modalRef}
          onSubmit={handleSubmit}
          className="broadcast-studio-form"
          data-lenis-prevent="true"
        >
          {/* ── Studio Header ── */}
          <div className="studio-header">
            <div className="header-identity">
              <div
                className="studio-badge"
                style={{
                  background: currentTheme.badgeBg,
                  color: currentTheme.badgeColor,
                  borderColor: currentTheme.border,
                }}
              >
                <Megaphone size={16} />
              </div>
              <div className="title-stack">
                <div className="title-row">
                  <h2 className="studio-title">
                    {initialItem ? "Edit Announcement" : "Broadcast Studio"}
                  </h2>
                  <span className="live-pill">
                    <span className="pulse-indicator" style={{ background: currentTheme.accent }} />
                    {initialItem ? "Editing" : "Drafting"}
                  </span>
                </div>
                <p className="studio-subtitle">
                  Publish campus alerts, examination notices, and departmental communications.
                </p>
              </div>
            </div>

            <div className="header-actions">
              {/* Dual-Tab Mode Switcher */}
              <div className="tab-switcher">
                <button
                  type="button"
                  className={`tab-btn ${activeTab === "compose" ? "active" : ""}`}
                  onClick={() => setActiveTab("compose")}
                >
                  <Edit3 size={13} />
                  <span>Compose</span>
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === "preview" ? "active" : ""}`}
                  onClick={() => setActiveTab("preview")}
                >
                  <Eye size={13} />
                  <span>Live Preview</span>
                </button>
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
          </div>

          {/* ── Studio Body (Scrollable with Lenis bypass) ── */}
          <div
            ref={bodyRef}
            className="studio-body"
            data-lenis-prevent="true"
          >
            {activeTab === "compose" ? (
              <div className="compose-container">
                {/* 1. Priority Deck */}
                <div className="form-section">
                  <label className="section-label">
                    <Radio size={13} className="label-icon" />
                    <span>Notification Priority Level</span>
                  </label>
                  <div className="priority-deck">
                    {/* Info */}
                    <button
                      type="button"
                      className={`priority-card info ${priority === "info" ? "active" : ""}`}
                      onClick={() => setPriority("info")}
                    >
                      <div className="priority-card-header">
                        <Info size={16} />
                        <span className="priority-name">Information</span>
                      </div>
                      <span className="priority-desc">General notices, schedules & lab updates</span>
                    </button>

                    {/* Important */}
                    <button
                      type="button"
                      className={`priority-card important ${priority === "important" ? "active" : ""}`}
                      onClick={() => setPriority("important")}
                    >
                      <div className="priority-card-header">
                        <Flame size={16} />
                        <span className="priority-name">Important</span>
                      </div>
                      <span className="priority-desc">Exam dates, submissions & deadlines</span>
                    </button>

                    {/* Urgent */}
                    <button
                      type="button"
                      className={`priority-card urgent ${priority === "urgent" ? "active" : ""}`}
                      onClick={() => setPriority("urgent")}
                    >
                      <div className="priority-card-header">
                        <AlertTriangle size={16} />
                        <span className="priority-name">Urgent Broadcast</span>
                      </div>
                      <span className="priority-desc">Emergency cancellations & urgent alerts</span>
                    </button>
                  </div>
                </div>

                {/* 2. Title Input */}
                <div className="form-section">
                  <label className="section-label">
                    <Sparkles size={13} className="label-icon" />
                    <span>Announcement Title *</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Operating Systems Lab Exam Rescheduled"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="studio-input"
                  />
                </div>

                {/* 3. Message Body & Counters */}
                <div className="form-section">
                  <div className="label-counter-row">
                    <label className="section-label">
                      <FileText size={13} className="label-icon" />
                      <span>Broadcast Content *</span>
                    </label>
                    <span className="char-badge">
                      {wordCount} words · {charCount} chars
                    </span>
                  </div>
                  <textarea
                    required
                    rows={8}
                    placeholder="Write the full announcement message here... Markdown formatting and line breaks will be preserved."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="studio-textarea"
                  />
                </div>

                {/* 4. Vault File Attachment & Auto-Expiry */}
                <div className="form-grid-2">
                  {/* Vault File Attachment */}
                  <div className="form-section">
                    <label className="section-label">
                      <Paperclip size={13} className="label-icon" />
                      <span>Attach Vault File (Optional)</span>
                    </label>
                    <select
                      value={attachedFileId}
                      onChange={(e) => setAttachedFileId(e.target.value)}
                      className="studio-select"
                    >
                      <option value="">No document attached</option>
                      {files.map((f) => (
                        <option key={f.id} value={f.id}>
                          📄 {f.display_name || f.name} {f.size_bytes ? `(${formatBytes(f.size_bytes)})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Auto-Expiration */}
                  <div className="form-section">
                    <div className="label-counter-row">
                      <label className="section-label">
                        <Calendar size={13} className="label-icon" />
                        <span>Auto-Expire At (Optional)</span>
                      </label>
                      {expiresAt && (
                        <button
                          type="button"
                          className="clear-text-btn"
                          onClick={() => setExpiresAt("")}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      type="datetime-local"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="studio-input"
                    />

                    {/* Quick Expiry Presets */}
                    <div className="presets-row">
                      <span className="presets-label">Presets:</span>
                      <button
                        type="button"
                        className="preset-pill"
                        onClick={() => applyExpiryPreset(24)}
                      >
                        +24h
                      </button>
                      <button
                        type="button"
                        className="preset-pill"
                        onClick={() => applyExpiryPreset(72)}
                      >
                        +3 Days
                      </button>
                      <button
                        type="button"
                        className="preset-pill"
                        onClick={() => applyExpiryPreset(168)}
                      >
                        +1 Week
                      </button>
                    </div>
                  </div>
                </div>

                {/* 5. Pinned Checkbox */}
                <label className="pinned-toggle-box">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="studio-checkbox"
                  />
                  <div className="pinned-toggle-info">
                    <div className="pinned-title-row">
                      <Pin size={15} className={isPinned ? "text-amber" : "text-muted"} />
                      <span className="pinned-title">Pin to top of Announcements & Dashboard</span>
                    </div>
                    <span className="pinned-desc">
                      Pinned notices appear highlighted in the top broadcast banner across the platform.
                    </span>
                  </div>
                </label>
              </div>
            ) : (
              /* ── Live Feed Preview Tab ── */
              <div className="preview-container">
                <div className="preview-banner-hint">
                  <Sparkles size={14} />
                  <span>Real-time Feed Preview: This is exactly how students and visitors will view this notice.</span>
                </div>

                <div
                  className="preview-card"
                  style={{
                    background: currentTheme.cardBg,
                    borderColor: currentTheme.border,
                    boxShadow: currentTheme.glow,
                  }}
                >
                  <div className="preview-card-header">
                    <div className="preview-badges">
                      <span
                        className="preview-priority-pill"
                        style={{
                          background: currentTheme.badgeBg,
                          color: currentTheme.badgeColor,
                          borderColor: currentTheme.border,
                        }}
                      >
                        <PriorityIcon size={12} />
                        <span>{currentTheme.label}</span>
                      </span>

                      {isPinned && (
                        <span className="preview-pinned-pill">
                          <Pin size={11} />
                          <span>Pinned</span>
                        </span>
                      )}

                      <span className="preview-date">
                        <Clock size={12} />
                        <span>Today</span>
                      </span>
                    </div>
                  </div>

                  <h3 className="preview-title">
                    {title.trim() || "Untitled Announcement"}
                  </h3>

                  <p className="preview-message">
                    {message.trim() || "No announcement content written yet. Switch back to Compose to enter your broadcast message."}
                  </p>

                  {selectedFile && (
                    <div className="preview-attachment-box">
                      <div className="preview-attachment-info">
                        <div className="preview-file-icon">
                          <FileText size={16} />
                        </div>
                        <div>
                          <div className="preview-file-name">
                            {selectedFile.display_name || selectedFile.name}
                          </div>
                          <div className="preview-file-sub">
                            Vault Document · {formatBytes(selectedFile.size_bytes)}
                          </div>
                        </div>
                      </div>
                      <span className="preview-download-badge">Attached</span>
                    </div>
                  )}

                  {expiresAt && (
                    <div className="preview-expiry-footer">
                      <Clock size={12} />
                      <span>Notice expires on {new Date(expiresAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ── Studio Footer ── */}
          <div className="studio-footer">
            <button
              type="button"
              onClick={handleSmoothClose}
              className="studio-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="studio-publish-btn"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <>
                  <Check size={16} />
                  <span>{initialItem ? "Save Changes" : "Broadcast Notice"}</span>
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
          background: rgba(3, 7, 18, 0.84);
          backdrop-filter: blur(12px);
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
          overflow: hidden;
        }

        .broadcast-studio-form {
          width: 100%;
          max-width: 760px;
          max-height: 92vh;
          background: var(--bg-surface, #0d1527);
          border: 1px solid var(--border-default, rgba(255, 255, 255, 0.14));
          border-radius: var(--radius-xl, 18px);
          box-shadow: 0 25px 70px -15px rgba(0, 0, 0, 0.8),
                      0 0 40px rgba(59, 130, 246, 0.12);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          position: relative;
        }

        /* ── Studio Header ── */
        .studio-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          padding: 18px 24px;
          border-bottom: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
          background: var(--bg-card, #080d1a);
        }

        .header-identity {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .studio-badge {
          width: 42px;
          height: 42px;
          border-radius: var(--radius-lg, 12px);
          border: 1px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 200ms ease;
        }

        .title-stack {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .title-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .studio-title {
          font-size: 1.2rem;
          font-weight: 800;
          color: var(--text-primary, #f8fafc);
          margin: 0;
          letter-spacing: -0.01em;
        }

        .live-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 2px 8px;
          border-radius: 9999px;
          font-size: 10.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: var(--text-secondary, #cbd5e1);
        }

        .pulse-indicator {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          animation: pulse 1.8s infinite;
        }

        @keyframes pulse {
          0% { transform: scale(0.95); opacity: 0.8; }
          50% { transform: scale(1.3); opacity: 1; }
          100% { transform: scale(0.95); opacity: 0.8; }
        }

        .studio-subtitle {
          font-size: 12px;
          color: var(--text-muted, #94a3b8);
          margin: 0;
        }

        .header-actions {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .tab-switcher {
          display: flex;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: var(--radius-md, 8px);
          padding: 3px;
          gap: 2px;
        }

        .tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          color: var(--text-muted, #94a3b8);
          background: transparent;
          border: none;
          cursor: pointer;
          transition: all 130ms ease;
        }

        .tab-btn:hover {
          color: var(--text-primary, #f8fafc);
        }

        .tab-btn.active {
          color: white;
          background: var(--color-primary, #6366f1);
          box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
        }

        .close-btn {
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: var(--radius-md, 8px);
          color: var(--text-muted, #94a3b8);
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          cursor: pointer;
          transition: all 120ms;
        }

        .close-btn:hover {
          color: var(--text-primary, #f8fafc);
          background: rgba(239, 68, 68, 0.2);
          border-color: #ef4444;
        }

        /* ── Studio Body (Guaranteed Smooth Scrolling) ── */
        .studio-body {
          flex: 1 1 auto;
          min-height: 0;
          max-height: calc(88vh - 130px);
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: 22px 26px;
          display: flex;
          flex-direction: column;
        }

        .studio-body::-webkit-scrollbar {
          width: 6px;
        }
        .studio-body::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.25);
          border-radius: 9999px;
        }
        .studio-body::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.16);
          border-radius: 9999px;
        }
        .studio-body::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.28);
        }

        .compose-container {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .form-section {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .section-label {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 700;
          color: var(--text-secondary, #cbd5e1);
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .label-icon {
          color: var(--color-primary-light, #818cf8);
        }

        .label-counter-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .char-badge {
          font-size: 11px;
          color: var(--text-muted, #94a3b8);
          font-family: var(--font-mono, monospace);
        }

        .clear-text-btn {
          font-size: 11px;
          color: #f87171;
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 0;
        }
        .clear-text-btn:hover {
          text-decoration: underline;
        }

        /* ── Priority Deck ── */
        .priority-deck {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }

        .priority-card {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 4px;
          padding: 12px 14px;
          border-radius: var(--radius-lg, 12px);
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          cursor: pointer;
          transition: all 140ms ease;
          text-align: left;
        }

        .priority-card-header {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 700;
          color: var(--text-secondary, #cbd5e1);
        }

        .priority-desc {
          font-size: 11px;
          color: var(--text-muted, #94a3b8);
          line-height: 1.4;
        }

        .priority-card.info.active {
          background: rgba(59, 130, 246, 0.16);
          border-color: #3b82f6;
          box-shadow: 0 0 16px rgba(59, 130, 246, 0.25);
        }
        .priority-card.info.active .priority-card-header {
          color: #60a5fa;
        }

        .priority-card.important.active {
          background: rgba(245, 158, 11, 0.16);
          border-color: #f59e0b;
          box-shadow: 0 0 16px rgba(245, 158, 11, 0.25);
        }
        .priority-card.important.active .priority-card-header {
          color: #fbbf24;
        }

        .priority-card.urgent.active {
          background: rgba(239, 68, 68, 0.18);
          border-color: #ef4444;
          box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
        }
        .priority-card.urgent.active .priority-card-header {
          color: #f87171;
        }

        /* ── Inputs ── */
        .studio-input, .studio-select {
          width: 100%;
          padding: 10px 14px;
          border-radius: var(--radius-md, 8px);
          background: var(--bg-input, #090e1a);
          border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.1));
          color: var(--text-primary, #f8fafc);
          font-size: 13.5px;
          outline: none;
          transition: border-color 140ms ease, box-shadow 140ms ease;
        }

        .studio-input:focus, .studio-select:focus {
          border-color: var(--color-primary, #6366f1);
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
        }

        .studio-textarea {
          width: 100%;
          padding: 12px 14px;
          border-radius: var(--radius-md, 8px);
          background: var(--bg-input, #090e1a);
          border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.1));
          color: var(--text-primary, #f8fafc);
          font-size: 13.5px;
          line-height: 1.6;
          outline: none;
          resize: vertical;
          transition: border-color 140ms ease, box-shadow 140ms ease;
          min-height: 140px;
        }

        .studio-textarea:focus {
          border-color: var(--color-primary, #6366f1);
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
        }

        .form-grid-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .presets-row {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 4px;
        }
        .presets-label {
          font-size: 11px;
          color: var(--text-muted, #94a3b8);
        }
        .preset-pill {
          padding: 2px 8px;
          font-size: 11px;
          font-weight: 600;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: var(--text-secondary, #cbd5e1);
          cursor: pointer;
          transition: all 120ms;
        }
        .preset-pill:hover {
          background: rgba(99, 102, 241, 0.2);
          border-color: var(--color-primary, #6366f1);
          color: white;
        }

        /* ── Pinned Box ── */
        .pinned-toggle-box {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 14px 16px;
          border-radius: var(--radius-lg, 12px);
          background: rgba(245, 158, 11, 0.06);
          border: 1px solid rgba(245, 158, 11, 0.2);
          cursor: pointer;
          user-select: none;
          transition: background 140ms;
        }
        .pinned-toggle-box:hover {
          background: rgba(245, 158, 11, 0.1);
        }
        .studio-checkbox {
          cursor: pointer;
          accent-color: #f59e0b;
          width: 17px;
          height: 17px;
          margin-top: 2px;
        }
        .pinned-toggle-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .pinned-title-row {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .pinned-title {
          font-size: 13px;
          font-weight: 700;
          color: var(--text-primary, #f8fafc);
        }
        .pinned-desc {
          font-size: 11.5px;
          color: var(--text-muted, #94a3b8);
        }
        .text-amber { color: #f59e0b; }
        .text-muted { color: var(--text-muted, #94a3b8); }

        /* ── Live Preview Container ── */
        .preview-container {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .preview-banner-hint {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: var(--radius-md, 8px);
          background: rgba(59, 130, 246, 0.1);
          border: 1px solid rgba(59, 130, 246, 0.25);
          font-size: 12px;
          color: #93c5fd;
        }

        .preview-card {
          border: 1px solid;
          border-radius: var(--radius-xl, 16px);
          padding: 24px 28px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          transition: all 160ms ease;
        }

        .preview-card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .preview-badges {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .preview-priority-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 10px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          border: 1px solid;
        }

        .preview-pinned-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 9px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 600;
          color: #fbbf24;
          background: rgba(245, 158, 11, 0.15);
          border: 1px solid rgba(245, 158, 11, 0.35);
        }

        .preview-date {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          color: var(--text-muted, #94a3b8);
        }

        .preview-title {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary, #f8fafc);
          margin: 0;
          letter-spacing: -0.01em;
          line-height: 1.3;
        }

        .preview-message {
          font-size: 14px;
          color: #cbd5e1;
          line-height: 1.7;
          margin: 0;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .preview-attachment-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          background: rgba(10, 15, 28, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: var(--radius-lg, 12px);
        }
        .preview-attachment-info {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .preview-file-icon {
          width: 32px;
          height: 32px;
          border-radius: 6px;
          background: rgba(99, 102, 241, 0.18);
          color: #818cf8;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .preview-file-name {
          font-size: 13px;
          font-weight: 600;
          color: var(--text-primary, #f8fafc);
        }
        .preview-file-sub {
          font-size: 11px;
          color: var(--text-muted, #94a3b8);
        }
        .preview-download-badge {
          font-size: 11px;
          font-weight: 600;
          color: var(--color-primary-light, #818cf8);
          background: rgba(99, 102, 241, 0.12);
          padding: 4px 10px;
          border-radius: 6px;
        }

        .preview-expiry-footer {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          color: var(--text-muted, #94a3b8);
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          padding-top: 10px;
        }

        /* ── Studio Footer ── */
        .studio-footer {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 12px;
          padding: 16px 24px;
          border-top: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
          background: var(--bg-card, #080d1a);
        }

        .studio-cancel-btn {
          padding: 9px 18px;
          font-size: 13px;
          font-weight: 600;
          color: var(--text-secondary, #cbd5e1);
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--radius-md, 8px);
          cursor: pointer;
          transition: all 120ms;
        }
        .studio-cancel-btn:hover {
          color: var(--text-primary, #f8fafc);
          background: rgba(255, 255, 255, 0.05);
        }

        .studio-publish-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 24px;
          font-size: 13px;
          font-weight: 700;
          color: white;
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          border: 1px solid #3b82f6;
          border-radius: var(--radius-md, 8px);
          box-shadow: 0 4px 18px rgba(37, 99, 235, 0.4);
          cursor: pointer;
          transition: all 150ms ease;
        }
        .studio-publish-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 24px rgba(37, 99, 235, 0.55);
        }
        .studio-publish-btn:disabled {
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
          .priority-deck {
            grid-template-columns: 1fr;
          }
          .form-grid-2 {
            grid-template-columns: 1fr;
          }
          .studio-header {
            padding: 14px 18px;
          }
          .studio-body {
            padding: 16px 18px;
          }
        }
      `}</style>
    </>
  );
}
