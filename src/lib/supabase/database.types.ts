// GENERATED FILE — do not edit. Regenerate with `npm run types:gen`.
//
// Import it through @/lib/supabase, which corrects RPC argument nullability.
// The trailing stamp fingerprints supabase/migrations/ at generation time.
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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      bids: {
        Row: {
          amount: number
          film_id: string
          id: string
          placed_at: string
          player_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          film_id: string
          id?: string
          placed_at?: string
          player_id: string
          week_id: string
        }
        Update: {
          amount?: number
          film_id?: string
          id?: string
          placed_at?: string
          player_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_week_id_film_id_fkey"
            columns: ["week_id", "film_id"]
            isOneToOne: false
            referencedRelation: "films"
            referencedColumns: ["week_id", "id"]
          },
        ]
      }
      email_log: {
        Row: {
          kind: string
          player_id: string
          sent_at: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          player_id: string
          sent_at?: string
          week_id: string
        }
        Update: {
          kind?: string
          player_id?: string
          sent_at?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_log_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      films: {
        Row: {
          gross_m: number | null
          id: string
          poster_path: string | null
          release_date: string | null
          removed_at: string | null
          scored_at: string | null
          season_id: string
          title: string
          tmdb_id: number
          tomatometer: number | null
          week_id: string
        }
        ComputedFields: never
        Insert: {
          gross_m?: number | null
          id?: string
          poster_path?: string | null
          release_date?: string | null
          removed_at?: string | null
          scored_at?: string | null
          season_id: string
          title: string
          tmdb_id: number
          tomatometer?: number | null
          week_id: string
        }
        Update: {
          gross_m?: number | null
          id?: string
          poster_path?: string | null
          release_date?: string | null
          removed_at?: string | null
          scored_at?: string | null
          season_id?: string
          title?: string
          tmdb_id?: number
          tomatometer?: number | null
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "films_season_id_week_id_fkey"
            columns: ["season_id", "week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["season_id", "id"]
          },
        ]
      }
      players: {
        Row: {
          added_at: string
          display_name: string
          email: string
          id: string
          is_commissioner: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          display_name: string
          email: string
          id?: string
          is_commissioner?: boolean
          user_id?: string | null
        }
        Update: {
          added_at?: string
          display_name?: string
          email?: string
          id?: string
          is_commissioner?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      season_dues: {
        Row: {
          paid: boolean
          player_id: string
          season_id: string
        }
        ComputedFields: never
        Insert: {
          paid?: boolean
          player_id: string
          season_id: string
        }
        Update: {
          paid?: boolean
          player_id?: string
          season_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_dues_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_dues_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      season_payouts: {
        Row: {
          amount: number
          place: number
          season_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          place: number
          season_id: string
        }
        Update: {
          amount?: number
          place?: number
          season_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_payouts_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          bankroll: number
          best_prize: number
          buy_in: number
          close_dow: number
          close_time: string
          dessert_penalty: number
          ended_at: string | null
          id: string
          min_bid: number
          name: string
          open_dow: number
          open_time: string
          previews_counted: boolean
          reminder_hours: number
          starts_on: string
          tiers: number
          week_count: number
        }
        ComputedFields: never
        Insert: {
          bankroll?: number
          best_prize: number
          buy_in: number
          close_dow?: number
          close_time?: string
          dessert_penalty: number
          ended_at?: string | null
          id?: string
          min_bid?: number
          name: string
          open_dow?: number
          open_time?: string
          previews_counted: boolean
          reminder_hours?: number
          starts_on: string
          tiers?: number
          week_count: number
        }
        Update: {
          bankroll?: number
          best_prize?: number
          buy_in?: number
          close_dow?: number
          close_time?: string
          dessert_penalty?: number
          ended_at?: string | null
          id?: string
          min_bid?: number
          name?: string
          open_dow?: number
          open_time?: string
          previews_counted?: boolean
          reminder_hours?: number
          starts_on?: string
          tiers?: number
          week_count?: number
        }
        Relationships: []
      }
      weeks: {
        Row: {
          closes_at: string
          id: string
          number: number
          opens_at: string
          season_id: string
          weekend_of: string
        }
        ComputedFields: never
        Insert: {
          closes_at: string
          id?: string
          number: number
          opens_at: string
          season_id: string
          weekend_of: string
        }
        Update: {
          closes_at?: string
          id?: string
          number?: number
          opens_at?: string
          season_id?: string
          weekend_of?: string
        }
        Relationships: [
          {
            foreignKeyName: "weeks_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      film_winners: {
        Row: {
          amount: number | null
          film_id: string | null
          player_id: string | null
          season_id: string | null
          week_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "bids_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "films_season_id_week_id_fkey"
            columns: ["season_id", "week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["season_id", "id"]
          },
        ]
      }
    }
    Functions: {
      add_film: {
        Args: {
          poster_path: string
          release_date: string
          title: string
          tmdb_id: number
          week_id: string
        }
        Returns: string
      }
      available_budget: { Args: { week_id: string }; Returns: number }
      create_season: { Args: { p: Json }; Returns: string }
      current_player_id: { Args: Record<PropertyKey, never>; Returns: string }
      end_season: { Args: { season_id: string }; Returns: undefined }
      is_commissioner: { Args: Record<PropertyKey, never>; Returns: boolean }
      place_bids: { Args: { bids: Json; week_id: string }; Returns: undefined }
      record_score: {
        Args: { film_id: string; gross_m: number; tomatometer: number }
        Returns: undefined
      }
      remaining_budget: {
        Args: { player_id: string; season_id: string }
        Returns: number
      }
      remove_film: { Args: { film_id: string }; Returns: undefined }
      season_bids: {
        Args: { p_season_id: string }
        Returns: {
          amount: number
          film_id: string
          player_id: string
          week_id: string
          won: boolean
        }[]
      }
      set_week_times: {
        Args: { closes_at: string; opens_at: string; week_id: string }
        Returns: undefined
      }
      transfer_commissioner: { Args: { player_id: string }; Returns: undefined }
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

// @migrations-sha256 6d6ed3155d14d1e28d919dfbb7703abaf3429154f35105db972005d73f2178d3
