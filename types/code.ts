/**
 * Domain model and types for the Codes repository module.
 */

export interface CodeItem {
  id: string;
  author_id: string;
  title: string;
  filename: string;
  language: string;
  code: string;
  description?: string | null;
  subject: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  author?: {
    username: string;
    full_name?: string | null;
  };
}

export interface CodesListResponse {
  codes: CodeItem[];
  total: number;
}

