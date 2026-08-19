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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      challenges: {
        Row: {
          category: string
          created_at: string
          date_assigned: string
          description: string
          difficulty: string
          example_input: string | null
          example_output: string | null
          expected_elements: Json | null
          function_signature: string | null
          hints: Json | null
          id: string
          language: string[] | null
          problem_statement: string
          time_estimate: string
          title: string
          xp_reward: number
        }
        Insert: {
          category: string
          created_at?: string
          date_assigned?: string
          description: string
          difficulty: string
          example_input?: string | null
          example_output?: string | null
          expected_elements?: Json | null
          function_signature?: string | null
          hints?: Json | null
          id?: string
          language?: string[] | null
          problem_statement: string
          time_estimate: string
          title: string
          xp_reward?: number
        }
        Update: {
          category?: string
          created_at?: string
          date_assigned?: string
          description?: string
          difficulty?: string
          example_input?: string | null
          example_output?: string | null
          expected_elements?: Json | null
          function_signature?: string | null
          hints?: Json | null
          id?: string
          language?: string[] | null
          problem_statement?: string
          time_estimate?: string
          title?: string
          xp_reward?: number
        }
        Relationships: []
      }
      daily_challenge_assignments: {
        Row: {
          activated_at: string | null
          assigned_date: string
          challenge_id: string
          created_at: string
          cycle_id: number | null
          expires_at: string | null
          id: string
          position: number
        }
        Insert: {
          activated_at?: string | null
          assigned_date?: string
          challenge_id: string
          created_at?: string
          cycle_id?: number | null
          expires_at?: string | null
          id?: string
          position: number
        }
        Update: {
          activated_at?: string | null
          assigned_date?: string
          challenge_id?: string
          created_at?: string
          cycle_id?: number | null
          expires_at?: string | null
          id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_challenge_assignments_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_cycles: {
        Row: {
          activated_at: string
          created_at: string
          cycle_number: number
          expires_at: string
          id: number
          is_active: boolean
        }
        Insert: {
          activated_at: string
          created_at?: string
          cycle_number: number
          expires_at: string
          id?: number
          is_active?: boolean
        }
        Update: {
          activated_at?: string
          created_at?: string
          cycle_number?: number
          expires_at?: string
          id?: number
          is_active?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          best_streak: number
          challenges_completed: number
          created_at: string
          current_streak: number
          display_name: string | null
          id: string
          last_challenge_date: string | null
          level: number
          longest_streak: number
          total_xp: number
          updated_at: string
          user_id: string
        }
        Insert: {
          best_streak?: number
          challenges_completed?: number
          created_at?: string
          current_streak?: number
          display_name?: string | null
          id?: string
          last_challenge_date?: string | null
          level?: number
          longest_streak?: number
          total_xp?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          best_streak?: number
          challenges_completed?: number
          created_at?: string
          current_streak?: number
          display_name?: string | null
          id?: string
          last_challenge_date?: string | null
          level?: number
          longest_streak?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_challenge_attempts: {
        Row: {
          attempts_count: number
          challenge_id: string
          code: Json | null
          completed_at: string | null
          created_at: string
          cycle_id: number | null
          hints_used: number
          id: string
          status: string
          updated_at: string
          user_id: string
          xp_earned: number | null
        }
        Insert: {
          attempts_count?: number
          challenge_id: string
          code?: Json | null
          completed_at?: string | null
          created_at?: string
          cycle_id?: number | null
          hints_used?: number
          id?: string
          status: string
          updated_at?: string
          user_id: string
          xp_earned?: number | null
        }
        Update: {
          attempts_count?: number
          challenge_id?: string
          code?: Json | null
          completed_at?: string | null
          created_at?: string
          cycle_id?: number | null
          hints_used?: number
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_challenge_attempts_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_level: {
        Args: { total_xp: number }
        Returns: number
      }
      consume_hint: {
        Args: { p_user_id: string; p_challenge_id: string; p_cycle_id: number }
        Returns: number
      }
      cycle_activated_at: {
        Args: { cycle_num: number }
        Returns: string
      }
      cycle_duration_seconds: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cycle_epoch: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      cycle_expires_at: {
        Args: { cycle_num: number }
        Returns: string
      }
      cycle_number_for: {
        Args: { ts: string }
        Returns: number
      }
      ensure_daily_cycle: {
        Args: Record<PropertyKey, never>
        Returns: Array<{
          activated_at: string
          created_at: string
          cycle_number: number
          expires_at: string
          id: number
          is_active: boolean
        }>
      }
      increment_profile_xp: {
        Args: { user_profile_id: string; xp_amount: number }
        Returns: undefined
      }
      rotate_daily_challenges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      submit_challenge: {
        Args: {
          p_user_id: string
          p_challenge_id: string
          p_code: Json
          p_passed: boolean
          p_xp_reward: number
          p_cycle_id: number
        }
        Returns: Json
      }
      update_user_progress: {
        Args: { user_profile_id: string; xp_amount: number }
        Returns: undefined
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
