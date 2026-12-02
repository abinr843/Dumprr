"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Search,
  Plus,
  Filter,
  FileCode,
  Terminal,
  RefreshCw,
  ChevronsUpDown,
  ChevronsDownUp,
} from "lucide-react";
import gsap from "gsap";
import type { CodeItem } from "@/types/code";
import { CodeCard } from "./CodeCard";
import { CreateCodeModal } from "./CreateCodeModal";
import { toast } from "@/components/ui/Toast";

interface CodesManagerProps {
  initialCodes: CodeItem[];
  isAdmin: boolean;
}

const LANGUAGES = [
  { value: "all", label: "All Languages" },
  { value: "c", label: "C (.c)" },
  { value: "cpp", label: "C++ (.cpp)" },
  { value: "python", label: "Python (.py)" },
  { value: "html", label: "HTML (.html)" },
  { value: "javascript", label: "JavaScript (.js)" },
  { value: "typescript", label: "TypeScript (.ts)" },
  { value: "sql", label: "SQL (.sql)" },
  { value: "java", label: "Java (.java)" },
];

export function CodesManager({ initialCodes, isAdmin }: CodesManagerProps) {
  const [codes, setCodes] = useState<CodeItem[]>(initialCodes);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedLang, setSelectedLang] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<CodeItem | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const feedRef = useRef<HTMLElement>(null);

  // Extract unique subjects from codes
  const uniqueSubjects = useMemo(() => {
    const set = new Set<string>();
    codes.forEach((c) => {
      if (c.subject) set.add(c.subject.trim());
    });
    return Array.from(set);
  }, [codes]);

  // Filtered code list
  const filteredCodes = useMemo(() => {
    return codes.filter((item) => {
      // Language filter
      if (selectedLang !== "all" && item.language.toLowerCase() !== selectedLang.toLowerCase()) {
        return false;
      }

      // Subject filter
      if (selectedSubject !== "all" && item.subject.toLowerCase() !== selectedSubject.toLowerCase()) {
        return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesFilename = item.filename.toLowerCase().includes(q);
        const matchesSubject = item.subject.toLowerCase().includes(q);
        const matchesDesc = (item.description || "").toLowerCase().includes(q);
        const matchesCode = item.code.toLowerCase().includes(q);
        if (!matchesTitle && !matchesFilename && !matchesSubject && !matchesDesc && !matchesCode) {
          return false;
        }
      }

      return true;
    });
  }, [codes, selectedLang, selectedSubject, searchQuery]);

  // GSAP Stagger Entrance Animation for Code Cards
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !feedRef.current) return;

    const cards = feedRef.current.querySelectorAll(".code-card");
    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.3,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    }
  }, [selectedLang, selectedSubject, searchQuery]);

  const allExpanded =
    filteredCodes.length > 0 && filteredCodes.every((item) => expandedIds.has(item.id));

  const handleToggleCard = (id: string, nextOpen: boolean) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (nextOpen) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleToggleAll = () => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (allExpanded) {
        filteredCodes.forEach((item) => next.delete(item.id));
      } else {
        filteredCodes.forEach((item) => next.add(item.id));
      }
      return next;
    });
  };

  const handleCreateSuccess = (newCode: CodeItem) => {
    setCodes((prev) => {
      const exists = prev.some((c) => c.id === newCode.id);
      if (exists) {
        return prev.map((c) => (c.id === newCode.id ? newCode : c));
      }
      return [newCode, ...prev];
    });
    setEditingCode(null);
  };

  const handleEdit = (code: CodeItem) => {
    setEditingCode(code);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this code snippet?")) return;

    try {
      const res = await fetch(`/api/codes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete code snippet");
      setCodes((prev) => prev.filter((c) => c.id !== id));
      toast.success("Code snippet deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error deleting code");
    }
  };

  return (
    <div className="codes-page-container">
      {/* ── Page Header ── */}
      <div className="page-header">
        <div className="page-header-info">
          <div className="header-badge">
            <Terminal size={14} />
            <span>Academic Source Archive</span>
          </div>
          <h1 className="page-title">Code Repository</h1>
          <p className="page-subtitle">
            Clean dropdown archive for programming lab codes, scripts, and algorithms — 1-click copy anytime, click any heading to inspect full source.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="create-code-btn"
            onClick={() => {
              setEditingCode(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            <span>Post Code</span>
          </button>
        )}
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="controls-card">
        <div className="controls-top-row">
          {/* Search Box */}
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search programs by title, filename, code, or topic..."
              aria-label="Search programs"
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

          {/* Language Dropdown */}
          <div className="lang-select-wrap">
            <Filter size={14} className="filter-icon" />
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="lang-select"
              aria-label="Filter by programming language"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Subject Pills */}
        <div className="subjects-row">
          <button
            type="button"
            className={`subject-chip ${selectedSubject === "all" ? "active" : ""}`}
            onClick={() => setSelectedSubject("all")}
          >
            All Subjects ({codes.length})
          </button>
          {uniqueSubjects.map((s) => (
            <button
              key={s}
              type="button"
              className={`subject-chip ${selectedSubject === s.toLowerCase() ? "active" : ""}`}
              onClick={() => setSelectedSubject(s.toLowerCase())}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* ── Feed Status & Expand/Collapse All Bar ── */}
      {filteredCodes.length > 0 && (
        <div className="feed-bar">
          <div className="feed-summary">
            <span className="feed-count">
              {filteredCodes.length} {filteredCodes.length === 1 ? "snippet" : "snippets"}
            </span>
            <span className="feed-hint">Click any heading to expand code</span>
          </div>

          <button
            type="button"
            className="toggle-all-btn"
            aria-expanded={allExpanded}
            onClick={handleToggleAll}
          >
            {allExpanded ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
            <span>{allExpanded ? "Collapse All" : "Expand All"}</span>
          </button>
        </div>
      )}

      {/* ── Code Snippets List ── */}
      <section ref={feedRef} className="codes-feed" aria-label="Code snippets">
        {filteredCodes.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-box">
              <FileCode size={36} />
            </div>
            <h3>No codes found</h3>
            <p>
              {searchQuery || selectedSubject !== "all" || selectedLang !== "all"
                ? "No programs match your current search and filter criteria."
                : "No programs have been posted yet."}
            </p>
            {(searchQuery || selectedSubject !== "all" || selectedLang !== "all") && (
              <button
                type="button"
                className="reset-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedSubject("all");
                  setSelectedLang("all");
                }}
              >
                <RefreshCw size={13} />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        ) : (
          filteredCodes.map((item) => (
            <CodeCard
              key={item.id}
              item={item}
              isAdmin={isAdmin}
              isOpen={expandedIds.has(item.id)}
              onToggle={handleToggleCard}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))
        )}
      </section>

      {/* ── Admin Create / Edit Modal ── */}
      {modalOpen && (
        <CreateCodeModal
          initialCode={editingCode}
          onClose={() => {
            setModalOpen(false);
            setEditingCode(null);
          }}
          onSuccess={handleCreateSuccess}
        />
      )}

      <style jsx>{`
        .codes-page-container {
          display: flex;
          flex-direction: column;
          gap: 20px;
          max-width: 1200px;
          margin: 0 auto;
          width: 100%;
        }

        /* ── Header ── */
        .page-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          padding: 24px 28px;
          background: linear-gradient(135deg, rgba(30, 41, 59, 0.4), rgba(15, 23, 42, 0.6));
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
          color: var(--color-primary-light);
          background: rgba(99, 102, 241, 0.12);
          border: 1px solid rgba(99, 102, 241, 0.25);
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
        .create-code-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 22px;
          font-size: 13px;
          font-weight: 600;
          color: white;
          background: linear-gradient(135deg, var(--color-primary), #4f46e5);
          border: 1px solid var(--color-primary-light);
          border-radius: var(--radius-lg);
          box-shadow: 0 4px 16px rgba(99, 102, 241, 0.4);
          cursor: pointer;
          transition: all 160ms ease;
        }
        .create-code-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 22px rgba(99, 102, 241, 0.55);
        }

        /* ── Controls Card ── */
        .controls-card {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 16px 20px;
          background: var(--bg-surface);
          border: 1px solid var(--border-default);
          border-radius: var(--radius-xl);
          box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.3);
        }
        .controls-top-row {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .search-box {
          position: relative;
          flex: 1;
          min-width: 260px;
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
          padding: 9px 36px 9px 38px;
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

        .lang-select-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .filter-icon {
          position: absolute;
          left: 10px;
          color: var(--text-muted);
          pointer-events: none;
        }
        .lang-select {
          padding: 9px 14px 9px 32px;
          background: var(--bg-input);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          color: var(--text-secondary);
          font-size: 13px;
          outline: none;
          cursor: pointer;
        }
        .lang-select:focus {
          border-color: var(--color-primary);
        }

        /* ── Subject Chips ── */
        .subjects-row {
          display: flex;
          align-items: center;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 2px;
        }
        .subject-chip {
          white-space: nowrap;
          font-size: 12px;
          padding: 4px 12px;
          border-radius: var(--radius-full, 9999px);
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid var(--border-subtle);
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 130ms;
        }
        .subject-chip:hover {
          color: var(--text-primary);
          background: rgba(255, 255, 255, 0.08);
          border-color: var(--border-default);
        }
        .subject-chip.active {
          color: var(--color-primary-light);
          background: rgba(99, 102, 241, 0.16);
          border-color: var(--color-primary);
          font-weight: 600;
        }

        /* ── Feed Bar & List ── */
        .feed-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 0 4px;
        }
        .feed-summary {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12.5px;
        }
        .feed-count {
          font-weight: 700;
          color: var(--text-primary);
        }
        .feed-hint {
          color: var(--text-muted);
        }
        .toggle-all-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 32px;
          padding: 0 12px;
          border-radius: var(--radius-md);
          font-size: 12px;
          font-weight: 600;
          color: var(--text-secondary);
          background: var(--bg-surface);
          border: 1px solid var(--border-default);
          cursor: pointer;
          transition: all 140ms ease;
        }
        .toggle-all-btn:hover {
          color: var(--text-primary);
          border-color: var(--color-primary);
          background: rgba(99, 102, 241, 0.1);
        }
        .codes-feed {
          display: flex;
          flex-direction: column;
          gap: 12px;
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
