/**
 * Types for search across files, codes, announcements, and folders.
 */

/** Search result categories */
export type SearchCategory = "all" | "files" | "codes" | "announcements" | "folders";

/** Search filter parameters */
export interface SearchQueryFilter {
  query: string;
  category: SearchCategory;
  limit?: number;
}

/** A single search result item */
export interface SearchResultItem {
  id: string;
  type: "file" | "folder" | "code" | "announcement";
  title: string;
  description?: string;
  /** File or Code specific */
  extension?: string | null;
  sizeBytes?: number;
  mimeType?: string;
  snippet?: string;
  /** Code-specific */
  language?: string;
  filename?: string;
  subject?: string;
  code?: string;
  /** Announcement-specific */
  priority?: "info" | "important" | "urgent";
  message?: string;
  attachedFileId?: string | null;
  /** Folder-specific */
  color?: string;
  parentId?: string | null;
  /** Common */
  createdAt: string;
  updatedAt?: string;
}

/** Categorised search results */
export interface SearchResults {
  files: SearchResultItem[];
  codes: SearchResultItem[];
  announcements: SearchResultItem[];
  folders: SearchResultItem[];
}

/** API response from the /api/search endpoint */
export interface SearchApiResponse {
  query: string;
  category: SearchCategory;
  results: SearchResults;
  totalCount: number;
}
