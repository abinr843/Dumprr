"use client";

import React from "react";
import {
  Bell,
  AlertTriangle,
  Info,
  Flame,
  Pin,
  Calendar,
  Download,
  Eye,
  FileText,
  Trash2,
  Edit2,
} from "lucide-react";
import type { AnnouncementItem } from "@/types/announcement";

interface AnnouncementCardProps {
  item: AnnouncementItem;
  isAdmin?: boolean;
  onEdit?: (item: AnnouncementItem) => void;
  onDelete?: (id: string) => void;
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
    badgeBg: "rgba(59, 130, 246, 0.15)",
    badgeColor: "#60a5fa",
    border: "rgba(59, 130, 246, 0.3)",
    cardBg: "linear-gradient(135deg, rgba(30, 58, 138, 0.12), rgba(15, 23, 42, 0.75))",
    glow: "0 4px 24px -2px rgba(59, 130, 246, 0.15)",
    accent: "#3b82f6",
  },
  important: {
    label: "Important Notice",
    icon: Flame,
    badgeBg: "rgba(245, 158, 11, 0.18)",
    badgeColor: "#fbbf24",
    border: "rgba(245, 158, 11, 0.38)",
    cardBg: "linear-gradient(135deg, rgba(120, 53, 15, 0.14), rgba(15, 23, 42, 0.75))",
    glow: "0 4px 26px -2px rgba(245, 158, 11, 0.2)",
    accent: "#f59e0b",
  },
  urgent: {
    label: "Urgent Broadcast",
    icon: AlertTriangle,
    badgeBg: "rgba(239, 68, 68, 0.22)",
    badgeColor: "#f87171",
    border: "rgba(239, 68, 68, 0.5)",
    cardBg: "linear-gradient(135deg, rgba(127, 29, 29, 0.2), rgba(15, 23, 42, 0.8))",
    glow: "0 4px 30px -2px rgba(239, 68, 68, 0.3)",
    accent: "#ef4444",
  },
};

export function AnnouncementCard({
  item,
  isAdmin = false,
  onEdit,
  onDelete,
}: AnnouncementCardProps) {
  const theme = PRIORITY_THEMES[item.priority] || PRIORITY_THEMES.info;
  const PriorityIcon = theme.icon;

  return (
    <article
      className={`announcement-card ${item.priority} ${item.is_pinned ? "pinned" : ""}`}
      id={`announcement-${item.id}`}
      style={{
        background: theme.cardBg,
        borderColor: theme.border,
        boxShadow: theme.glow,
      }}
    >
      {/* ── Top Header Bar ── */}
      <div className="card-header">
        <div className="header-meta">
          {/* Priority Pill */}
          <span
            className="priority-pill"
            style={{
              background: theme.badgeBg,
              color: theme.badgeColor,
              borderColor: theme.border,
            }}
          >
            <PriorityIcon size={13} />
            <span>{theme.label}</span>
          </span>

          {/* Pinned Ribbon */}
          {item.is_pinned && (
            <span className="pinned-pill">
              <Pin size={11} />
              Pinned
            </span>
          )}

          {/* Timestamp */}
          <span className="announcement-date">
            <Calendar size={13} />
            {new Date(item.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
        </div>

        {/* Admin Controls */}
        {isAdmin && (
          <div className="admin-actions">
            {onEdit && (
              <button
                type="button"
                className="action-btn edit"
                onClick={() => onEdit(item)}
                title="Edit announcement"
                aria-label="Edit announcement"
              >
                <Edit2 size={13} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="action-btn delete"
                onClick={() => onDelete(item.id)}
                title="Delete announcement"
                aria-label="Delete announcement"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Title & Message Body ── */}
      <div className="card-body">
        <h3 className="announcement-title">{item.title}</h3>
        <p className="announcement-message">{item.message}</p>
      </div>

      {/* ── Attached Vault File Link ── */}
      {item.attached_file && (
        <div className="attached-file-box">
          <div className="file-info-group">
            <div className="file-icon-wrap">
              <FileText size={18} />
            </div>
            <div className="file-details">
              <div className="file-name">
                {item.attached_file.display_name || item.attached_file.name}
              </div>
              <div className="file-size">
                Vault Attachment · {formatBytes(item.attached_file.size_bytes)}
              </div>
            </div>
          </div>

          <div className="file-actions">
            <a
              href={`/api/files/${item.attached_file.id}/preview`}
              target="_blank"
              rel="noopener noreferrer"
              className="file-btn preview"
              title="Preview document in new tab"
            >
              <Eye size={13} />
              <span>Preview</span>
            </a>
            <a
              href={`/api/files/${item.attached_file.id}/download`}
              download={item.attached_file.name}
              className="file-btn download"
              title="Download file"
            >
              <Download size={13} />
              <span>Download</span>
            </a>
          </div>
        </div>
      )}

      <style jsx>{`
        .announcement-card {
          border: 1px solid var(--border-default);
          border-radius: var(--radius-xl, 16px);
          padding: 22px 26px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          transition: transform 160ms ease, box-shadow 160ms ease;
          position: relative;
        }
        .announcement-card:hover {
          transform: translateY(-1px);
        }
        .announcement-card.pinned {
          border-left: 4px solid #f59e0b;
        }
        .announcement-card.urgent {
          border-left: 4px solid #ef4444;
        }

        .card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
        }
        .header-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
        }

        .priority-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 11px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          border: 1px solid;
        }
        .pinned-pill {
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
        .announcement-date {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          color: var(--text-muted, #94a3b8);
        }

        .admin-actions {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .action-btn {
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: var(--radius-md, 8px);
          color: var(--text-muted, #94a3b8);
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.1));
          cursor: pointer;
          transition: all 120ms;
        }
        .action-btn:hover.edit {
          color: var(--color-primary-light, #818cf8);
          border-color: var(--color-primary, #6366f1);
          background: rgba(99, 102, 241, 0.18);
        }
        .action-btn:hover.delete {
          color: #f87171;
          border-color: #ef4444;
          background: rgba(239, 68, 68, 0.18);
        }

        .card-body {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .announcement-title {
          font-size: 1.3rem;
          font-weight: 700;
          color: var(--text-primary, #f8fafc);
          margin: 0;
          letter-spacing: -0.01em;
          line-height: 1.35;
        }
        .announcement-message {
          font-size: 14px;
          color: #cbd5e1;
          line-height: 1.7;
          margin: 0;
          white-space: pre-wrap;
          word-break: break-word;
        }

        /* ── Attached File Box ── */
        .attached-file-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 12px 16px;
          background: rgba(10, 15, 28, 0.75);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: var(--radius-lg, 12px);
        }
        .file-info-group {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .file-icon-wrap {
          width: 36px;
          height: 36px;
          border-radius: var(--radius-md, 8px);
          background: rgba(99, 102, 241, 0.16);
          color: var(--color-primary-light, #818cf8);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .file-details {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .file-name {
          font-size: 13px;
          font-weight: 600;
          color: var(--text-primary, #f8fafc);
        }
        .file-size {
          font-size: 11px;
          color: var(--text-muted, #94a3b8);
        }
        .file-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .file-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: var(--radius-md, 8px);
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: all 130ms;
          text-decoration: none;
        }
        .file-btn.preview {
          background: rgba(255, 255, 255, 0.06);
          color: var(--text-secondary, #cbd5e1);
          border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.1));
        }
        .file-btn.preview:hover {
          color: var(--text-primary, #f8fafc);
          background: rgba(255, 255, 255, 0.12);
        }
        .file-btn.download {
          background: var(--color-primary, #6366f1);
          color: white;
          border: 1px solid var(--color-primary-light, #818cf8);
        }
        .file-btn.download:hover {
          background: #4f46e5;
        }

        @media (max-width: 640px) {
          .announcement-card {
            padding: 18px 20px;
          }
          .announcement-title {
            font-size: 1.15rem;
          }
        }
      `}</style>
    </article>
  );
}
