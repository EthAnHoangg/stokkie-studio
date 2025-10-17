import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not found. Collaboration features will be disabled.');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

export type { User, Session } from '@supabase/supabase-js';

// Database types
export interface Database {
  public: {
    Tables: {
      projects: {
        Row: {
          id: string;
          name: string;
          owner_id: string;
          created_at: string;
          updated_at: string;
          thumbnail: string | null;
          is_public: boolean;
        };
        Insert: {
          id?: string;
          name: string;
          owner_id: string;
          created_at?: string;
          updated_at?: string;
          thumbnail?: string | null;
          is_public?: boolean;
        };
        Update: {
          id?: string;
          name?: string;
          owner_id?: string;
          created_at?: string;
          updated_at?: string;
          thumbnail?: string | null;
          is_public?: boolean;
        };
      };
      project_members: {
        Row: {
          id: string;
          project_id: string;
          user_id: string;
          role: 'owner' | 'editor' | 'viewer';
          invited_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          user_id: string;
          role?: 'owner' | 'editor' | 'viewer';
          invited_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          user_id?: string;
          role?: 'owner' | 'editor' | 'viewer';
          invited_at?: string;
        };
      };
      project_versions: {
        Row: {
          id: string;
          project_id: string;
          version_number: number;
          snapshot: any;
          created_by: string | null;
          created_at: string;
          label: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          version_number: number;
          snapshot: any;
          created_by?: string | null;
          created_at?: string;
          label?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          version_number?: number;
          snapshot?: any;
          created_by?: string | null;
          created_at?: string;
          label?: string | null;
        };
      };
      node_comments: {
        Row: {
          id: string;
          project_id: string;
          node_id: string;
          user_id: string;
          content: string;
          resolved: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          node_id: string;
          user_id: string;
          content: string;
          resolved?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          node_id?: string;
          user_id?: string;
          content?: string;
          resolved?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
  };
}

