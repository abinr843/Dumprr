"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Megaphone, AlertTriangle, ArrowRight, X, Sparkles } from "lucide-react";
import type { AnnouncementItem } from "@/types/announcement";

interface AnnouncementBannerProps {
  initialAnnouncements?: AnnouncementItem[];
}

export function AnnouncementBanner({ initialAnnouncements }: AnnouncementBannerProps) {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(
    initialAnnouncements || []
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (initialAnnouncements) return;
    async function fetchAnnouncements() {
      try {
        const res = await fetch("/api/announcements?limit=3");
        if (res.ok) {
          const data = await res.json();
          setAnnouncements(data.announcements || []);
        }
      } catch {
        /* noop */
      }
    }
    fetchAnnouncements();
  }, [initialAnnouncements]);

  // Find the highest priority or pinned announcement
  const topAnnouncement = announcements.find((a) => a.is_pinned || a.priority === "urgent") || announcements[0];

  if (!topAnnouncement || dismissed) return null;

  const isUrgent = topAnnouncement.priority === "urgent";

  return (
    <div className={`announcement-banner ${isUrgent ? "urgent" : "standard"}`}>
      <div className="banner-content">
        <div className="banner-badge">
          <span className="pulse-dot" />
          {isUrgent ? <AlertTriangle size={13} /> : <Megaphone size={13} />}
          <span>{isUrgent ? "URGENT BROADCAST" : topAnnouncement.is_pinned ? "PINNED NOTICE" : "ANNOUNCEMENT"}</span>
        </div>

        <div className="banner-text">
          <strong className="banner-title">{topAnnouncement.title}</strong>
          <span className="banner-sep">—</span>
          <span className="banner-excerpt">
            {topAnnouncement.message.length > 120
              ? `${topAnnouncement.message.slice(0, 120)}...`
              : topAnnouncement.message}
          </span>
        </div>

        <Link
          href={`/announcements#announcement-${topAnnouncement.id}`}
          prefetch={false}
          className="banner-link"
        >
          <span>View Notice</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="dismiss-btn"
        aria-label="Dismiss banner"
      >
        <X size={14} />
      </button>

      <style jsx>{`
        .announcement-banner {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 18px;
          border-radius: var(--radius-lg);
          border: 1px solid;
          margin-bottom: 8px;
          animation: slide-in 160ms ease-out;
        }
        @keyframes slide-in {
          from { opacity: 0; transform: translateY(-6px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .announcement-banner.standard {
          background: linear-gradient(90deg, rgba(30, 58, 138, 0.25), rgba(15, 23, 42, 0.8));
          border-color: rgba(59, 130, 246, 0.35);
          box-shadow: 0 4px 18px rgba(59, 130, 246, 0.12);
        }
        .announcement-banner.urgent {
          background: linear-gradient(90deg, rgba(127, 29, 29, 0.3), rgba(30, 10, 15, 0.85));
          border-color: rgba(239, 68, 68, 0.45);
          box-shadow: 0 4px 22px rgba(239, 68, 68, 0.2);
        }

        .banner-content {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          flex: 1;
        }

        .banner-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 2px 8px;
          border-radius: var(--radius-full, 9999px);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.05em;
        }
        .standard .banner-badge {
          background: rgba(59, 130, 246, 0.2);
          color: #60a5fa;
          border: 1px solid rgba(59, 130, 246, 0.35);
        }
        .urgent .banner-badge {
          background: rgba(239, 68, 68, 0.25);
          color: #f87171;
          border: 1px solid rgba(239, 68, 68, 0.5);
        }

        .pulse-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          animation: pulse 1.4s ease-in-out infinite;
        }
        .standard .pulse-dot { background: #60a5fa; }
        .urgent .pulse-dot { background: #ef4444; }

        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(1.3); }
        }

        .banner-text {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          color: #e2e8f0;
          flex: 1;
          min-width: 200px;
        }
        .banner-title {
          color: var(--text-primary);
          font-weight: 700;
        }
        .banner-sep {
          color: var(--text-muted);
          opacity: 0.5;
        }
        .banner-excerpt {
          color: #cbd5e1;
          font-size: 12.5px;
        }

        .banner-link {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          font-weight: 600;
          color: var(--color-primary-light);
          padding: 3px 10px;
          border-radius: var(--radius-md);
          background: rgba(99, 102, 241, 0.12);
          border: 1px solid rgba(99, 102, 241, 0.25);
          transition: all 120ms;
          white-space: nowrap;
        }
        .banner-link:hover {
          background: rgba(99, 102, 241, 0.22);
          color: white;
        }

        .dismiss-btn {
          color: var(--text-muted);
          padding: 4px;
          border-radius: var(--radius-sm);
          cursor: pointer;
          margin-left: 12px;
          transition: color 120ms;
        }
        .dismiss-btn:hover {
          color: var(--text-primary);
        }

        @media (max-width: 768px) {
          .banner-sep, .banner-excerpt {
            display: none;
          }
        }
      `}</style>
    </div>
  );
}

