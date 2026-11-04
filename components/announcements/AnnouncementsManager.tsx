"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Megaphone,
  Plus,
  Search,
  AlertTriangle,
  Flame,
  Info,
  Calendar,
  Filter,
  RefreshCw,
} from "lucide-react";
import gsap from "gsap";
import type { AnnouncementItem } from "@/types/announcement";
import { AnnouncementCard } from "./AnnouncementCard";
import { CreateAnnouncementModal } from "./CreateAnnouncementModal";
import { toast } from "@/components/ui/Toast";

interface AnnouncementsManagerProps {
  initialAnnouncements: AnnouncementItem[];
  isAdmin: boolean;
}

export function AnnouncementsManager({
  initialAnnouncements,
  isAdmin,
}: AnnouncementsManagerProps) {
  const [announcements, setAnnouncements] =
    useState<AnnouncementItem[]>(initialAnnouncements);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AnnouncementItem | null>(null);

  const feedRef = useRef<HTMLDivElement>(null);

  const filteredAnnouncements = useMemo(() => {
    return announcements.filter((item) => {
      if (selectedPriority !== "all" && item.priority !== selectedPriority) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesMsg = item.message.toLowerCase().includes(q);
        if (!matchesTitle && !matchesMsg) return false;
      }
      return true;
    });
  }, [announcements, selectedPriority, searchQuery]);

  // GSAP Stagger Entrance Animation for Announcements
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !feedRef.current) return;

    const cards = feedRef.current.querySelectorAll(".announcement-card");
    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.35, stagger: 0.06, ease: "power2.out" }
      );
    }
  }, [selectedPriority, searchQuery]);

  const handleCreateSuccess = (item: AnnouncementItem) => {
    setAnnouncements((prev) => {
      const exists = prev.some((a) => a.id === item.id);
      if (exists) {
        return prev.map((a) => (a.id === item.id ? item : a));
      }
      return [item, ...prev];
    });
    setEditingItem(null);
  };

  const handleEdit = (item: AnnouncementItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this announcement?")) return;

    try {
      const res = await fetch(`/api/announcements/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete announcement");
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      toast.success("Announcement deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error deleting announcement");
    }
  };

  return (
    <div className="announcements-page-container">
      {/* ── Page Header ── */}
      <div className="page-header">
        <div className="page-header-info">
          <div className="header-badge">
            <Megaphone size={14} />
            <span>Official Communications</span>
          </div>
          <h1 className="page-title">Announcements & Broadcasts</h1>
          <p className="page-subtitle">
            Stay up to date with official departmental notices, lab examination schedules, deadlines, and campus alerts.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="broadcast-btn"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            <span>Broadcast Message</span>
          </button>
        )}
      </div>

      {/* ── Filter & Search Bar ── */}
      <div className="controls-card">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search announcements by title or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="clear-search-btn"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="priority-filters">
          <button
            type="button"
            className={`filter-pill ${selectedPriority === "all" ? "active" : ""}`}
            onClick={() => setSelectedPriority("all")}
          >
            All Notices ({announcements.length})
          </button>
          <button
            type="button"
            className={`filter-pill urgent ${selectedPriority === "urgent" ? "active" : ""}`}
            onClick={() => setSelectedPriority("urgent")}
          >
            <AlertTriangle size={13} />
            Urgent Only
          </button>
          <button
            type="button"
            className={`filter-pill important ${selectedPriority === "important" ? "active" : ""}`}
            onClick={() => setSelectedPriority("important")}
          >
            <Flame size={13} />
            Important
          </button>
          <button
            type="button"
            className={`filter-pill info ${selectedPriority === "info" ? "active" : ""}`}
            onClick={() => setSelectedPriority("info")}
          >
            <Info size={13} />
            Info
          </button>
        </div>
      </div>

      {/* ── Announcements Feed ── */}
      <div ref={feedRef} className="announcements-feed">
        {filteredAnnouncements.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-box">
              <Megaphone size={36} />
            </div>
            <h3>No announcements found</h3>
            <p>
              {searchQuery || selectedPriority !== "all"
                ? "No notices match your current search or priority filter."
                : "No announcements have been broadcasted yet."}
            </p>
            {(searchQuery || selectedPriority !== "all") && (
              <button
                type="button"
                className="reset-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedPriority("all");
                }}
              >
                <RefreshCw size={13} />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        ) : (
          filteredAnnouncements.map((item) => (
            <AnnouncementCard
              key={item.id}
              item={item}
              isAdmin={isAdmin}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* ── Admin Create / Edit Modal ── */}
      {modalOpen && (
        <CreateAnnouncementModal
          initialItem={editingItem}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
          onSuccess={handleCreateSuccess}
        />
      )}

      <style jsx>{`
        .announcements-page-container {
          display: flex;
          flex-direction: column;
          gap: 20px;
          max-width: 1000px;
          margin: 0 auto;
          width: 100%;
        }

        .page-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          padding: 24px 28px;
          background: linear-gradient(135deg, rgba(30, 58, 138, 0.25), rgba(15, 23, 42, 0.65));
          border: 1px solid var(--border-default);
          border-radius: var(--radius-xl);
          box-shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.5);
        }
        .header-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: var(--radius-full, 9999px);
          font-size: 11px;
          font-weight: 700;
          color: #60a5fa;
          background: rgba(59, 130, 246, 0.15);
          border: 1px solid rgba(59, 130, 246, 0.3);
          margin-bottom: 8px;
        }
        .page-title {
          font-size: 1.75rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0 0 6px 0;
          letter-spacing: -0.02em;
        }
        .page-subtitle {
          font-size: 13.5px;
          color: var(--text-secondary);
          margin: 0;
          max-width: 620px;
          line-height: 1.5;
        }
        .broadcast-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 22px;
          font-size: 13px;
          font-weight: 600;
          color: white;
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          border: 1px solid #3b82f6;
          border-radius: var(--radius-lg);
          box-shadow: 0 4px 16px rgba(37, 99, 235, 0.4);
          cursor: pointer;
          transition: all 160ms ease;
        }
        .broadcast-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 22px rgba(37, 99, 235, 0.55);
        }

        .controls-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          padding: 14px 20px;
          background: var(--bg-surface);
          border: 1px solid var(--border-default);
          border-radius: var(--radius-xl);
          box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.3);
        }
        .search-box {
          position: relative;
          flex: 1;
          min-width: 240px;
          display: flex;
          align-items: center;
        }
        .search-icon {
          position: absolute;
          left: 12px;
          color: var(--text-muted);
          pointer-events: none;
        }
        .search-input {
          width: 100%;
          padding: 8px 36px 8px 38px;
          background: var(--bg-input);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          color: var(--text-primary);
          font-size: 13px;
          outline: none;
          transition: border-color 140ms;
        }
        .search-input:focus {
          border-color: var(--color-primary);
        }
        .clear-search-btn {
          position: absolute;
          right: 12px;
          color: var(--text-muted);
          font-size: 11px;
          cursor: pointer;
        }

        .priority-filters {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .filter-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          padding: 6px 12px;
          border-radius: var(--radius-full, 9999px);
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 130ms;
        }
        .filter-pill:hover {
          color: var(--text-primary);
          background: rgba(255, 255, 255, 0.08);
        }
        .filter-pill.active {
          color: white;
          background: var(--color-primary);
          border-color: var(--color-primary-light);
          font-weight: 600;
        }
        .filter-pill.urgent.active {
          background: rgba(239, 68, 68, 0.3);
          border-color: #ef4444;
          color: #f87171;
        }
        .filter-pill.important.active {
          background: rgba(245, 158, 11, 0.3);
          border-color: #f59e0b;
          color: #fbbf24;
        }
        .filter-pill.info.active {
          background: rgba(59, 130, 246, 0.3);
          border-color: #3b82f6;
          color: #60a5fa;
        }

        .announcements-feed {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 60px 24px;
          background: var(--bg-surface);
          border: 1px dashed var(--border-default);
          border-radius: var(--radius-xl);
          text-align: center;
          color: var(--text-muted);
        }
        .empty-icon-box {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid var(--border-subtle);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
          color: var(--text-muted);
        }
        .empty-state h3 {
          font-size: 1.15rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0 0 6px 0;
        }
        .empty-state p {
          font-size: 13px;
          max-width: 360px;
          margin: 0 0 16px 0;
          line-height: 1.5;
        }
        .reset-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          font-size: 12px;
          font-weight: 600;
          color: var(--color-primary-light);
          background: rgba(99, 102, 241, 0.12);
          border: 1px solid rgba(99, 102, 241, 0.3);
          border-radius: var(--radius-md);
          cursor: pointer;
          transition: all 120ms;
        }
        .reset-btn:hover {
          background: rgba(99, 102, 241, 0.22);
        }

        @media (max-width: 768px) {
          .page-header {
            padding: 18px 20px;
          }
          .page-title {
            font-size: 1.4rem;
          }
        }
      `}</style>
    </div>
  );
}
