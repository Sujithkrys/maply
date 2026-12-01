// Generated from the Supabase project schema (public). Do not edit by hand:
// regenerate after every migration in /supabase/migrations.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ai_calls: {
        Row: {
          cost_usd: number
          created_at: string
          error: string | null
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          ok: boolean
          output_tokens: number
          owner: string | null
        }
        Insert: {
          cost_usd?: number
          created_at?: string
          error?: string | null
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          ok: boolean
          output_tokens?: number
          owner?: string | null
        }
        Update: {
          cost_usd?: number
          created_at?: string
          error?: string | null
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          ok?: boolean
          output_tokens?: number
          owner?: string | null
        }
        Relationships: []
      }
      branding: {
        Row: {
          color: string
          logo_path: string | null
          logo_text: string | null
          output_locale: string
          owner: string
          photo: string | null
          rera_expiry: string | null
          show_developer_name: boolean
          tagline: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          color?: string
          logo_path?: string | null
          logo_text?: string | null
          output_locale?: string
          owner?: string
          photo?: string | null
          rera_expiry?: string | null
          show_developer_name?: boolean
          tagline?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          color?: string
          logo_path?: string | null
          logo_text?: string | null
          output_locale?: string
          owner?: string
          photo?: string | null
          rera_expiry?: string | null
          show_developer_name?: boolean
          tagline?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      credit_ledger: {
        Row: {
          delta: number
          id: number
          owner: string
          reason: string
          ref_id: number | null
          ts: string
        }
        Insert: {
          delta: number
          id?: never
          owner: string
          reason: string
          ref_id?: number | null
          ts?: string
        }
        Update: {
          delta?: number
          id?: never
          owner?: string
          reason?: string
          ref_id?: number | null
          ts?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_ref_id_fkey"
            columns: ["ref_id"]
            isOneToOne: false
            referencedRelation: "credit_ledger"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_prices: {
        Row: {
          credits: number
          service: string
        }
        Insert: {
          credits: number
          service: string
        }
        Update: {
          credits?: number
          service?: string
        }
        Relationships: []
      }
      link_views: {
        Row: {
          device: string | null
          duration_ms: number
          id: string
          owner: string
          sections: string[]
          token: string
          ts: string
          updated_at: string
        }
        Insert: {
          device?: string | null
          duration_ms?: number
          id?: string
          owner: string
          sections?: string[]
          token: string
          ts?: string
          updated_at?: string
        }
        Update: {
          device?: string | null
          duration_ms?: number
          id?: string
          owner?: string
          sections?: string[]
          token?: string
          ts?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_views_token_fkey"
            columns: ["token"]
            isOneToOne: false
            referencedRelation: "share_links"
            referencedColumns: ["token"]
          },
        ]
      }
      outputs: {
        Row: {
          created_at: string
          credits: number
          id: string
          kind: string
          meta: Json
          owner: string
          storage_path: string | null
          unit_id: string
        }
        Insert: {
          created_at?: string
          credits?: number
          id?: string
          kind: string
          meta?: Json
          owner?: string
          storage_path?: string | null
          unit_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          id?: string
          kind?: string
          meta?: Json
          owner?: string
          storage_path?: string | null
          unit_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          agency: string
          created_at: string
          id: string
          locale: string
          name: string
          onboarded: boolean
          phone: string | null
          rera_agent_no: string | null
          theme: string
          updated_at: string
        }
        Insert: {
          agency?: string
          created_at?: string
          id: string
          locale?: string
          name?: string
          onboarded?: boolean
          phone?: string | null
          rera_agent_no?: string | null
          theme?: string
          updated_at?: string
        }
        Update: {
          agency?: string
          created_at?: string
          id?: string
          locale?: string
          name?: string
          onboarded?: boolean
          phone?: string | null
          rera_agent_no?: string | null
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      scenes: {
        Row: {
          doc: Json
          owner: string
          unit_id: string
          updated_at: string
        }
        Insert: {
          doc: Json
          owner?: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          doc?: Json
          owner?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      share_links: {
        Row: {
          client_name: string
          client_phone: string | null
          created_at: string
          expires_at: string | null
          locale: string
          note: string | null
          owner: string
          revoked: boolean
          token: string
          unit_ids: string[]
        }
        Insert: {
          client_name: string
          client_phone?: string | null
          created_at?: string
          expires_at?: string | null
          locale?: string
          note?: string | null
          owner?: string
          revoked?: boolean
          token?: string
          unit_ids: string[]
        }
        Update: {
          client_name?: string
          client_phone?: string | null
          created_at?: string
          expires_at?: string | null
          locale?: string
          note?: string | null
          owner?: string
          revoked?: boolean
          token?: string
          unit_ids?: string[]
        }
        Relationships: []
      }
    }
    Views: {
      credit_balances: {
        Row: {
          balance: number | null
          entries: number | null
          last_ts: string | null
          owner: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_test_grant: { Args: never; Returns: boolean }
      get_share: { Args: { p_token: string }; Returns: Json }
      grant_signup_credits: { Args: never; Returns: Json }
      my_credit_balance: { Args: never; Returns: number }
      record_view: {
        Args: { p_payload?: Json; p_token: string }
        Returns: string
      }
      refund_credits: {
        Args: { p_owner: string; p_spend_id: number }
        Returns: Json
      }
      spend_credits: {
        Args: { p_amount: number; p_reason: string }
        Returns: Json
      }
      test_grant_credits: {
        Args: { p_amount: number; p_reason?: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
