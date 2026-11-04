"use client";

import React, { useEffect, useState } from "react";
import { Bookmark, Eye, Download, Loader2, Trash2 } from "lucide-react";
import { RecentTray } from "@/components/recent/RecentTray";

interface EnrichedBookmark {
  id: string;
  item_type: "file";
  item_id: string;
  created_at: string;
  file?: {
    id: string;
    display_name: string | null;
    original_name: string;
    name: string;
    extension: string | null;
    size_bytes: number;
  } | null;
}

/** Bookmarks tab panel: saved files + recent tray. */
export function BookmarksPanel({ onPreview }: { onPreview: (fileId: string) => void }) {
  const [items, setItems] = useState<EnrichedBookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);

  const load = () => {
    setLoading(true);
    setNeedsAuth(false);
    fetch("/api/bookmarks")
      .then((r) => {
        if (r.status === 401) {
          setNeedsAuth(true);
          return { bookmarks: [] };
        }
        return r.ok ? r.json() : { bookmarks: [] };
      })
      .then((d) => {
        setItems(d.bookmarks || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (b: EnrichedBookmark) => {
    setItems((prev) => prev.filter((x) => x.id !== b.id));
    await fetch(`/api/bookmarks?item_type=${b.item_type}&item_id=${b.item_id}`, {
      method: "DELETE",
    });
  };

  const btnStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 28,
    height: 28,
    borderRadius: "var(--radius-md)",
    background: "var(--bg-card)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-secondary)",
    cursor: "pointer",
    textDecoration: "none",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Recent Tray */}
      <RecentTray onSelectFile={(id) => onPreview(id)} />

      {/* Bookmarks Section Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Bookmark size={18} style={{ color: "var(--color-primary)" }} />
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
            Saved Bookmarks
          </h2>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 999,
              background: "rgba(99,102,241,0.12)",
              color: "var(--color-primary)",
            }}
          >
            {items.length}
          </span>
        </div>
      </div>

      {loading ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: 24, color: "var(--text-muted)" }}>
          <Loader2 size={16} className="spin" /> Loading bookmarks…
        </div>
      ) : needsAuth ? (
        <div
          style={{
            padding: 32,
            textAlign: "center",
            background: "rgba(255,255,255,0.02)",
            border: "1px dashed var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            color: "var(--text-muted)",
            fontSize: 13,
          }}
        >
          <Bookmark size={32} strokeWidth={1.3} />
          <p>Sign in to view and save bookmarks.</p>
        </div>
      ) : items.length === 0 ? (
        <div
          style={{
            padding: 32,
            textAlign: "center",
            background: "rgba(255,255,255,0.02)",
            border: "1px dashed var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            color: "var(--text-muted)",
            fontSize: 13,
          }}
        >
          <Bookmark size={32} strokeWidth={1.3} />
          <p>No bookmarks yet. Tap the bookmark icon on any file to pin it here.</p>
        </div>
      ) : (
        items.map((b) => (
          <div
            key={b.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 16px",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-lg)",
              background: "var(--bg-card)",
            }}
          >
            <span style={{ color: "#f59e0b" }}>
              <Bookmark size={17} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {b.file?.display_name || b.file?.original_name || b.item_id}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                saved {new Date(b.created_at).toLocaleDateString()}
                {b.file?.extension ? ` · ${b.file.extension.toUpperCase()}` : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onPreview(b.item_id)}
              title="Preview"
              style={btnStyle}
            >
              <Eye size={14} />
            </button>
            <a href={`/api/files/${b.item_id}/download`} style={btnStyle} title="Download">
              <Download size={14} />
            </a>
            <button type="button" onClick={() => remove(b)} title="Remove bookmark" style={btnStyle}>
              <Trash2 size={14} />
            </button>
          </div>
        ))
      )}
    </div>
  );
}
