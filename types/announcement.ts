/**
 * Domain model and types for the Announcements module.
 */

export type AnnouncementPriority = "info" | "important" | "urgent";

export interface AnnouncementItem {
  id: string;
  author_id: string;
  title: string;
  message: string;
  priority: AnnouncementPriority;
  is_pinned: boolean;
  attached_file_id?: string | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
  attached_file?: {
    id: string;
    name: string;
    display_name?: string | null;
    size_bytes?: number;
    mime_type?: string;
  } | null;
  author?: {
    username: string;
    full_name?: string | null;
  };
}

export interface AnnouncementsListResponse {
  announcements: AnnouncementItem[];
  total: number;
}

