// TypeScript types generated from Supabase schema
// Run: npx supabase gen types typescript --project-id your-project-id > src/lib/supabase/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

/** Postgres `user_role` enum may still include legacy labels; the app treats only `admin` as staff. */
export type UserRole = 'admin' | 'counselor' | 'counselee'

export interface Database {
  public: {
    Tables: {
      admin_settings: {
        Row: {
          id: number
          created_at: string
          updated_at: string
          verification_code_length: number | null
          verification_code_expiry_minutes: number | null
          enable_verification_code_login: boolean | null
          public_template_order: Json | null
          notion_feedback_enabled: boolean
          notion_token: string | null
          notion_database_id: string | null
          secular_term_map: Json | null
        }
        Insert: {
          id?: number
          created_at?: string
          updated_at?: string
          verification_code_length?: number | null
          verification_code_expiry_minutes?: number | null
          enable_verification_code_login?: boolean | null
          public_template_order?: Json | null
          notion_feedback_enabled?: boolean
          notion_token?: string | null
          notion_database_id?: string | null
          secular_term_map?: Json | null
        }
        Update: {
          id?: number
          created_at?: string
          updated_at?: string
          verification_code_length?: number | null
          verification_code_expiry_minutes?: number | null
          enable_verification_code_login?: boolean | null
          public_template_order?: Json | null
          notion_feedback_enabled?: boolean
          notion_token?: string | null
          notion_database_id?: string | null
          secular_term_map?: Json | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          slug: string
          title: string
          description: string | null
          is_default: boolean
          is_template: boolean
          is_public: boolean
          include_in_resources_menu: boolean
          visit_count: number
          gospel_data: Json
          last_viewed_scripture: Json | null
          created_at: string
          updated_at: string
          last_visited: string | null
          created_by: string | null
        }
        Insert: {
          id?: string
          slug: string
          title: string
          description?: string | null
          is_default?: boolean
          is_template?: boolean
          is_public?: boolean
          include_in_resources_menu?: boolean
          visit_count?: number
          gospel_data: Json
          last_viewed_scripture?: Json | null
          created_at?: string
          updated_at?: string
          last_visited?: string | null
          created_by?: string | null
        }
        Update: {
          id?: string
          slug?: string
          title?: string
          description?: string | null
          is_default?: boolean
          is_template?: boolean
          is_public?: boolean
          include_in_resources_menu?: boolean
          visit_count?: number
          gospel_data?: Json
          last_viewed_scripture?: Json | null
          created_at?: string
          updated_at?: string
          last_visited?: string | null
          created_by?: string | null
        }
        Relationships: []
      }
      spurgeon_passage_index: {
        Row: {
          id: string
          passage_key: string
          profile_id: string
          sermon_no: number | null
          is_primary: boolean
          created_at: string
        }
        Insert: {
          id?: string
          passage_key: string
          profile_id: string
          sermon_no?: number | null
          is_primary?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          passage_key?: string
          profile_id?: string
          sermon_no?: number | null
          is_primary?: boolean
          created_at?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          id: string
          role: UserRole
          display_name: string | null
          preferred_translation: string | null
          username: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          role?: UserRole
          display_name?: string | null
          preferred_translation?: string | null
          username?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          role?: UserRole
          display_name?: string | null
          preferred_translation?: string | null
          username?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      coma_templates: {
        Row: {
          id: string
          name: string
          questions: Json
          is_default: boolean | null
          instructions: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name?: string
          questions: Json
          is_default?: boolean | null
          instructions?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          questions?: Json
          is_default?: boolean | null
          instructions?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      translation_settings: {
        Row: {
          translation_code: string
          translation_name: string
          is_enabled: boolean
          display_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          translation_code: string
          translation_name: string
          is_enabled?: boolean
          display_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          translation_code?: string
          translation_name?: string
          is_enabled?: boolean
          display_order?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      scripture_access_logs: {
        Row: {
          id: number
          scripture_reference: string
          translation: string
          session_id: string
          timestamp: string
          year_accessed: number
        }
        Insert: {
          id?: number
          scripture_reference: string
          translation: string
          session_id: string
          timestamp?: string
        }
        Update: {
          id?: number
          scripture_reference?: string
          translation?: string
          session_id?: string
          timestamp?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_role: {
        Args: { user_id: string }
        Returns: UserRole
      }
      spurgeon_public_sermons_page: {
        Args: { p_q: string | null; p_offset: number; p_limit: number }
        Returns: Json
      }
      increment_visit_count: {
        Args: { profile_slug: string }
        Returns: undefined
      }
    }
    Enums: {
      user_role: UserRole
    }
  }
}
