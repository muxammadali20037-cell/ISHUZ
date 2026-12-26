export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string;
          created_by: string | null;
          is_active: boolean;
          permissions: string[];
          profile_id: string;
          role: Database["public"]["Enums"]["admin_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          is_active?: boolean;
          permissions?: string[];
          profile_id: string;
          role?: Database["public"]["Enums"]["admin_role"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          is_active?: boolean;
          permissions?: string[];
          profile_id?: string;
          role?: Database["public"]["Enums"]["admin_role"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_users_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_users_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_alert_subscriptions: {
        Row: {
          paid_until: string;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          paid_until: string;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          paid_until?: string;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_alert_subscriptions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_job_alert_hits: {
        Row: {
          alert_id: string;
          created_at: string;
          vacancy_id: string;
        };
        ComputedFields: never;
        Insert: {
          alert_id: string;
          created_at?: string;
          vacancy_id: string;
        };
        Update: {
          alert_id?: string;
          created_at?: string;
          vacancy_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_job_alert_hits_alert_id_fkey";
            columns: ["alert_id"];
            isOneToOne: false;
            referencedRelation: "ai_job_alerts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_job_alert_hits_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_job_alerts: {
        Row: {
          category_id: string | null;
          created_at: string;
          district_ids: string[];
          employment_types: Database["public"]["Enums"]["employment_type"][];
          hits_count: number;
          id: string;
          is_active: boolean;
          is_remote: boolean;
          label: string;
          last_hit_at: string | null;
          no_experience: boolean;
          paid_until: string | null;
          profession_node_id: string | null;
          profile_id: string;
          prompt: string;
          q: string | null;
          region_id: string | null;
          salary_min: number | null;
          schedules: Database["public"]["Enums"]["work_schedule"][];
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          created_at?: string;
          district_ids?: string[];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          hits_count?: number;
          id?: string;
          is_active?: boolean;
          is_remote?: boolean;
          label: string;
          last_hit_at?: string | null;
          no_experience?: boolean;
          paid_until?: string | null;
          profession_node_id?: string | null;
          profile_id: string;
          prompt: string;
          q?: string | null;
          region_id?: string | null;
          salary_min?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          district_ids?: string[];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          hits_count?: number;
          id?: string;
          is_active?: boolean;
          is_remote?: boolean;
          label?: string;
          last_hit_at?: string | null;
          no_experience?: boolean;
          paid_until?: string | null;
          profession_node_id?: string | null;
          profile_id?: string;
          prompt?: string;
          q?: string | null;
          region_id?: string | null;
          salary_min?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
        };
        Relationships: [
          {
            foreignKeyName: "ai_job_alerts_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_job_alerts_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_job_alerts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_job_alerts_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_usage_log: {
        Row: {
          created_at: string;
          error: string | null;
          feature: string;
          id: number;
          images: number;
          input_tokens: number | null;
          latency_ms: number | null;
          model: string | null;
          ok: boolean;
          output_tokens: number | null;
          provider: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          error?: string | null;
          feature: string;
          id?: number;
          images?: number;
          input_tokens?: number | null;
          latency_ms?: number | null;
          model?: string | null;
          ok: boolean;
          output_tokens?: number | null;
          provider: string;
        };
        Update: {
          created_at?: string;
          error?: string | null;
          feature?: string;
          id?: number;
          images?: number;
          input_tokens?: number | null;
          latency_ms?: number | null;
          model?: string | null;
          ok?: boolean;
          output_tokens?: number | null;
          provider?: string;
        };
        Relationships: [];
      };
      ai_worker_alert_hits: {
        Row: {
          alert_id: string;
          created_at: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          alert_id: string;
          created_at?: string;
          worker_id: string;
        };
        Update: {
          alert_id?: string;
          created_at?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_worker_alert_hits_alert_id_fkey";
            columns: ["alert_id"];
            isOneToOne: false;
            referencedRelation: "ai_worker_alerts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_worker_alert_hits_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_worker_alerts: {
        Row: {
          category_id: string | null;
          created_at: string;
          district_ids: string[];
          employment_types: Database["public"]["Enums"]["employment_type"][];
          experience_min_months: number;
          hits_count: number;
          id: string;
          is_active: boolean;
          label: string;
          last_hit_at: string | null;
          profession_node_id: string | null;
          profile_id: string;
          prompt: string;
          q: string | null;
          region_id: string | null;
          remote_only: boolean;
          salary_max: number | null;
          schedules: Database["public"]["Enums"]["work_schedule"][];
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          created_at?: string;
          district_ids?: string[];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          experience_min_months?: number;
          hits_count?: number;
          id?: string;
          is_active?: boolean;
          label: string;
          last_hit_at?: string | null;
          profession_node_id?: string | null;
          profile_id: string;
          prompt: string;
          q?: string | null;
          region_id?: string | null;
          remote_only?: boolean;
          salary_max?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          district_ids?: string[];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          experience_min_months?: number;
          hits_count?: number;
          id?: string;
          is_active?: boolean;
          label?: string;
          last_hit_at?: string | null;
          profession_node_id?: string | null;
          profile_id?: string;
          prompt?: string;
          q?: string | null;
          region_id?: string | null;
          remote_only?: boolean;
          salary_max?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
        };
        Relationships: [
          {
            foreignKeyName: "ai_worker_alerts_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_worker_alerts_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_worker_alerts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_worker_alerts_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      analytics_events: {
        Row: {
          anon_id: string | null;
          created_at: string;
          id: number;
          name: string;
          profile_id: string | null;
          props: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          anon_id?: string | null;
          created_at?: string;
          id?: number;
          name: string;
          profile_id?: string | null;
          props?: NonNullable<Json>;
        };
        Update: {
          anon_id?: string | null;
          created_at?: string;
          id?: number;
          name?: string;
          profile_id?: string | null;
          props?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_events_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      app_settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          is_public?: boolean;
          key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      application_events: {
        Row: {
          actor_id: string | null;
          application_id: string;
          created_at: string;
          from_status: Database["public"]["Enums"]["application_status"] | null;
          id: number;
          note: string | null;
          to_status: Database["public"]["Enums"]["application_status"];
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          application_id: string;
          created_at?: string;
          from_status?:
            Database["public"]["Enums"]["application_status"] | null;
          id?: never;
          note?: string | null;
          to_status: Database["public"]["Enums"]["application_status"];
        };
        Update: {
          actor_id?: string | null;
          application_id?: string;
          created_at?: string;
          from_status?:
            Database["public"]["Enums"]["application_status"] | null;
          id?: never;
          note?: string | null;
          to_status?: Database["public"]["Enums"]["application_status"];
        };
        Relationships: [
          {
            foreignKeyName: "application_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_events_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
      application_notes: {
        Row: {
          application_id: string;
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          application_id?: string;
          author_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_notes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      applications: {
        Row: {
          cover_message: string | null;
          created_at: string;
          id: string;
          interview_at: string | null;
          interview_place: string | null;
          match_reasons: Json | null;
          match_score: number | null;
          status: Database["public"]["Enums"]["application_status"];
          updated_at: string;
          vacancy_id: string;
          viewed_at: string | null;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          cover_message?: string | null;
          created_at?: string;
          id?: string;
          interview_at?: string | null;
          interview_place?: string | null;
          match_reasons?: Json | null;
          match_score?: number | null;
          status?: Database["public"]["Enums"]["application_status"];
          updated_at?: string;
          vacancy_id: string;
          viewed_at?: string | null;
          worker_id: string;
        };
        Update: {
          cover_message?: string | null;
          created_at?: string;
          id?: string;
          interview_at?: string | null;
          interview_place?: string | null;
          match_reasons?: Json | null;
          match_score?: number | null;
          status?: Database["public"]["Enums"]["application_status"];
          updated_at?: string;
          vacancy_id?: string;
          viewed_at?: string | null;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applications_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          after_data: Json | null;
          before_data: Json | null;
          created_at: string;
          id: number;
          ip: unknown;
          target_id: string | null;
          target_type: string;
          user_agent: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          after_data?: Json | null;
          before_data?: Json | null;
          created_at?: string;
          id?: never;
          ip?: unknown;
          target_id?: string | null;
          target_type: string;
          user_agent?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after_data?: Json | null;
          before_data?: Json | null;
          created_at?: string;
          id?: never;
          ip?: unknown;
          target_id?: string | null;
          target_type?: string;
          user_agent?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      benefits: {
        Row: {
          code: string;
          is_active: boolean;
          kind: string;
          name_ru: string;
          name_uz: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          is_active?: boolean;
          kind?: string;
          name_ru: string;
          name_uz: string;
          sort_order?: number;
        };
        Update: {
          code?: string;
          is_active?: boolean;
          kind?: string;
          name_ru?: string;
          name_uz?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      billing_usage: {
        Row: {
          free_promotion_used_at: string | null;
          free_vacancy_used_at: string | null;
          free_worker_listing_used_at: string | null;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          free_promotion_used_at?: string | null;
          free_vacancy_used_at?: string | null;
          free_worker_listing_used_at?: string | null;
          profile_id: string;
        };
        Update: {
          free_promotion_used_at?: string | null;
          free_vacancy_used_at?: string | null;
          free_worker_listing_used_at?: string | null;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_usage_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bot_sessions: {
        Row: {
          data: NonNullable<Json>;
          flow: string;
          profile_id: string | null;
          step: string;
          telegram_user_id: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          data?: NonNullable<Json>;
          flow?: string;
          profile_id?: string | null;
          step: string;
          telegram_user_id: number;
          updated_at?: string;
        };
        Update: {
          data?: NonNullable<Json>;
          flow?: string;
          profile_id?: string | null;
          step?: string;
          telegram_user_id?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bot_sessions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          created_at: string;
          icon: string | null;
          id: string;
          is_active: boolean;
          name_en: string | null;
          name_ru: string;
          name_uz: string;
          portfolio_recommended: boolean;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_ru: string;
          name_uz: string;
          portfolio_recommended?: boolean;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_ru?: string;
          name_uz?: string;
          portfolio_recommended?: boolean;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      channel_posts: {
        Row: {
          attempts: number;
          chat_id: string;
          created_at: string;
          entity_id: string;
          entity_type: string;
          error: string | null;
          id: number;
          message_id: number | null;
          posted_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          chat_id: string;
          created_at?: string;
          entity_id: string;
          entity_type: string;
          error?: string | null;
          id?: never;
          message_id?: number | null;
          posted_at?: string | null;
          status?: string;
        };
        Update: {
          attempts?: number;
          chat_id?: string;
          created_at?: string;
          entity_id?: string;
          entity_type?: string;
          error?: string | null;
          id?: never;
          message_id?: number | null;
          posted_at?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      companies: {
        Row: {
          about: string | null;
          address: string | null;
          created_at: string;
          created_by: string | null;
          district_id: string | null;
          id: string;
          industry_category_id: string | null;
          instagram: string | null;
          is_blocked: boolean;
          is_government: boolean;
          logo_url: string | null;
          name: string;
          phone: string | null;
          region_id: string | null;
          size: Database["public"]["Enums"]["company_size"] | null;
          slug: string;
          telegram: string | null;
          tin: string | null;
          updated_at: string;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          address?: string | null;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          id?: string;
          industry_category_id?: string | null;
          instagram?: string | null;
          is_blocked?: boolean;
          is_government?: boolean;
          logo_url?: string | null;
          name: string;
          phone?: string | null;
          region_id?: string | null;
          size?: Database["public"]["Enums"]["company_size"] | null;
          slug: string;
          telegram?: string | null;
          tin?: string | null;
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          website?: string | null;
        };
        Update: {
          about?: string | null;
          address?: string | null;
          created_at?: string;
          created_by?: string | null;
          district_id?: string | null;
          id?: string;
          industry_category_id?: string | null;
          instagram?: string | null;
          is_blocked?: boolean;
          is_government?: boolean;
          logo_url?: string | null;
          name?: string;
          phone?: string | null;
          region_id?: string | null;
          size?: Database["public"]["Enums"]["company_size"] | null;
          slug?: string;
          telegram?: string | null;
          tin?: string | null;
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "companies_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "companies_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "companies_industry_category_id_fkey";
            columns: ["industry_category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "companies_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      company_invites: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          company_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          invited_by: string;
          role: Database["public"]["Enums"]["company_member_role"];
          token: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          company_id: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          invited_by: string;
          role?: Database["public"]["Enums"]["company_member_role"];
          token?: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          company_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string;
          role?: Database["public"]["Enums"]["company_member_role"];
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "company_invites_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_invites_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_invites_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      company_members: {
        Row: {
          company_id: string;
          created_at: string;
          invited_by: string | null;
          profile_id: string;
          role: Database["public"]["Enums"]["company_member_role"];
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          invited_by?: string | null;
          profile_id: string;
          role?: Database["public"]["Enums"]["company_member_role"];
        };
        Update: {
          company_id?: string;
          created_at?: string;
          invited_by?: string | null;
          profile_id?: string;
          role?: Database["public"]["Enums"]["company_member_role"];
        };
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_members_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_members_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_grants: {
        Row: {
          created_at: string;
          grantee_profile_id: string;
          owner_profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          grantee_profile_id: string;
          owner_profile_id: string;
        };
        Update: {
          created_at?: string;
          grantee_profile_id?: string;
          owner_profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contact_grants_grantee_profile_id_fkey";
            columns: ["grantee_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contact_grants_owner_profile_id_fkey";
            columns: ["owner_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_requests: {
        Row: {
          created_at: string;
          id: string;
          owner_profile_id: string;
          requester_profile_id: string;
          responded_at: string | null;
          status: Database["public"]["Enums"]["contact_request_status"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          owner_profile_id: string;
          requester_profile_id: string;
          responded_at?: string | null;
          status?: Database["public"]["Enums"]["contact_request_status"];
        };
        Update: {
          created_at?: string;
          id?: string;
          owner_profile_id?: string;
          requester_profile_id?: string;
          responded_at?: string | null;
          status?: Database["public"]["Enums"]["contact_request_status"];
        };
        Relationships: [
          {
            foreignKeyName: "contact_requests_owner_profile_id_fkey";
            columns: ["owner_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contact_requests_requester_profile_id_fkey";
            columns: ["requester_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_unlocks: {
        Row: {
          amount: number;
          created_at: string;
          payment_id: string | null;
          target_profile_id: string;
          viewer_profile_id: string;
          worker_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          created_at?: string;
          payment_id?: string | null;
          target_profile_id: string;
          viewer_profile_id: string;
          worker_id?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          payment_id?: string | null;
          target_profile_id?: string;
          viewer_profile_id?: string;
          worker_id?: string | null;
        };
        Relationships: [];
      };
      contact_reveals: {
        Row: {
          revealed_at: string;
          target_id: string;
          target_kind: string;
          viewer_profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          revealed_at?: string;
          target_id: string;
          target_kind: string;
          viewer_profile_id: string;
        };
        Update: {
          revealed_at?: string;
          target_id?: string;
          target_kind?: string;
          viewer_profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contact_reveals_viewer_profile_id_fkey";
            columns: ["viewer_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          is_blocked: boolean;
          is_muted: boolean;
          joined_at: string;
          last_read_at: string | null;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          is_blocked?: boolean;
          is_muted?: boolean;
          joined_at?: string;
          last_read_at?: string | null;
          profile_id: string;
        };
        Update: {
          conversation_id?: string;
          is_blocked?: boolean;
          is_muted?: boolean;
          joined_at?: string;
          last_read_at?: string | null;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversation_members_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          application_id: string | null;
          created_at: string;
          id: string;
          job_offer_id: string | null;
          last_message_at: string | null;
          last_message_preview: string | null;
          unlock_target: string | null;
          unlock_viewer: string | null;
        };
        ComputedFields: never;
        Insert: {
          application_id?: string | null;
          created_at?: string;
          id?: string;
          job_offer_id?: string | null;
          last_message_at?: string | null;
          last_message_preview?: string | null;
          unlock_target?: string | null;
          unlock_viewer?: string | null;
        };
        Update: {
          application_id?: string | null;
          created_at?: string;
          id?: string;
          job_offer_id?: string | null;
          last_message_at?: string | null;
          last_message_preview?: string | null;
          unlock_target?: string | null;
          unlock_viewer?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_job_offer_id_fkey";
            columns: ["job_offer_id"];
            isOneToOne: true;
            referencedRelation: "job_offers";
            referencedColumns: ["id"];
          },
        ];
      };
      custom_occupation_requests: {
        Row: {
          category_id: string | null;
          context: string;
          created_at: string;
          created_by: string;
          id: string;
          linked_node_id: string | null;
          normalized: string | null;
          raw_text: string;
          status: string;
          vacancy_id: string | null;
          worker_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          context: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          linked_node_id?: string | null;
          normalized?: never;
          raw_text: string;
          status?: string;
          vacancy_id?: string | null;
          worker_id?: string | null;
        };
        Update: {
          category_id?: string | null;
          context?: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          linked_node_id?: string | null;
          normalized?: never;
          raw_text?: string;
          status?: string;
          vacancy_id?: string | null;
          worker_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "custom_occupation_requests_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "custom_occupation_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "custom_occupation_requests_linked_node_id_fkey";
            columns: ["linked_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "custom_occupation_requests_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "custom_occupation_requests_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      demo_vacancies: {
        Row: {
          category_id: string;
          created_at: string;
          district_id: string | null;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          id: string;
          is_remote: boolean;
          profession_node_id: string | null;
          region_id: string | null;
          salary_from: number | null;
          salary_negotiable: boolean;
          salary_to: number | null;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          sort_order: number;
          title_en: string | null;
          title_ru: string | null;
          title_uz: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          district_id?: string | null;
          employment_type?: Database["public"]["Enums"]["employment_type"];
          experience_min_months?: number;
          id?: string;
          is_remote?: boolean;
          profession_node_id?: string | null;
          region_id?: string | null;
          salary_from?: number | null;
          salary_negotiable?: boolean;
          salary_to?: number | null;
          salary_type?: Database["public"]["Enums"]["salary_type"];
          schedule?: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          sort_order?: number;
          title_en?: string | null;
          title_ru?: string | null;
          title_uz: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          district_id?: string | null;
          employment_type?: Database["public"]["Enums"]["employment_type"];
          experience_min_months?: number;
          id?: string;
          is_remote?: boolean;
          profession_node_id?: string | null;
          region_id?: string | null;
          salary_from?: number | null;
          salary_negotiable?: boolean;
          salary_to?: number | null;
          salary_type?: Database["public"]["Enums"]["salary_type"];
          schedule?: Database["public"]["Enums"]["work_schedule"];
          slug?: string;
          sort_order?: number;
          title_en?: string | null;
          title_ru?: string | null;
          title_uz?: string;
        };
        Relationships: [
          {
            foreignKeyName: "demo_vacancies_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "demo_vacancies_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "demo_vacancies_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "demo_vacancies_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      device_tokens: {
        Row: {
          created_at: string;
          id: string;
          last_seen_at: string;
          platform: Database["public"]["Enums"]["device_platform"];
          profile_id: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform: Database["public"]["Enums"]["device_platform"];
          profile_id: string;
          token: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform?: Database["public"]["Enums"]["device_platform"];
          profile_id?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "device_tokens_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      districts: {
        Row: {
          id: string;
          is_active: boolean;
          kind: string;
          lat: number | null;
          lng: number | null;
          name_en: string | null;
          name_oz: string | null;
          name_ru: string;
          name_uz: string;
          region_id: string;
          slug: string;
          soato: string | null;
          sort_order: number;
          source: string | null;
          source_updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_active?: boolean;
          kind?: string;
          lat?: number | null;
          lng?: number | null;
          name_en?: string | null;
          name_oz?: string | null;
          name_ru: string;
          name_uz: string;
          region_id: string;
          slug: string;
          soato?: string | null;
          sort_order?: number;
          source?: string | null;
          source_updated_at?: string | null;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          kind?: string;
          lat?: number | null;
          lng?: number | null;
          name_en?: string | null;
          name_oz?: string | null;
          name_ru?: string;
          name_uz?: string;
          region_id?: string;
          slug?: string;
          soato?: string | null;
          sort_order?: number;
          source?: string | null;
          source_updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "districts_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      employer_profiles: {
        Row: {
          about: string | null;
          company_id: string | null;
          contact_phone: string | null;
          created_at: string;
          display_name: string | null;
          district_id: string | null;
          employer_type: Database["public"]["Enums"]["employer_type"];
          employer_type_note: string | null;
          id: string;
          identity_number: string | null;
          onboarding_completed_at: string | null;
          profile_id: string;
          region_id: string | null;
          updated_at: string;
          verification_checks: string[];
          verification_note: string | null;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          company_id?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          display_name?: string | null;
          district_id?: string | null;
          employer_type?: Database["public"]["Enums"]["employer_type"];
          employer_type_note?: string | null;
          id?: string;
          identity_number?: string | null;
          onboarding_completed_at?: string | null;
          profile_id: string;
          region_id?: string | null;
          updated_at?: string;
          verification_checks?: string[];
          verification_note?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
        };
        Update: {
          about?: string | null;
          company_id?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          display_name?: string | null;
          district_id?: string | null;
          employer_type?: Database["public"]["Enums"]["employer_type"];
          employer_type_note?: string | null;
          id?: string;
          identity_number?: string | null;
          onboarding_completed_at?: string | null;
          profile_id?: string;
          region_id?: string | null;
          updated_at?: string;
          verification_checks?: string[];
          verification_note?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "employer_profiles_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employer_profiles_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employer_profiles_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employer_profiles_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback: {
        Row: {
          contact: string | null;
          context: Json | null;
          created_at: string;
          handled_at: string | null;
          handled_by: string | null;
          id: string;
          kind: string;
          locale: string | null;
          message: string;
          page: string | null;
          profile_id: string | null;
          shot_path: string | null;
          status: string;
        };
        Insert: {
          contact?: string | null;
          context?: Json | null;
          created_at?: string;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          kind: string;
          locale?: string | null;
          message: string;
          page?: string | null;
          profile_id?: string | null;
          shot_path?: string | null;
          status?: string;
        };
        Update: {
          contact?: string | null;
          context?: Json | null;
          created_at?: string;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          kind?: string;
          locale?: string | null;
          message?: string;
          page?: string | null;
          profile_id?: string | null;
          shot_path?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feedback_handled_by_fkey";
            columns: ["handled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feedback_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      gov_vacancies: {
        Row: {
          active: boolean;
          company_lat: string;
          company_name: string;
          company_tin: string | null;
          date_start: string | null;
          detail: Json | null;
          detail_at: string | null;
          district_id: string | null;
          external_id: number;
          first_seen_at: string;
          group_key: string;
          id: number;
          last_run: string | null;
          last_seen_at: string;
          node_checked: boolean;
          node_id: string | null;
          rate: number | null;
          region_id: string | null;
          salary: number | null;
          slots: number;
          soato7: string | null;
          source: string;
          title: string;
          title_lat: string;
          title_ru: string | null;
        };
        Insert: {
          active?: boolean;
          company_lat?: string;
          company_name?: string;
          company_tin?: string | null;
          date_start?: string | null;
          detail?: Json | null;
          detail_at?: string | null;
          district_id?: string | null;
          external_id?: number;
          first_seen_at?: string;
          group_key?: string;
          id?: number;
          last_run?: string | null;
          last_seen_at?: string;
          node_checked?: boolean;
          node_id?: string | null;
          rate?: number | null;
          region_id?: string | null;
          salary?: number | null;
          slots?: number;
          soato7?: string | null;
          source?: string;
          title?: string;
          title_lat?: string;
          title_ru?: string | null;
        };
        Update: {
          active?: boolean;
          company_lat?: string;
          company_name?: string;
          company_tin?: string | null;
          date_start?: string | null;
          detail?: Json | null;
          detail_at?: string | null;
          district_id?: string | null;
          external_id?: number;
          first_seen_at?: string;
          group_key?: string;
          id?: number;
          last_run?: string | null;
          last_seen_at?: string;
          node_checked?: boolean;
          node_id?: string | null;
          rate?: number | null;
          region_id?: string | null;
          salary?: number | null;
          slots?: number;
          soato7?: string | null;
          source?: string;
          title?: string;
          title_lat?: string;
          title_ru?: string | null;
        };
        Relationships: [];
      };
      guest_post_handoffs: {
        Row: { answers: Json; created_at: string; id: string; secret_hash: string };
        Insert: { answers: Json; created_at?: string; id?: string; secret_hash: string };
        Update: { answers?: Json; created_at?: string; id?: string; secret_hash?: string };
        Relationships: [];
      };
      job_offers: {
        Row: {
          company_id: string | null;
          created_at: string;
          employer_profile_id: string;
          expires_at: string | null;
          hired_at: string | null;
          id: string;
          message: string | null;
          responded_at: string | null;
          salary_from: number | null;
          salary_to: number | null;
          status: Database["public"]["Enums"]["offer_status"];
          title: string | null;
          updated_at: string;
          vacancy_id: string | null;
          viewed_at: string | null;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          created_at?: string;
          employer_profile_id: string;
          expires_at?: string | null;
          hired_at?: string | null;
          id?: string;
          message?: string | null;
          responded_at?: string | null;
          salary_from?: number | null;
          salary_to?: number | null;
          status?: Database["public"]["Enums"]["offer_status"];
          title?: string | null;
          updated_at?: string;
          vacancy_id?: string | null;
          viewed_at?: string | null;
          worker_id: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          employer_profile_id?: string;
          expires_at?: string | null;
          hired_at?: string | null;
          id?: string;
          message?: string | null;
          responded_at?: string | null;
          salary_from?: number | null;
          salary_to?: number | null;
          status?: Database["public"]["Enums"]["offer_status"];
          title?: string | null;
          updated_at?: string;
          vacancy_id?: string | null;
          viewed_at?: string | null;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_offers_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_offers_employer_profile_id_fkey";
            columns: ["employer_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_offers_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_offers_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      languages: {
        Row: {
          code: string;
          is_active: boolean;
          name_ru: string;
          name_uz: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          is_active?: boolean;
          name_ru: string;
          name_uz: string;
          sort_order?: number;
        };
        Update: {
          code?: string;
          is_active?: boolean;
          name_ru?: string;
          name_uz?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      listing_images: {
        Row: {
          attempts: number;
          created_at: string;
          entity: string;
          entity_id: string;
          id: string;
          image_url: string | null;
          last_error: string | null;
          model: string | null;
          owner_profile_id: string;
          prompt: string | null;
          status: string;
          storage_path: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          entity: string;
          entity_id: string;
          id?: string;
          image_url?: string | null;
          last_error?: string | null;
          model?: string | null;
          owner_profile_id: string;
          prompt?: string | null;
          status?: string;
          storage_path?: string | null;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          entity?: string;
          entity_id?: string;
          id?: string;
          image_url?: string | null;
          last_error?: string | null;
          model?: string | null;
          owner_profile_id?: string;
          prompt?: string | null;
          status?: string;
          storage_path?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_images_owner_profile_id_fkey";
            columns: ["owner_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      login_codes: {
        Row: {
          attempts: number;
          channel: string;
          code_hash: string;
          consumed_at: string | null;
          created_at: string;
          expires_at: string;
          id: string;
          phone: string;
          telegram_user_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          channel?: string;
          code_hash: string;
          consumed_at?: string | null;
          created_at?: string;
          expires_at: string;
          id?: string;
          phone: string;
          telegram_user_id?: number | null;
        };
        Update: {
          attempts?: number;
          channel?: string;
          code_hash?: string;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          phone?: string;
          telegram_user_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "login_codes_telegram_user_id_fkey";
            columns: ["telegram_user_id"];
            isOneToOne: false;
            referencedRelation: "telegram_accounts";
            referencedColumns: ["telegram_user_id"];
          },
        ];
      };
      master_categories: {
        Row: {
          group_id: string | null;
          icon: string;
          id: string;
          is_active: boolean;
          licensed: boolean;
          name_en: string;
          name_oz: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          group_id?: string | null;
          icon?: string;
          id?: string;
          is_active?: boolean;
          licensed?: boolean;
          name_en: string;
          name_oz: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          group_id?: string | null;
          icon?: string;
          id?: string;
          is_active?: boolean;
          licensed?: boolean;
          name_en?: string;
          name_oz?: string;
          name_ru?: string;
          name_uz?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "master_categories_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "master_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      master_groups: {
        Row: {
          created_at: string;
          icon: string;
          id: string;
          is_active: boolean;
          name_en: string;
          name_oz: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          icon?: string;
          id?: string;
          is_active?: boolean;
          name_en: string;
          name_oz: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          icon?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string;
          name_oz?: string;
          name_ru?: string;
          name_uz?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      master_listings: {
        Row: {
          category_id: string;
          created_at: string;
          deleted_at: string | null;
          description: string;
          display_name: string;
          district_id: string | null;
          experience_years: number;
          id: string;
          is_demo: boolean;
          owner_profile_id: string | null;
          phone: string | null;
          phone_clicks_count: number;
          phone_public: boolean;
          photos: string[];
          price_from: number | null;
          price_negotiable: boolean;
          price_to: number | null;
          published_at: string | null;
          rating_avg: number | null;
          rating_count: number;
          region_id: string | null;
          reject_reason: string | null;
          service_area: string | null;
          services: string[];
          slug: string;
          status: Database["public"]["Enums"]["master_listing_status"];
          title: string;
          updated_at: string;
          views_count: number;
          work_from: string | null;
          work_to: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          deleted_at?: string | null;
          description: string;
          display_name: string;
          district_id?: string | null;
          experience_years?: number;
          id?: string;
          is_demo?: boolean;
          owner_profile_id?: string | null;
          phone?: string | null;
          phone_clicks_count?: number;
          phone_public?: boolean;
          photos?: string[];
          price_from?: number | null;
          price_negotiable?: boolean;
          price_to?: number | null;
          published_at?: string | null;
          rating_avg?: number | null;
          rating_count?: number;
          region_id?: string | null;
          reject_reason?: string | null;
          service_area?: string | null;
          services?: string[];
          slug: string;
          status?: Database["public"]["Enums"]["master_listing_status"];
          title: string;
          updated_at?: string;
          views_count?: number;
          work_from?: string | null;
          work_to?: string | null;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          description?: string;
          display_name?: string;
          district_id?: string | null;
          experience_years?: number;
          id?: string;
          is_demo?: boolean;
          owner_profile_id?: string | null;
          phone?: string | null;
          phone_clicks_count?: number;
          phone_public?: boolean;
          photos?: string[];
          price_from?: number | null;
          price_negotiable?: boolean;
          price_to?: number | null;
          published_at?: string | null;
          rating_avg?: number | null;
          rating_count?: number;
          region_id?: string | null;
          reject_reason?: string | null;
          service_area?: string | null;
          services?: string[];
          slug?: string;
          status?: Database["public"]["Enums"]["master_listing_status"];
          title?: string;
          updated_at?: string;
          views_count?: number;
          work_from?: string | null;
          work_to?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "master_listings_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "master_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_listings_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_listings_owner_profile_id_fkey";
            columns: ["owner_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_listings_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      master_requests: {
        Row: {
          client_name: string;
          client_phone: string;
          client_profile_id: string | null;
          created_at: string;
          id: string;
          listing_id: string;
          message: string | null;
          status: Database["public"]["Enums"]["master_request_status"];
        };
        ComputedFields: never;
        Insert: {
          client_name: string;
          client_phone: string;
          client_profile_id?: string | null;
          created_at?: string;
          id?: string;
          listing_id: string;
          message?: string | null;
          status?: Database["public"]["Enums"]["master_request_status"];
        };
        Update: {
          client_name?: string;
          client_phone?: string;
          client_profile_id?: string | null;
          created_at?: string;
          id?: string;
          listing_id?: string;
          message?: string | null;
          status?: Database["public"]["Enums"]["master_request_status"];
        };
        Relationships: [
          {
            foreignKeyName: "master_requests_client_profile_id_fkey";
            columns: ["client_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_requests_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "master_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      master_reviews: {
        Row: {
          author_profile_id: string;
          created_at: string;
          id: string;
          listing_id: string;
          rating: number;
          text: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_profile_id: string;
          created_at?: string;
          id?: string;
          listing_id: string;
          rating: number;
          text?: string | null;
        };
        Update: {
          author_profile_id?: string;
          created_at?: string;
          id?: string;
          listing_id?: string;
          rating?: number;
          text?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "master_reviews_author_profile_id_fkey";
            columns: ["author_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_reviews_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "master_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      master_search_logs: {
        Row: {
          category_id: string | null;
          clarify: boolean;
          corrected_at: string | null;
          corrected_by: string | null;
          corrected_category_id: string | null;
          corrected_service_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          id: number;
          locale: string;
          query: string;
          region_id: string | null;
          result_count: number;
          service_id: string | null;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          clarify?: boolean;
          corrected_at?: string | null;
          corrected_by?: string | null;
          corrected_category_id?: string | null;
          corrected_service_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          locale?: string;
          query: string;
          region_id?: string | null;
          result_count?: number;
          service_id?: string | null;
          source: string;
        };
        Update: {
          category_id?: string | null;
          clarify?: boolean;
          corrected_at?: string | null;
          corrected_by?: string | null;
          corrected_category_id?: string | null;
          corrected_service_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          locale?: string;
          query?: string;
          region_id?: string | null;
          result_count?: number;
          service_id?: string | null;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: "master_search_logs_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "master_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_search_logs_corrected_by_fkey";
            columns: ["corrected_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_search_logs_corrected_category_id_fkey";
            columns: ["corrected_category_id"];
            isOneToOne: false;
            referencedRelation: "master_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_search_logs_corrected_service_id_fkey";
            columns: ["corrected_service_id"];
            isOneToOne: false;
            referencedRelation: "master_services";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_search_logs_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "master_search_logs_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "master_services";
            referencedColumns: ["id"];
          },
        ];
      };
      master_services: {
        Row: {
          category_id: string;
          created_at: string;
          frequency: Database["public"]["Enums"]["service_frequency"];
          id: string;
          is_active: boolean;
          licensed: boolean;
          name_en: string;
          name_oz: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order: number;
          synonyms: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          frequency?: Database["public"]["Enums"]["service_frequency"];
          id?: string;
          is_active?: boolean;
          licensed?: boolean;
          name_en: string;
          name_oz: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order?: number;
          synonyms?: string[];
          updated_at?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          frequency?: Database["public"]["Enums"]["service_frequency"];
          id?: string;
          is_active?: boolean;
          licensed?: boolean;
          name_en?: string;
          name_oz?: string;
          name_ru?: string;
          name_uz?: string;
          slug?: string;
          sort_order?: number;
          synonyms?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "master_services_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "master_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      match_jobs: {
        Row: {
          attempts: number;
          created_at: string;
          entity_id: string;
          entity_type: string;
          finished_at: string | null;
          id: number;
          last_error: string | null;
          reason: string;
          result: Json | null;
          started_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          entity_id: string;
          entity_type: string;
          finished_at?: string | null;
          id?: number;
          last_error?: string | null;
          reason?: string;
          result?: Json | null;
          started_at?: string | null;
          status?: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          entity_id?: string;
          entity_type?: string;
          finished_at?: string | null;
          id?: number;
          last_error?: string | null;
          reason?: string;
          result?: Json | null;
          started_at?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      match_notifications: {
        Row: {
          created_at: string;
          notification_id: number | null;
          recipient_id: string;
          rules_version: number;
          score: number;
          side: string;
          vacancy_id: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          notification_id?: number | null;
          recipient_id: string;
          rules_version: number;
          score: number;
          side: string;
          vacancy_id: string;
          worker_id: string;
        };
        Update: {
          created_at?: string;
          notification_id?: number | null;
          recipient_id?: string;
          rules_version?: number;
          score?: number;
          side?: string;
          vacancy_id?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_notifications_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_notifications_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_notifications_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      match_subscriptions: {
        Row: {
          created_at: string;
          enabled: boolean;
          mode: string;
          paused_reason: string | null;
          profession_node_id: string | null;
          profile_id: string;
          region_id: string | null;
          role: string;
          salary_min: number | null;
          schedules: Database["public"]["Enums"]["work_schedule"][];
          telegram_confirmed_at: string | null;
          updated_at: string;
          vacancy_ids: string[];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          enabled?: boolean;
          mode?: string;
          paused_reason?: string | null;
          profession_node_id?: string | null;
          profile_id: string;
          region_id?: string | null;
          role: string;
          salary_min?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
          telegram_confirmed_at?: string | null;
          updated_at?: string;
          vacancy_ids?: string[];
        };
        Update: {
          created_at?: string;
          enabled?: boolean;
          mode?: string;
          paused_reason?: string | null;
          profession_node_id?: string | null;
          profile_id?: string;
          region_id?: string | null;
          role?: string;
          salary_min?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
          telegram_confirmed_at?: string | null;
          updated_at?: string;
          vacancy_ids?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "match_subscriptions_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_subscriptions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_subscriptions_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          complete: boolean;
          computed_at: string;
          hard_fail: boolean;
          missing: string[];
          reasons: NonNullable<Json>;
          rules_version: number;
          score: number;
          vacancy_id: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          complete?: boolean;
          computed_at?: string;
          hard_fail?: boolean;
          missing?: string[];
          reasons?: NonNullable<Json>;
          rules_version?: number;
          score: number;
          vacancy_id: string;
          worker_id: string;
        };
        Update: {
          complete?: boolean;
          computed_at?: string;
          hard_fail?: boolean;
          missing?: string[];
          reasons?: NonNullable<Json>;
          rules_version?: number;
          score?: number;
          vacancy_id?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          attachment_meta: Json | null;
          attachment_path: string | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          deleted_at: string | null;
          id: number;
          lat: number | null;
          lng: number | null;
          sender_id: string | null;
          type: Database["public"]["Enums"]["message_type"];
        };
        ComputedFields: never;
        Insert: {
          attachment_meta?: Json | null;
          attachment_path?: string | null;
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: never;
          lat?: number | null;
          lng?: number | null;
          sender_id?: string | null;
          type?: Database["public"]["Enums"]["message_type"];
        };
        Update: {
          attachment_meta?: Json | null;
          attachment_path?: string | null;
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: never;
          lat?: number | null;
          lng?: number | null;
          sender_id?: string | null;
          type?: Database["public"]["Enums"]["message_type"];
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      moderation_checks: {
        Row: {
          actor_id: string | null;
          category: string | null;
          created_at: string;
          decision: string;
          entity_id: string;
          entity_type: string;
          error: string | null;
          flagged_fields: string[];
          id: number;
          latency_ms: number | null;
          model: string | null;
          reason_code: string | null;
          signals: string[];
          source: string;
          user_message: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          category?: string | null;
          created_at?: string;
          decision: string;
          entity_id: string;
          entity_type: string;
          error?: string | null;
          flagged_fields?: string[];
          id?: number;
          latency_ms?: number | null;
          model?: string | null;
          reason_code?: string | null;
          signals?: string[];
          source: string;
          user_message?: string | null;
          version: number;
        };
        Update: {
          actor_id?: string | null;
          category?: string | null;
          created_at?: string;
          decision?: string;
          entity_id?: string;
          entity_type?: string;
          error?: string | null;
          flagged_fields?: string[];
          id?: number;
          latency_ms?: number | null;
          model?: string | null;
          reason_code?: string | null;
          signals?: string[];
          source?: string;
          user_message?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "moderation_checks_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          dedupe_key: string | null;
          id: number;
          link: string | null;
          open_token: string;
          opened_at: string | null;
          payload: NonNullable<Json>;
          profile_id: string;
          push_sent_at: string | null;
          read_at: string | null;
          telegram_sent_at: string | null;
          tg_attempts: number;
          tg_error: string | null;
          tg_next_at: string;
          tg_status: string;
          type: Database["public"]["Enums"]["notification_type"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dedupe_key?: string | null;
          id?: never;
          link?: string | null;
          open_token?: string;
          opened_at?: string | null;
          payload?: NonNullable<Json>;
          profile_id: string;
          push_sent_at?: string | null;
          read_at?: string | null;
          telegram_sent_at?: string | null;
          tg_attempts?: number;
          tg_error?: string | null;
          tg_next_at?: string;
          tg_status?: string;
          type: Database["public"]["Enums"]["notification_type"];
        };
        Update: {
          created_at?: string;
          dedupe_key?: string | null;
          id?: never;
          link?: string | null;
          open_token?: string;
          opened_at?: string | null;
          payload?: NonNullable<Json>;
          profile_id?: string;
          push_sent_at?: string | null;
          read_at?: string | null;
          telegram_sent_at?: string | null;
          tg_attempts?: number;
          tg_error?: string | null;
          tg_next_at?: string;
          tg_status?: string;
          type?: Database["public"]["Enums"]["notification_type"];
        };
        Relationships: [
          {
            foreignKeyName: "notifications_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_receipts: {
        Row: {
          fiscal_sign: string | null;
          message: string | null;
          payment_id: string;
          qr_code_url: string | null;
          receipt_date: string | null;
          receipt_id: string | null;
          received_at: string;
          status_code: number | null;
          terminal_id: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          fiscal_sign?: string | null;
          message?: string | null;
          payment_id: string;
          qr_code_url?: string | null;
          receipt_date?: string | null;
          receipt_id?: string | null;
          received_at?: string;
          status_code?: number | null;
          terminal_id?: string | null;
          type: string;
        };
        Update: {
          fiscal_sign?: string | null;
          message?: string | null;
          payment_id?: string;
          qr_code_url?: string | null;
          receipt_date?: string | null;
          receipt_id?: string | null;
          received_at?: string;
          status_code?: number | null;
          terminal_id?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_receipts_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          cancel_reason: number | null;
          cancelled_at: string | null;
          created_at: string;
          id: string;
          order_no: number;
          paid_at: string | null;
          plan: string;
          profile_id: string | null;
          provider: Database["public"]["Enums"]["payment_provider"] | null;
          provider_cancel_time: number | null;
          provider_create_time: number | null;
          provider_perform_time: number | null;
          provider_state: number | null;
          provider_txn_id: string | null;
          purpose: Database["public"]["Enums"]["payment_purpose"];
          status: Database["public"]["Enums"]["payment_status"];
          vacancy_id: string | null;
          worker_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          cancel_reason?: number | null;
          cancelled_at?: string | null;
          created_at?: string;
          id?: string;
          order_no?: never;
          paid_at?: string | null;
          plan?: string;
          profile_id?: string | null;
          provider?: Database["public"]["Enums"]["payment_provider"] | null;
          provider_cancel_time?: number | null;
          provider_create_time?: number | null;
          provider_perform_time?: number | null;
          provider_state?: number | null;
          provider_txn_id?: string | null;
          purpose: Database["public"]["Enums"]["payment_purpose"];
          status?: Database["public"]["Enums"]["payment_status"];
          vacancy_id?: string | null;
          worker_id?: string | null;
        };
        Update: {
          amount?: number;
          cancel_reason?: number | null;
          cancelled_at?: string | null;
          created_at?: string;
          id?: string;
          order_no?: never;
          paid_at?: string | null;
          plan?: string;
          profile_id?: string | null;
          provider?: Database["public"]["Enums"]["payment_provider"] | null;
          provider_cancel_time?: number | null;
          provider_create_time?: number | null;
          provider_perform_time?: number | null;
          provider_state?: number | null;
          provider_txn_id?: string | null;
          purpose?: Database["public"]["Enums"]["payment_purpose"];
          status?: Database["public"]["Enums"]["payment_status"];
          vacancy_id?: string | null;
          worker_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profession_images: {
        Row: {
          attempts: number;
          created_at: string;
          image_url: string | null;
          last_error: string | null;
          model: string | null;
          node_id: string;
          prompt: string | null;
          status: string;
          storage_path: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          image_url?: string | null;
          last_error?: string | null;
          model?: string | null;
          node_id: string;
          prompt?: string | null;
          status?: string;
          storage_path?: string | null;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          image_url?: string | null;
          last_error?: string | null;
          model?: string | null;
          node_id?: string;
          prompt?: string | null;
          status?: string;
          storage_path?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profession_images_node_id_fkey";
            columns: ["node_id"];
            isOneToOne: true;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
        ];
      };
      profession_nodes: {
        Row: {
          aliases: string[];
          category_id: string;
          created_at: string;
          depth: number;
          effective_subcategory_id: string | null;
          icon: string | null;
          id: string;
          is_active: boolean;
          is_popular: boolean;
          kind: string;
          metadata: NonNullable<Json>;
          name_en: string | null;
          name_ru: string;
          name_uz: string;
          parent_id: string | null;
          path: string[];
          search_text: string;
          selectable: boolean;
          slug: string;
          sort_order: number;
          subcategory_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          aliases?: string[];
          category_id: string;
          created_at?: string;
          depth?: number;
          effective_subcategory_id?: string | null;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          is_popular?: boolean;
          kind?: string;
          metadata?: NonNullable<Json>;
          name_en?: string | null;
          name_ru: string;
          name_uz: string;
          parent_id?: string | null;
          path?: string[];
          search_text?: string;
          selectable?: boolean;
          slug: string;
          sort_order?: number;
          subcategory_id?: string | null;
          updated_at?: string;
        };
        Update: {
          aliases?: string[];
          category_id?: string;
          created_at?: string;
          depth?: number;
          effective_subcategory_id?: string | null;
          icon?: string | null;
          id?: string;
          is_active?: boolean;
          is_popular?: boolean;
          kind?: string;
          metadata?: NonNullable<Json>;
          name_en?: string | null;
          name_ru?: string;
          name_uz?: string;
          parent_id?: string | null;
          path?: string[];
          search_text?: string;
          selectable?: boolean;
          slug?: string;
          sort_order?: number;
          subcategory_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profession_nodes_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profession_nodes_effective_subcategory_id_fkey";
            columns: ["effective_subcategory_id"];
            isOneToOne: false;
            referencedRelation: "subcategories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profession_nodes_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profession_nodes_subcategory_id_fkey";
            columns: ["subcategory_id"];
            isOneToOne: false;
            referencedRelation: "subcategories";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_contacts: {
        Row: {
          email: string | null;
          phone: string | null;
          phone_verified_at: string | null;
          phone_visibility: Database["public"]["Enums"]["phone_visibility"];
          profile_id: string;
          telegram_username: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          email?: string | null;
          phone?: string | null;
          phone_verified_at?: string | null;
          phone_visibility?: Database["public"]["Enums"]["phone_visibility"];
          profile_id: string;
          telegram_username?: string | null;
          updated_at?: string;
        };
        Update: {
          email?: string | null;
          phone?: string | null;
          phone_verified_at?: string | null;
          phone_visibility?: Database["public"]["Enums"]["phone_visibility"];
          profile_id?: string;
          telegram_username?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_contacts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_interests: {
        Row: {
          category_id: string;
          created_at: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          profile_id: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_interests_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_interests_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          active_role: Database["public"]["Enums"]["app_role"] | null;
          avatar_url: string | null;
          birth_date: string | null;
          blocked_at: string | null;
          blocked_reason: string | null;
          created_at: string;
          first_name: string;
          gender: Database["public"]["Enums"]["gender"] | null;
          id: string;
          is_blocked: boolean;
          last_name: string;
          last_seen_at: string | null;
          locale: Database["public"]["Enums"]["app_locale"];
          sessions_revoked_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active_role?: Database["public"]["Enums"]["app_role"] | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          blocked_at?: string | null;
          blocked_reason?: string | null;
          created_at?: string;
          first_name?: string;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id: string;
          is_blocked?: boolean;
          last_name?: string;
          last_seen_at?: string | null;
          locale?: Database["public"]["Enums"]["app_locale"];
          sessions_revoked_at?: string | null;
          updated_at?: string;
        };
        Update: {
          active_role?: Database["public"]["Enums"]["app_role"] | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          blocked_at?: string | null;
          blocked_reason?: string | null;
          created_at?: string;
          first_name?: string;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          is_blocked?: boolean;
          last_name?: string;
          last_seen_at?: string | null;
          locale?: Database["public"]["Enums"]["app_locale"];
          sessions_revoked_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      rate_limits: {
        Row: {
          count: number;
          key: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          key: string;
          window_start: string;
        };
        Update: {
          count?: number;
          key?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      regions: {
        Row: {
          country_code: string;
          id: string;
          is_active: boolean;
          name_en: string | null;
          name_oz: string | null;
          name_ru: string;
          name_uz: string;
          slug: string;
          soato: string | null;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          country_code?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_oz?: string | null;
          name_ru: string;
          name_uz: string;
          slug: string;
          soato?: string | null;
          sort_order?: number;
        };
        Update: {
          country_code?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_oz?: string | null;
          name_ru?: string;
          name_uz?: string;
          slug?: string;
          soato?: string | null;
          sort_order?: number;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          reason: Database["public"]["Enums"]["report_reason"];
          reporter_profile_id: string;
          resolution_note: string | null;
          resolved_by: string | null;
          status: Database["public"]["Enums"]["report_status"];
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason: Database["public"]["Enums"]["report_reason"];
          reporter_profile_id: string;
          resolution_note?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason?: Database["public"]["Enums"]["report_reason"];
          reporter_profile_id?: string;
          resolution_note?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          target_id?: string;
          target_type?: Database["public"]["Enums"]["report_target"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_reporter_profile_id_fkey";
            columns: ["reporter_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          application_id: string | null;
          author_profile_id: string;
          created_at: string;
          id: string;
          job_offer_id: string | null;
          moderated_by: string | null;
          moderation_note: string | null;
          rating: number;
          status: Database["public"]["Enums"]["review_status"];
          target_profile_id: string;
          text: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          application_id?: string | null;
          author_profile_id: string;
          created_at?: string;
          id?: string;
          job_offer_id?: string | null;
          moderated_by?: string | null;
          moderation_note?: string | null;
          rating: number;
          status?: Database["public"]["Enums"]["review_status"];
          target_profile_id: string;
          text?: string | null;
          updated_at?: string;
        };
        Update: {
          application_id?: string | null;
          author_profile_id?: string;
          created_at?: string;
          id?: string;
          job_offer_id?: string | null;
          moderated_by?: string | null;
          moderation_note?: string | null;
          rating?: number;
          status?: Database["public"]["Enums"]["review_status"];
          target_profile_id?: string;
          text?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_author_profile_id_fkey";
            columns: ["author_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_job_offer_id_fkey";
            columns: ["job_offer_id"];
            isOneToOne: false;
            referencedRelation: "job_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_moderated_by_fkey";
            columns: ["moderated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_target_profile_id_fkey";
            columns: ["target_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_items: {
        Row: {
          created_at: string;
          id: number;
          profile_id: string;
          vacancy_id: string | null;
          worker_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          profile_id: string;
          vacancy_id?: string | null;
          worker_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: never;
          profile_id?: string;
          vacancy_id?: string | null;
          worker_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "saved_items_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_items_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_items_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_searches: {
        Row: {
          category_id: string | null;
          created_at: string;
          district_ids: string[];
          employment_types: Database["public"]["Enums"]["employment_type"][];
          id: string;
          is_remote: boolean;
          label: string;
          last_checked_at: string;
          no_experience: boolean;
          notify: boolean;
          profile_id: string;
          q: string | null;
          query_string: string;
          region_id: string | null;
          salary_min: number | null;
          schedules: Database["public"]["Enums"]["work_schedule"][];
          subcategory_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          created_at?: string;
          district_ids?: string[];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          id?: string;
          is_remote?: boolean;
          label: string;
          last_checked_at?: string;
          no_experience?: boolean;
          notify?: boolean;
          profile_id: string;
          q?: string | null;
          query_string: string;
          region_id?: string | null;
          salary_min?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
          subcategory_id?: string | null;
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          district_ids?: string[];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          id?: string;
          is_remote?: boolean;
          label?: string;
          last_checked_at?: string;
          no_experience?: boolean;
          notify?: boolean;
          profile_id?: string;
          q?: string | null;
          query_string?: string;
          region_id?: string | null;
          salary_min?: number | null;
          schedules?: Database["public"]["Enums"]["work_schedule"][];
          subcategory_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "saved_searches_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_searches_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_searches_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_searches_subcategory_id_fkey";
            columns: ["subcategory_id"];
            isOneToOne: false;
            referencedRelation: "subcategories";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_vacancies: {
        Row: {
          created_at: string;
          folder: string | null;
          vacancy_id: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          folder?: string | null;
          vacancy_id: string;
          worker_id: string;
        };
        Update: {
          created_at?: string;
          folder?: string | null;
          vacancy_id?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_vacancies_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_vacancies_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_workers: {
        Row: {
          created_at: string;
          employer_profile_id: string;
          folder: string | null;
          note: string | null;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          employer_profile_id: string;
          folder?: string | null;
          note?: string | null;
          worker_id: string;
        };
        Update: {
          created_at?: string;
          employer_profile_id?: string;
          folder?: string | null;
          note?: string | null;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_workers_employer_profile_id_fkey";
            columns: ["employer_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_workers_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      search_logs: {
        Row: {
          created_at: string;
          id: number;
          profile_id: string | null;
          query: string;
          query_norm: string;
          results_count: number;
          scope: string;
          understood: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          profile_id?: string | null;
          query: string;
          query_norm: string;
          results_count: number;
          scope: string;
          understood?: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          id?: never;
          profile_id?: string | null;
          query?: string;
          query_norm?: string;
          results_count?: number;
          scope?: string;
          understood?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "search_logs_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      security_events: {
        Row: {
          action_taken: string;
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          event_type: string;
          id: string;
          reason_code: string;
          request_id: string | null;
          route: string | null;
          rule_version: string | null;
          session_ref: string | null;
          severity: string;
          subject_hash: string | null;
        };
        ComputedFields: never;
        Insert: {
          action_taken?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          event_type: string;
          id?: string;
          reason_code: string;
          request_id?: string | null;
          route?: string | null;
          rule_version?: string | null;
          session_ref?: string | null;
          severity: string;
          subject_hash?: string | null;
        };
        Update: {
          action_taken?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          event_type?: string;
          id?: string;
          reason_code?: string;
          request_id?: string | null;
          route?: string | null;
          rule_version?: string | null;
          session_ref?: string | null;
          severity?: string;
          subject_hash?: string | null;
        };
        Relationships: [];
      };
      security_restrictions: {
        Row: {
          created_at: string;
          enforced: boolean;
          event_id: string | null;
          expires_at: string;
          id: number;
          lifted_at: string | null;
          lifted_by: string | null;
          reason_code: string;
          rule_version: string;
          scope: string;
          state: string;
          subject: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          enforced?: boolean;
          event_id?: string | null;
          expires_at: string;
          id?: never;
          lifted_at?: string | null;
          lifted_by?: string | null;
          reason_code: string;
          rule_version: string;
          scope: string;
          state: string;
          subject: string;
        };
        Update: {
          created_at?: string;
          enforced?: boolean;
          event_id?: string | null;
          expires_at?: string;
          id?: never;
          lifted_at?: string | null;
          lifted_by?: string | null;
          reason_code?: string;
          rule_version?: string;
          scope?: string;
          state?: string;
          subject?: string;
        };
        Relationships: [
          {
            foreignKeyName: "security_restrictions_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "security_events";
            referencedColumns: ["id"];
          },
        ];
      };
      skill_question_options: {
        Row: {
          question_id: string;
          skill_id: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          question_id: string;
          skill_id: string;
          sort_order?: number;
        };
        Update: {
          question_id?: string;
          skill_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "skill_question_options_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "skill_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_question_options_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      skill_questions: {
        Row: {
          category_id: string;
          created_at: string;
          hint_ru: string | null;
          hint_uz: string | null;
          id: string;
          is_active: boolean;
          profession_node_id: string | null;
          slug: string;
          sort_order: number;
          subcategory_slugs: string[];
          title_ru: string;
          title_uz: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          hint_ru?: string | null;
          hint_uz?: string | null;
          id?: string;
          is_active?: boolean;
          profession_node_id?: string | null;
          slug: string;
          sort_order?: number;
          subcategory_slugs?: string[];
          title_ru: string;
          title_uz: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          hint_ru?: string | null;
          hint_uz?: string | null;
          id?: string;
          is_active?: boolean;
          profession_node_id?: string | null;
          slug?: string;
          sort_order?: number;
          subcategory_slugs?: string[];
          title_ru?: string;
          title_uz?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skill_questions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_questions_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
        ];
      };
      skills: {
        Row: {
          category_id: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          is_approved: boolean;
          is_custom: boolean;
          is_license: boolean;
          name_en: string | null;
          name_ru: string;
          name_uz: string;
          slug: string;
          usage_count: number;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_approved?: boolean;
          is_custom?: boolean;
          is_license?: boolean;
          name_en?: string | null;
          name_ru: string;
          name_uz: string;
          slug: string;
          usage_count?: number;
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_approved?: boolean;
          is_custom?: boolean;
          is_license?: boolean;
          name_en?: string | null;
          name_ru?: string;
          name_uz?: string;
          slug?: string;
          usage_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "skills_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skills_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      stories: {
        Row: {
          audience: string;
          caption: string | null;
          created_at: string;
          created_by: string | null;
          cta_label: string | null;
          cta_url: string | null;
          duration_sec: number;
          ends_at: string | null;
          id: string;
          is_active: boolean;
          media_kind: string;
          media_path: string;
          poster_path: string | null;
          sort_order: number;
          starts_at: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          caption?: string | null;
          created_at?: string;
          created_by?: string | null;
          cta_label?: string | null;
          cta_url?: string | null;
          duration_sec?: number;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          media_kind: string;
          media_path: string;
          poster_path?: string | null;
          sort_order?: number;
          starts_at?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          audience?: string;
          caption?: string | null;
          created_at?: string;
          created_by?: string | null;
          cta_label?: string | null;
          cta_url?: string | null;
          duration_sec?: number;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          media_kind?: string;
          media_path?: string;
          poster_path?: string | null;
          sort_order?: number;
          starts_at?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stories_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      subcategories: {
        Row: {
          aliases: string[];
          category_id: string;
          created_at: string;
          id: string;
          is_active: boolean;
          name_en: string | null;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          aliases?: string[];
          category_id: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          aliases?: string[];
          category_id?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_ru?: string;
          name_uz?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      telegram_web_logins: {
        Row: {
          browser_hash: string;
          confirmed_at: string | null;
          consumed_at: string | null;
          created_at: string;
          expires_at: string;
          id: string;
          next_path: string | null;
          profile_id: string | null;
          telegram_user_id: number | null;
          token_hash: string;
          user_agent: string | null;
        };
        Insert: {
          browser_hash: string;
          confirmed_at?: string | null;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          next_path?: string | null;
          profile_id?: string | null;
          telegram_user_id?: number | null;
          token_hash: string;
          user_agent?: string | null;
        };
        Update: {
          browser_hash?: string;
          confirmed_at?: string | null;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          next_path?: string | null;
          profile_id?: string | null;
          telegram_user_id?: number | null;
          token_hash?: string;
          user_agent?: string | null;
        };
        Relationships: [];
      };
      telegram_accounts: {
        Row: {
          bot_started: boolean;
          chat_verified_at: string | null;
          first_name: string | null;
          language_code: string | null;
          last_name: string | null;
          last_seen_at: string | null;
          linked_at: string;
          phone: string | null;
          phone_shared_at: string | null;
          photo_url: string | null;
          profile_id: string;
          telegram_user_id: number;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          bot_started?: boolean;
          chat_verified_at?: string | null;
          first_name?: string | null;
          language_code?: string | null;
          last_name?: string | null;
          last_seen_at?: string | null;
          linked_at?: string;
          phone?: string | null;
          phone_shared_at?: string | null;
          photo_url?: string | null;
          profile_id: string;
          telegram_user_id: number;
          username?: string | null;
        };
        Update: {
          bot_started?: boolean;
          chat_verified_at?: string | null;
          first_name?: string | null;
          language_code?: string | null;
          last_name?: string | null;
          last_seen_at?: string | null;
          linked_at?: string;
          phone?: string | null;
          phone_shared_at?: string | null;
          photo_url?: string | null;
          profile_id?: string;
          telegram_user_id?: number;
          username?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "telegram_accounts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      telegram_link_tokens: {
        Row: {
          created_at: string;
          expires_at: string;
          profile_id: string;
          role: string | null;
          token_hash: string;
          used_at: string | null;
          used_by: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at: string;
          profile_id: string;
          role?: string | null;
          token_hash: string;
          used_at?: string | null;
          used_by?: number | null;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          profile_id?: string;
          role?: string | null;
          token_hash?: string;
          used_at?: string | null;
          used_by?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "telegram_link_tokens_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      telegram_updates: {
        Row: {
          attempts: number;
          failed_at: string | null;
          last_error: string | null;
          received_at: string;
          update_id: number;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          failed_at?: string | null;
          last_error?: string | null;
          received_at?: string;
          update_id: number;
        };
        Update: {
          attempts?: number;
          failed_at?: string | null;
          last_error?: string | null;
          received_at?: string;
          update_id?: number;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          profile_id: string;
          role: Database["public"]["Enums"]["app_role"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          profile_id: string;
          role: Database["public"]["Enums"]["app_role"];
        };
        Update: {
          created_at?: string;
          profile_id?: string;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      vacancies: {
        Row: {
          address: string | null;
          age_max: number | null;
          age_min: number | null;
          applications_count: number;
          category_id: string | null;
          client_ref: string | null;
          company_id: string | null;
          created_at: string;
          custom_profession: string | null;
          deleted_at: string | null;
          description: string | null;
          district_id: string | null;
          education_min: Database["public"]["Enums"]["education_level"] | null;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          expires_at: string | null;
          featured_until: string | null;
          gender: Database["public"]["Enums"]["gender"] | null;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_paid: boolean | null;
          is_remote: boolean;
          lat: number | null;
          lng: number | null;
          moderated_at: string | null;
          moderated_version: number | null;
          moderation_appeal_at: string | null;
          moderation_attempts: number;
          moderation_category: string | null;
          moderation_fields: string[];
          moderation_message: string | null;
          moderation_next_at: string | null;
          moderation_note: string | null;
          moderation_requested_at: string | null;
          moderation_state: string;
          moderation_version: number;
          official_terms: string[];
          opportunity_type: Database["public"]["Enums"]["opportunity_type"];
          owner_profile_id: string | null;
          paid_until: string | null;
          photo_path: string | null;
          positions_count: number;
          profession_node_id: string | null;
          published_at: string | null;
          region_id: string | null;
          requires_review: boolean;
          salary_from: number | null;
          salary_negotiable: boolean;
          salary_to: number | null;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          search_vector: unknown;
          slug: string;
          status: Database["public"]["Enums"]["vacancy_status"];
          student_friendly: boolean;
          subcategory_id: string | null;
          title: string;
          updated_at: string;
          views_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
          work_time_from: string | null;
          work_time_to: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          age_max?: number | null;
          age_min?: number | null;
          applications_count?: number;
          category_id?: string | null;
          client_ref?: string | null;
          company_id?: string | null;
          created_at?: string;
          custom_profession?: string | null;
          deleted_at?: string | null;
          description?: string | null;
          district_id?: string | null;
          education_min?: Database["public"]["Enums"]["education_level"] | null;
          employment_type?: Database["public"]["Enums"]["employment_type"];
          experience_min_months?: number;
          expires_at?: string | null;
          featured_until?: string | null;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          is_featured?: boolean;
          is_government?: boolean;
          is_paid?: boolean | null;
          is_remote?: boolean;
          lat?: number | null;
          lng?: number | null;
          moderated_at?: string | null;
          moderated_version?: number | null;
          moderation_appeal_at?: string | null;
          moderation_attempts?: number;
          moderation_category?: string | null;
          moderation_fields?: string[];
          moderation_message?: string | null;
          moderation_next_at?: string | null;
          moderation_note?: string | null;
          moderation_requested_at?: string | null;
          moderation_state?: string;
          moderation_version?: number;
          official_terms?: string[];
          opportunity_type?: Database["public"]["Enums"]["opportunity_type"];
          owner_profile_id?: string | null;
          paid_until?: string | null;
          photo_path?: string | null;
          positions_count?: number;
          profession_node_id?: string | null;
          published_at?: string | null;
          region_id?: string | null;
          requires_review?: boolean;
          salary_from?: number | null;
          salary_negotiable?: boolean;
          salary_to?: number | null;
          salary_type?: Database["public"]["Enums"]["salary_type"];
          schedule?: Database["public"]["Enums"]["work_schedule"];
          search_vector?: unknown;
          slug: string;
          status?: Database["public"]["Enums"]["vacancy_status"];
          student_friendly?: boolean;
          subcategory_id?: string | null;
          title: string;
          updated_at?: string;
          views_count?: number;
          work_format?: Database["public"]["Enums"]["work_format"];
          work_time_from?: string | null;
          work_time_to?: string | null;
        };
        Update: {
          address?: string | null;
          age_max?: number | null;
          age_min?: number | null;
          applications_count?: number;
          category_id?: string | null;
          client_ref?: string | null;
          company_id?: string | null;
          created_at?: string;
          custom_profession?: string | null;
          deleted_at?: string | null;
          description?: string | null;
          district_id?: string | null;
          education_min?: Database["public"]["Enums"]["education_level"] | null;
          employment_type?: Database["public"]["Enums"]["employment_type"];
          experience_min_months?: number;
          expires_at?: string | null;
          featured_until?: string | null;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          is_featured?: boolean;
          is_government?: boolean;
          is_paid?: boolean | null;
          is_remote?: boolean;
          lat?: number | null;
          lng?: number | null;
          moderated_at?: string | null;
          moderated_version?: number | null;
          moderation_appeal_at?: string | null;
          moderation_attempts?: number;
          moderation_category?: string | null;
          moderation_fields?: string[];
          moderation_message?: string | null;
          moderation_next_at?: string | null;
          moderation_note?: string | null;
          moderation_requested_at?: string | null;
          moderation_state?: string;
          moderation_version?: number;
          official_terms?: string[];
          opportunity_type?: Database["public"]["Enums"]["opportunity_type"];
          owner_profile_id?: string | null;
          paid_until?: string | null;
          photo_path?: string | null;
          positions_count?: number;
          profession_node_id?: string | null;
          published_at?: string | null;
          region_id?: string | null;
          requires_review?: boolean;
          salary_from?: number | null;
          salary_negotiable?: boolean;
          salary_to?: number | null;
          salary_type?: Database["public"]["Enums"]["salary_type"];
          schedule?: Database["public"]["Enums"]["work_schedule"];
          search_vector?: unknown;
          slug?: string;
          status?: Database["public"]["Enums"]["vacancy_status"];
          student_friendly?: boolean;
          subcategory_id?: string | null;
          title?: string;
          updated_at?: string;
          views_count?: number;
          work_format?: Database["public"]["Enums"]["work_format"];
          work_time_from?: string | null;
          work_time_to?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "vacancies_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancies_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancies_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancies_owner_profile_id_fkey";
            columns: ["owner_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancies_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancies_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancies_subcategory_id_fkey";
            columns: ["subcategory_id"];
            isOneToOne: false;
            referencedRelation: "subcategories";
            referencedColumns: ["id"];
          },
        ];
      };
      vacancy_benefits: {
        Row: {
          benefit_code: string;
          vacancy_id: string;
        };
        ComputedFields: never;
        Insert: {
          benefit_code: string;
          vacancy_id: string;
        };
        Update: {
          benefit_code?: string;
          vacancy_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vacancy_benefits_benefit_code_fkey";
            columns: ["benefit_code"];
            isOneToOne: false;
            referencedRelation: "benefits";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "vacancy_benefits_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
        ];
      };
      vacancy_contacts: {
        Row: {
          channel_phone_at: string | null;
          phone: string;
          show_phone: boolean;
          updated_at: string;
          vacancy_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel_phone_at?: string | null;
          phone: string;
          show_phone?: boolean;
          updated_at?: string;
          vacancy_id: string;
        };
        Update: {
          channel_phone_at?: string | null;
          phone?: string;
          show_phone?: boolean;
          updated_at?: string;
          vacancy_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vacancy_contacts_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: true;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
        ];
      };
      vacancy_languages: {
        Row: {
          language_code: string;
          min_level: Database["public"]["Enums"]["language_level"];
          vacancy_id: string;
        };
        ComputedFields: never;
        Insert: {
          language_code: string;
          min_level?: Database["public"]["Enums"]["language_level"];
          vacancy_id: string;
        };
        Update: {
          language_code?: string;
          min_level?: Database["public"]["Enums"]["language_level"];
          vacancy_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vacancy_languages_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "vacancy_languages_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
        ];
      };
      vacancy_skills: {
        Row: {
          is_required: boolean;
          skill_id: string;
          vacancy_id: string;
        };
        ComputedFields: never;
        Insert: {
          is_required?: boolean;
          skill_id: string;
          vacancy_id: string;
        };
        Update: {
          is_required?: boolean;
          skill_id?: string;
          vacancy_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vacancy_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vacancy_skills_vacancy_id_fkey";
            columns: ["vacancy_id"];
            isOneToOne: false;
            referencedRelation: "vacancies";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_requests: {
        Row: {
          ai_review: Json | null;
          company_id: string | null;
          created_at: string;
          document_paths: string[];
          id: string;
          note: string | null;
          profile_id: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["verification_status"];
          submitted_data: NonNullable<Json>;
          type: Database["public"]["Enums"]["verification_type"];
        };
        ComputedFields: never;
        Insert: {
          ai_review?: Json | null;
          company_id?: string | null;
          created_at?: string;
          document_paths?: string[];
          id?: string;
          note?: string | null;
          profile_id: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          submitted_data?: NonNullable<Json>;
          type: Database["public"]["Enums"]["verification_type"];
        };
        Update: {
          ai_review?: Json | null;
          company_id?: string | null;
          created_at?: string;
          document_paths?: string[];
          id?: string;
          note?: string | null;
          profile_id?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          submitted_data?: NonNullable<Json>;
          type?: Database["public"]["Enums"]["verification_type"];
        };
        Relationships: [
          {
            foreignKeyName: "verification_requests_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      wallet_ledger: {
        Row: {
          created_at: string;
          delta: number;
          id: number;
          kind: string;
          payment_id: string | null;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          delta: number;
          id?: never;
          kind: string;
          payment_id?: string | null;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          delta?: number;
          id?: never;
          kind?: string;
          payment_id?: string | null;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wallet_ledger_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wallet_ledger_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      wallets: {
        Row: {
          balance: number;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          balance?: number;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          balance?: number;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wallets_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      web_login_requests: {
        Row: {
          confirmed_at: string | null;
          consumed_at: string | null;
          created_at: string;
          expires_at: string;
          id: string;
          telegram_user_id: number | null;
          tg_user: Json | null;
          token_hash: string;
          user_agent: string | null;
        };
        ComputedFields: never;
        Insert: {
          confirmed_at?: string | null;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          telegram_user_id?: number | null;
          tg_user?: Json | null;
          token_hash: string;
          user_agent?: string | null;
        };
        Update: {
          confirmed_at?: string | null;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          telegram_user_id?: number | null;
          tg_user?: Json | null;
          token_hash?: string;
          user_agent?: string | null;
        };
        Relationships: [];
      };
      worker_education: {
        Row: {
          created_at: string;
          ended_year: number | null;
          field: string | null;
          id: string;
          institution: string | null;
          level: Database["public"]["Enums"]["education_level"];
          started_year: number | null;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ended_year?: number | null;
          field?: string | null;
          id?: string;
          institution?: string | null;
          level: Database["public"]["Enums"]["education_level"];
          started_year?: number | null;
          worker_id: string;
        };
        Update: {
          created_at?: string;
          ended_year?: number | null;
          field?: string | null;
          id?: string;
          institution?: string | null;
          level?: Database["public"]["Enums"]["education_level"];
          started_year?: number | null;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_education_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_experience: {
        Row: {
          achievements: string | null;
          company_name: string;
          created_at: string;
          ended_on: string | null;
          id: string;
          is_current: boolean;
          position: string;
          responsibilities: string | null;
          sort_order: number;
          started_on: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          achievements?: string | null;
          company_name: string;
          created_at?: string;
          ended_on?: string | null;
          id?: string;
          is_current?: boolean;
          position: string;
          responsibilities?: string | null;
          sort_order?: number;
          started_on: string;
          worker_id: string;
        };
        Update: {
          achievements?: string | null;
          company_name?: string;
          created_at?: string;
          ended_on?: string | null;
          id?: string;
          is_current?: boolean;
          position?: string;
          responsibilities?: string | null;
          sort_order?: number;
          started_on?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_experience_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_geo: {
        Row: {
          lat: number;
          lng: number;
          updated_at: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          lat: number;
          lng: number;
          updated_at?: string;
          worker_id: string;
        };
        Update: {
          lat?: number;
          lng?: number;
          updated_at?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_geo_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: true;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_languages: {
        Row: {
          language_code: string;
          level: Database["public"]["Enums"]["language_level"];
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          language_code: string;
          level?: Database["public"]["Enums"]["language_level"];
          worker_id: string;
        };
        Update: {
          language_code?: string;
          level?: Database["public"]["Enums"]["language_level"];
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_languages_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "worker_languages_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_listing_phones: {
        Row: {
          phone: string;
          phone2: string | null;
          updated_at: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          phone: string;
          phone2?: string | null;
          updated_at?: string;
          worker_id: string;
        };
        Update: {
          phone?: string;
          phone2?: string | null;
          updated_at?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_listing_phones_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: true;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_locations: {
        Row: {
          district_id: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          district_id: string;
          worker_id: string;
        };
        Update: {
          district_id?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_locations_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_locations_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_looking_checks: {
        Row: {
          answer: string | null;
          answered_at: string | null;
          asked_at: string | null;
          asked_count: number;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer?: string | null;
          answered_at?: string | null;
          asked_at?: string | null;
          asked_count?: number;
          profile_id: string;
        };
        Update: {
          answer?: string | null;
          answered_at?: string | null;
          asked_at?: string | null;
          asked_count?: number;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_looking_checks_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_portfolio: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          link_url: string | null;
          media_paths: string[];
          sort_order: number;
          title: string;
          type: Database["public"]["Enums"]["portfolio_type"];
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          link_url?: string | null;
          media_paths?: string[];
          sort_order?: number;
          title: string;
          type?: Database["public"]["Enums"]["portfolio_type"];
          worker_id: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          link_url?: string | null;
          media_paths?: string[];
          sort_order?: number;
          title?: string;
          type?: Database["public"]["Enums"]["portfolio_type"];
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_portfolio_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_preferences: {
        Row: {
          availability: Database["public"]["Enums"]["availability"];
          employment_types: Database["public"]["Enums"]["employment_type"][];
          official_terms: string[];
          salary_expected: number | null;
          salary_min: number | null;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedules: Database["public"]["Enums"]["work_schedule"][];
          updated_at: string;
          work_time_from: string | null;
          work_time_to: string | null;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          availability?: Database["public"]["Enums"]["availability"];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          official_terms?: string[];
          salary_expected?: number | null;
          salary_min?: number | null;
          salary_type?: Database["public"]["Enums"]["salary_type"];
          schedules?: Database["public"]["Enums"]["work_schedule"][];
          updated_at?: string;
          work_time_from?: string | null;
          work_time_to?: string | null;
          worker_id: string;
        };
        Update: {
          availability?: Database["public"]["Enums"]["availability"];
          employment_types?: Database["public"]["Enums"]["employment_type"][];
          official_terms?: string[];
          salary_expected?: number | null;
          salary_min?: number | null;
          salary_type?: Database["public"]["Enums"]["salary_type"];
          schedules?: Database["public"]["Enums"]["work_schedule"][];
          updated_at?: string;
          work_time_from?: string | null;
          work_time_to?: string | null;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_preferences_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: true;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_professions: {
        Row: {
          created_at: string;
          experience_level: Database["public"]["Enums"]["experience_level"];
          node_id: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          experience_level?: Database["public"]["Enums"]["experience_level"];
          node_id: string;
          worker_id: string;
        };
        Update: {
          created_at?: string;
          experience_level?: Database["public"]["Enums"]["experience_level"];
          node_id?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_professions_node_id_fkey";
            columns: ["node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_professions_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_profiles: {
        Row: {
          about: string | null;
          area_hint: string | null;
          category_id: string | null;
          completeness: number;
          created_at: string;
          custom_profession: string | null;
          deleted_at: string | null;
          district_id: string | null;
          experience_level: Database["public"]["Enums"]["experience_level"];
          headline: string | null;
          id: string;
          is_public: boolean;
          is_primary: boolean;
          last_active_at: string;
          listed_until: string | null;
          listing_warned_at: string | null;
          moderated_at: string | null;
          moderated_version: number | null;
          moderation_appeal_at: string | null;
          moderation_attempts: number;
          moderation_category: string | null;
          moderation_fields: string[];
          moderation_message: string | null;
          moderation_next_at: string | null;
          moderation_state: string;
          moderation_version: number;
          onboarding_completed_at: string | null;
          onboarding_step: number;
          paused_at: string | null;
          profession_node_id: string | null;
          profile_id: string;
          promoted_until: string | null;
          publish_requested: boolean;
          region_id: string | null;
          remote_preference: Database["public"]["Enums"]["remote_preference"];
          status: Database["public"]["Enums"]["worker_status"];
          subcategory_id: string | null;
          updated_at: string;
          views_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          area_hint?: string | null;
          category_id?: string | null;
          completeness?: number;
          created_at?: string;
          custom_profession?: string | null;
          deleted_at?: string | null;
          district_id?: string | null;
          experience_level?: Database["public"]["Enums"]["experience_level"];
          headline?: string | null;
          id?: string;
          is_public?: boolean;
          is_primary?: boolean;
          last_active_at?: string;
          listed_until?: string | null;
          listing_warned_at?: string | null;
          moderated_at?: string | null;
          moderated_version?: number | null;
          moderation_appeal_at?: string | null;
          moderation_attempts?: number;
          moderation_category?: string | null;
          moderation_fields?: string[];
          moderation_message?: string | null;
          moderation_next_at?: string | null;
          moderation_state?: string;
          moderation_version?: number;
          onboarding_completed_at?: string | null;
          onboarding_step?: number;
          paused_at?: string | null;
          profession_node_id?: string | null;
          profile_id: string;
          promoted_until?: string | null;
          publish_requested?: boolean;
          region_id?: string | null;
          remote_preference?: Database["public"]["Enums"]["remote_preference"];
          status?: Database["public"]["Enums"]["worker_status"];
          subcategory_id?: string | null;
          updated_at?: string;
          views_count?: number;
          work_format?: Database["public"]["Enums"]["work_format"];
        };
        Update: {
          about?: string | null;
          area_hint?: string | null;
          category_id?: string | null;
          completeness?: number;
          created_at?: string;
          custom_profession?: string | null;
          deleted_at?: string | null;
          district_id?: string | null;
          experience_level?: Database["public"]["Enums"]["experience_level"];
          headline?: string | null;
          id?: string;
          is_public?: boolean;
          is_primary?: boolean;
          last_active_at?: string;
          listed_until?: string | null;
          listing_warned_at?: string | null;
          moderated_at?: string | null;
          moderated_version?: number | null;
          moderation_appeal_at?: string | null;
          moderation_attempts?: number;
          moderation_category?: string | null;
          moderation_fields?: string[];
          moderation_message?: string | null;
          moderation_next_at?: string | null;
          moderation_state?: string;
          moderation_version?: number;
          onboarding_completed_at?: string | null;
          onboarding_step?: number;
          paused_at?: string | null;
          profession_node_id?: string | null;
          profile_id?: string;
          promoted_until?: string | null;
          publish_requested?: boolean;
          region_id?: string | null;
          remote_preference?: Database["public"]["Enums"]["remote_preference"];
          status?: Database["public"]["Enums"]["worker_status"];
          subcategory_id?: string | null;
          updated_at?: string;
          views_count?: number;
          work_format?: Database["public"]["Enums"]["work_format"];
        };
        Relationships: [
          {
            foreignKeyName: "worker_profiles_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_profiles_district_id_fkey";
            columns: ["district_id"];
            isOneToOne: false;
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_profiles_profession_node_id_fkey";
            columns: ["profession_node_id"];
            isOneToOne: false;
            referencedRelation: "profession_nodes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_profiles_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_profiles_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_profiles_subcategory_id_fkey";
            columns: ["subcategory_id"];
            isOneToOne: false;
            referencedRelation: "subcategories";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_skills: {
        Row: {
          level: Database["public"]["Enums"]["skill_level"];
          skill_id: string;
          worker_id: string;
        };
        ComputedFields: never;
        Insert: {
          level?: Database["public"]["Enums"]["skill_level"];
          skill_id: string;
          worker_id: string;
        };
        Update: {
          level?: Database["public"]["Enums"]["skill_level"];
          skill_id?: string;
          worker_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_skills_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "worker_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_company_invite: { Args: { p_token: string }; Returns: string };
      activate_vacancy_internal: {
        Args: { p_vacancy_id: string; p_window_end: string };
        Returns: Database["public"]["Enums"]["vacancy_status"];
      };
      admin_aal_ok: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_broadcast: {
        Args: {
          p_body: string;
          p_link?: string;
          p_role?: Database["public"]["Enums"]["app_role"];
          p_title: string;
        };
        Returns: number;
      };
      admin_daily_stats: {
        Args: { p_days?: number };
        Returns: {
          applications: number;
          day: string;
          hires: number;
          registrations: number;
          vacancies: number;
        }[];
      };
      admin_lift_restriction: { Args: { p_id: number }; Returns: undefined };
      admin_log: {
        Args: {
          p_action: string;
          p_after?: Json;
          p_before?: Json;
          p_target_id?: string;
          p_target_type: string;
        };
        Returns: undefined;
      };
      admin_merge_profession_node: {
        Args: { p_from: string; p_into: string };
        Returns: undefined;
      };
      admin_moderate_review: {
        Args: {
          p_note?: string;
          p_review_id: string;
          p_status: Database["public"]["Enums"]["review_status"];
        };
        Returns: undefined;
      };
      admin_moderation_decide: {
        Args: {
          p_category?: string;
          p_decision: string;
          p_entity: string;
          p_id: string;
          p_message?: string;
        };
        Returns: string;
      };
      admin_moderation_queue: {
        Args: {
          p_entity?: string;
          p_limit?: number;
          p_offset?: number;
          p_tab?: string;
        };
        Returns: Json;
      };
      admin_profession_node_stats: {
        Args: { p_category_id?: string; p_parent_id?: string };
        Returns: {
          id: string;
          profiles: number;
          vacancies: number;
        }[];
      };
      admin_queue_status: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_resolve_report: {
        Args: {
          p_note?: string;
          p_report_id: string;
          p_status: Database["public"]["Enums"]["report_status"];
        };
        Returns: undefined;
      };
      admin_retry_queue: { Args: { p_kind: string }; Returns: number };
      admin_review_verification: {
        Args: {
          p_note?: string;
          p_request_id: string;
          p_status: Database["public"]["Enums"]["verification_status"];
        };
        Returns: undefined;
      };
      admin_revoke_user_sessions: {
        Args: { p_profile_id: string };
        Returns: number;
      };
      admin_search_insights: {
        Args: { p_days?: number; p_limit?: number };
        Returns: {
          last_at: string;
          query_norm: string;
          scope: string;
          searches: number;
          zero_results: number;
        }[];
      };
      admin_security_overview: { Args: { p_hours?: number }; Returns: Json };
      admin_set_employer_status: {
        Args: {
          p_checks?: string[];
          p_note?: string;
          p_profile_id: string;
          p_status: Database["public"]["Enums"]["verification_status"];
        };
        Returns: number;
      };
      admin_set_security_enforce: {
        Args: { p_enforce: boolean };
        Returns: undefined;
      };
      admin_set_user_block: {
        Args: { p_block: boolean; p_profile_id: string; p_reason?: string };
        Returns: undefined;
      };
      admin_set_vacancy_featured: {
        Args: { p_days: number; p_vacancy_id: string };
        Returns: undefined;
      };
      admin_set_vacancy_status: {
        Args: {
          p_note?: string;
          p_status: Database["public"]["Enums"]["vacancy_status"];
          p_vacancy_id: string;
        };
        Returns: undefined;
      };
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_stats_series: {
        Args: { p_from: string; p_to: string };
        Returns: {
          ai_requests: number;
          contact_clicks: number;
          day: string;
          outcomes: number;
          published: number;
          rejected: number;
          searches: number;
          searches_zero: number;
          tg_failed: number;
          tg_sent: number;
          users_new: number;
        }[];
      };
      admin_stats_v2: { Args: { p_from: string; p_to: string }; Returns: Json };
      admin_update_matching: {
        Args: { p_threshold: number; p_weights: Json };
        Returns: number;
      };
      ai_alerts_paid: { Args: Record<PropertyKey, never>; Returns: boolean };
      api_pre_request: { Args: Record<PropertyKey, never>; Returns: undefined };
      application_stage_rank: {
        Args: { s: Database["public"]["Enums"]["application_status"] };
        Returns: number;
      };
      answer_still_looking: { Args: { p_answer: string }; Returns: Json };
      answer_still_looking_for: {
        Args: { p_answer: string; p_profile_id: string };
        Returns: Json;
      };
      apply_payment_internal: {
        Args: { p_payment_id: string };
        Returns: undefined;
      };
      apply_to_vacancy: {
        Args: { p_message?: string; p_vacancy_id: string };
        Returns: string;
      };
      ask_still_looking: { Args: Record<PropertyKey, never>; Returns: number };
      billing_enabled: { Args: Record<PropertyKey, never>; Returns: boolean };
      billing_promo_active: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      billing_promo_until: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      bot_matching_vacancies: {
        Args: { p_limit?: number; p_offset?: number; p_worker_id: string };
        Returns: {
          company_name: string;
          district_name_ru: string;
          district_name_uz: string;
          id: string;
          is_remote: boolean;
          region_name_ru: string;
          region_name_uz: string;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          score: number;
          slug: string;
          title: string;
          total: number;
        }[];
      };
      bulk_set_application_status: {
        Args: {
          p_ids: string[];
          p_note?: string;
          p_status: Database["public"]["Enums"]["application_status"];
        };
        Returns: number;
      };
      can_edit_vacancy: { Args: { p_vacancy_id: string }; Returns: boolean };
      can_view_phone: { Args: { p_owner: string }; Returns: boolean };
      can_view_profile: { Args: { p_profile_id: string }; Returns: boolean };
      can_view_worker: { Args: { p_worker_id: string }; Returns: boolean };
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: boolean;
      };
      claim_listing_image: {
        Args: { p_entity: string; p_entity_id: string; p_model: string; p_owner: string; p_prompt: string };
        Returns: string;
      };
      claim_profession_image: {
        Args: { p_model: string; p_node_id: string; p_prompt: string };
        Returns: boolean;
      };
      claim_profession_image_backfill: {
        Args: { p_model: string; p_node_id: string; p_prompt: string };
        Returns: string;
      };
      claim_profession_image_by: {
        Args: { p_batch?: boolean; p_force?: boolean; p_model: string; p_node_id: string; p_owner: string; p_prompt: string };
        Returns: string;
      };
      click_complete: {
        Args: {
          p_amount: number;
          p_click_trans_id: number;
          p_error: number;
          p_order: string;
          p_prepare_id: number;
        };
        Returns: Json;
      };
      click_prepare: {
        Args: {
          p_amount: number;
          p_click_trans_id: number;
          p_error: number;
          p_order: string;
        };
        Returns: Json;
      };
      compute_match: {
        Args: { p_vacancy_id: string; p_worker_id: string };
        Returns: {
          reasons: Json;
          score: number;
        }[];
      };
      compute_match_v2: {
        Args: { p_vacancy_id: string; p_worker_id: string };
        Returns: Json;
      };
      confirm_match_subscription: {
        Args: { p_profile_id: string; p_role: string };
        Returns: undefined;
      };
      consume_telegram_link_token: {
        Args: {
          p_first_name?: string;
          p_language?: string;
          p_last_name?: string;
          p_telegram_user_id: number;
          p_token_hash: string;
          p_username?: string;
        };
        Returns: Json;
      };
      contact_reveal_allowed: {
        Args: { p_kind: string; p_owner: string; p_target: string };
        Returns: boolean;
      };
      contact_status_for: { Args: { p_owner: string }; Returns: string };
      contact_unlock_paid: { Args: Record<PropertyKey, never>; Returns: boolean };
      contact_unlock_price: { Args: Record<PropertyKey, never>; Returns: number };
      contact_unlock_quote: { Args: { p_worker_id: string }; Returns: Json };
      create_payment:
        | {
            Args: {
              p_purpose: Database["public"]["Enums"]["payment_purpose"];
              p_target_id: string;
            };
            Returns: Json;
          }
        | {
            Args: {
              p_plan: string;
              p_purpose: Database["public"]["Enums"]["payment_purpose"];
              p_target_id: string;
            };
            Returns: Json;
          };
      create_review: {
        Args: {
          p_application_id?: string;
          p_job_offer_id?: string;
          p_rating?: number;
          p_text?: string;
        };
        Returns: string;
      };
      create_telegram_link_token: {
        Args: { p_role?: string; p_token_hash: string };
        Returns: string;
      };
      create_topup: { Args: { p_amount: number }; Returns: Json };
      current_employer_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      current_profile_id: { Args: Record<PropertyKey, never>; Returns: string };
      current_worker_id: { Args: Record<PropertyKey, never>; Returns: string };
      delete_message: { Args: { p_message_id: number }; Returns: undefined };
      demo_privileged: { Args: Record<PropertyKey, never>; Returns: boolean };
      delete_my_listing: {
        Args: { p_id: string; p_kind: string };
        Returns: undefined;
      };
      demo_vacancies_public: {
        Args: {
          p_category?: string;
          p_limit?: number;
          p_offset?: number;
          p_query?: string;
          p_region?: string;
        };
        Returns: {
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          id: string;
          is_remote: boolean;
          lat: number;
          lng: number;
          profession_node_id: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          title_en: string;
          title_ru: string;
          title_uz: string;
          total_count: number;
        }[];
      };
      demo_vacancies_remove: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      demo_vacancies_seed: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      demo_vacancy_public: {
        Args: { p_slug: string };
        Returns: {
          category_icon: string;
          category_name_en: string;
          category_name_ru: string;
          category_name_uz: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          id: string;
          is_remote: boolean;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          title_en: string;
          title_ru: string;
          title_uz: string;
        }[];
      };
      dispatch_app_cron: { Args: { p_path: string }; Returns: number };
      dispatch_profession_images_backfill_cron: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      dispatch_profession_images_cron: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      distance_km: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number };
        Returns: number;
      };
      education_rank: {
        Args: { level: Database["public"]["Enums"]["education_level"] };
        Returns: number;
      };
      employer_can_publish: {
        Args: { p_company: string; p_owner: string };
        Returns: boolean;
      };
      employer_dashboard_stats: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      employer_public_names: {
        Args: { p_profile_ids: string[] };
        Returns: {
          display_name: string;
          profile_id: string;
        }[];
      };
      enqueue_match_job: {
        Args: { p_entity: string; p_id: string; p_reason: string };
        Returns: undefined;
      };
      ensure_employer_verification_request: {
        Args: { p_company: string; p_owner: string };
        Returns: undefined;
      };
      experience_level_months: {
        Args: { level: Database["public"]["Enums"]["experience_level"] };
        Returns: number;
      };
      expire_offers: { Args: Record<PropertyKey, never>; Returns: number };
      expire_vacancies: { Args: Record<PropertyKey, never>; Returns: number };
      expire_worker_listings: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      extend_worker_listing_internal:
        | { Args: { p_worker_id: string }; Returns: string }
        | { Args: { p_days: number; p_worker_id: string }; Returns: string };
      extend_worker_promotion_internal: {
        Args: { p_worker_id: string };
        Returns: string;
      };
      find_duplicate_vacancy: {
        Args: {
          p_company: string;
          p_district: string;
          p_id: string;
          p_owner: string;
          p_region: string;
          p_remote: boolean;
          p_salary_type: Database["public"]["Enums"]["salary_type"];
          p_title: string;
        };
        Returns: string;
      };
      get_contact: {
        Args: { p_profile_id: string };
        Returns: {
          allowed: boolean;
          phone: string;
          phone_verified: boolean;
          telegram_username: string;
        }[];
      };
      get_or_create_conversation: {
        Args: { p_application_id?: string; p_job_offer_id?: string };
        Returns: string;
      };
      has_admin_permission: { Args: { perm: string }; Returns: boolean };
      home_market_counts: { Args: Record<PropertyKey, never>; Returns: Json };
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_allowed_media_url: {
        Args: { p_bucket: string; p_owner: string; p_url: string };
        Returns: boolean;
      };
      is_blocked: { Args: { pid: string }; Returns: boolean };
      is_client_write: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_company_admin: { Args: { p_company_id: string }; Returns: boolean };
      is_company_member: { Args: { p_company_id: string }; Returns: boolean };
      is_conversation_member: {
        Args: { p_conversation_id: string };
        Returns: boolean;
      };
      language_level_rank: {
        Args: { level: Database["public"]["Enums"]["language_level"] };
        Returns: number;
      };
      listing_discount_percent: {
        Args: { p_purpose: Database["public"]["Enums"]["payment_purpose"] };
        Returns: number;
      };
      listing_free_trial: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      listing_price: {
        Args: {
          p_default: number;
          p_key: string;
          p_purpose: Database["public"]["Enums"]["payment_purpose"];
        };
        Returns: number;
      };
      listings_paid: { Args: Record<PropertyKey, never>; Returns: boolean };
      manages_vacancy: { Args: { p_vacancy_id: string }; Returns: boolean };
      mark_conversation_read: {
        Args: { p_conversation_id: string };
        Returns: undefined;
      };
      mark_notifications_read: { Args: { p_ids?: number[] }; Returns: number };
      mark_offer_hired: { Args: { p_offer_id: string }; Returns: undefined };
      mark_offer_viewed: { Args: { p_offer_id: string }; Returns: undefined };
      mark_saved_search_seen: {
        Args: { p_search_id: string };
        Returns: undefined;
      };
      master_category_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          active_count: number;
          category_id: string;
          real_count: number;
        }[];
      };
      master_demo_remove: { Args: Record<PropertyKey, never>; Returns: number };
      master_demo_seed: { Args: Record<PropertyKey, never>; Returns: number };
      master_listing_hit: {
        Args: { p_id: string; p_kind: string };
        Returns: undefined;
      };
      master_listing_is_active: {
        Args: { p_listing_id: string };
        Returns: boolean;
      };
      master_listing_public: {
        Args: { p_slug: string };
        Returns: {
          avatar_url: string;
          category_id: string;
          category_slug: string;
          description: string;
          display_name: string;
          district_id: string;
          experience_years: number;
          id: string;
          is_demo: boolean;
          owner_profile_id: string;
          phone: string;
          phone_public: boolean;
          photos: string[];
          price_from: number;
          price_negotiable: boolean;
          price_to: number;
          published_at: string;
          rating_avg: number;
          rating_count: number;
          region_id: string;
          service_area: string;
          services: string[];
          slug: string;
          title: string;
          views_count: number;
          work_from: string;
          work_to: string;
        }[];
      };
      master_listings_public: {
        Args: {
          p_category?: string;
          p_limit?: number;
          p_min_experience?: number;
          p_offset?: number;
          p_query?: string;
          p_region?: string;
          p_sort?: string;
        };
        Returns: {
          avatar_url: string;
          category_id: string;
          category_slug: string;
          display_name: string;
          district_id: string;
          experience_years: number;
          id: string;
          is_demo: boolean;
          phone_public: boolean;
          photos: string[];
          price_from: number;
          price_negotiable: boolean;
          price_to: number;
          published_at: string;
          rating_avg: number;
          rating_count: number;
          region_id: string;
          service_area: string;
          services: string[];
          slug: string;
          title: string;
          total_count: number;
          work_from: string;
          work_to: string;
        }[];
      };
      master_moderate: {
        Args: { p_action: string; p_id: string; p_reason?: string };
        Returns: Database["public"]["Enums"]["master_listing_status"];
      };
      master_photos_ok: {
        Args: { p_owner: string; p_photos: string[] };
        Returns: boolean;
      };
      master_popular_services: {
        Args: { p_days?: number; p_limit?: number };
        Returns: {
          searches: number;
          service_id: string;
        }[];
      };
      master_privileged: { Args: Record<PropertyKey, never>; Returns: boolean };
      master_request_create: {
        Args: {
          p_client?: string;
          p_listing: string;
          p_message?: string;
          p_name: string;
          p_phone: string;
        };
        Returns: string;
      };
      master_review_add: {
        Args: { p_listing: string; p_rating: number; p_text?: string };
        Returns: string;
      };
      master_reviews_public: {
        Args: { p_limit?: number; p_listing_id: string };
        Returns: {
          author_name: string;
          created_at: string;
          id: string;
          rating: number;
          text: string;
        }[];
      };
      match_explain: {
        Args: { p_vacancy_id: string; p_worker_id: string };
        Returns: Json;
      };
      match_rules_version: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      match_tg_plan: {
        Args: { p_profile_id: string; p_role: string; p_vacancy_id: string };
        Returns: {
          o_next_at: string;
          o_status: string;
        }[];
      };
      match_weights: { Args: Record<PropertyKey, never>; Returns: Json };
      moderation_apply: {
        Args: {
          p_actor?: string;
          p_category: string;
          p_decision: string;
          p_entity: string;
          p_flagged_fields: string[];
          p_id: string;
          p_latency_ms?: number;
          p_model?: string;
          p_notify?: boolean;
          p_reason_code: string;
          p_signals?: string[];
          p_source?: string;
          p_user_message: string;
          p_version: number;
        };
        Returns: string;
      };
      moderation_bump_vacancies: {
        Args: { p_company: string; p_owner: string };
        Returns: undefined;
      };
      moderation_bump_worker: {
        Args: { p_profile_id: string; p_worker_id: string };
        Returns: undefined;
      };
      moderation_claim: {
        Args: { p_limit?: number };
        Returns: {
          o_entity: string;
          o_id: string;
          o_version: number;
        }[];
      };
      moderation_enabled: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      moderation_fail: {
        Args: {
          p_entity: string;
          p_error: string;
          p_id: string;
          p_version: number;
        };
        Returns: undefined;
      };
      moderation_internal: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      moderation_lease: {
        Args: { p_entity: string; p_id: string };
        Returns: number;
      };
      moderation_snapshot: {
        Args: { p_entity: string; p_id: string };
        Returns: Json;
      };
      moderation_try_activate_vacancy: {
        Args: { p_vacancy_id: string };
        Returns: string;
      };
      moderation_try_list_worker: {
        Args: { p_worker_id: string };
        Returns: string;
      };
      my_admin_status: { Args: Record<PropertyKey, never>; Returns: Json };
      my_contact_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_url: string;
          created_at: string;
          id: string;
          name: string;
          person: string;
          requester_profile_id: string;
        }[];
      };
      my_conversations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          application_id: string;
          company_name: string;
          context_title: string;
          id: string;
          job_offer_id: string;
          last_message_at: string;
          last_message_preview: string;
          other_avatar_url: string;
          other_name: string;
          other_profile_id: string;
          unread_count: number;
        }[];
      };
      my_duplicate_vacancy: { Args: { p_vacancy_id: string }; Returns: string };
      my_listings_without_phone: {
        Args: Record<PropertyKey, never>;
        Returns: {
          headline: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          worker_id: string;
        }[];
      };
      my_listing_state: {
        Args: { p_entity: string; p_id: string };
        Returns: Json;
      };
      my_listing_contacts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          contacts: number;
          id: string;
          kind: string;
        }[];
      };
      my_listing_states: {
        Args: Record<PropertyKey, never>;
        Returns: {
          entity: string;
          id: string;
          info: Json;
        }[];
      };
      my_saved_searches: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          id: string;
          label: string;
          new_count: number;
          notify: boolean;
          query_string: string;
        }[];
      };
      my_saved_vacancies: {
        Args: { p_limit?: number };
        Returns: {
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          employer_name: string;
          employer_verified: boolean;
          experience_min_months: number;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_remote: boolean;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          published_at: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          saved_at: string;
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          summary: string;
          title: string;
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      my_saved_workers: {
        Args: { p_limit?: number };
        Returns: {
          about: string;
          avatar_url: string;
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          experience_level: Database["public"]["Enums"]["experience_level"];
          first_name: string;
          headline: string;
          id: string;
          last_active_at: string;
          last_initial: string;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          remote_ok: boolean;
          salary_expected: number;
          saved_at: string;
        }[];
      };
      my_wallet: { Args: Record<PropertyKey, never>; Returns: Json };
      normalize_search_text: { Args: { p: string }; Returns: string };
      notification_open: { Args: { p_token: string }; Returns: string };
      notify: {
        Args: {
          p_link?: string;
          p_payload: Json;
          p_profile_id: string;
          p_type: Database["public"]["Enums"]["notification_type"];
        };
        Returns: undefined;
      };
      notify_expiring_vacancies: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      notify_matching_workers: {
        Args: { p_min_score?: number; p_vacancy_id: string };
        Returns: number;
      };
      open_contact_chat: { Args: { p_other: string }; Returns: string };
      payme_cancel: {
        Args: { p_reason: number; p_txn: string };
        Returns: Json;
      };
      payme_check: { Args: { p_txn: string }; Returns: Json };
      payme_check_perform: {
        Args: { p_amount: number; p_order: string };
        Returns: Json;
      };
      payme_create: {
        Args: {
          p_amount: number;
          p_order: string;
          p_time: number;
          p_txn: string;
        };
        Returns: Json;
      };
      payme_error: {
        Args: {
          p_code: number;
          p_data?: string;
          p_en: string;
          p_ru: string;
          p_uz: string;
        };
        Returns: Json;
      };
      payme_perform: { Args: { p_txn: string }; Returns: Json };
      payme_statement: {
        Args: { p_from: number; p_to: number };
        Returns: Json;
      };
      payme_validate_order: {
        Args: { p_amount: number; p_order: string };
        Returns: Json;
      };
      prepare_account_deletion: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      preview_telegram_link_token: {
        Args: { p_telegram_user_id: number; p_token_hash: string };
        Returns: Json;
      };
      process_match_job: { Args: { p_job_id: number }; Returns: Json };
      process_match_jobs: { Args: { p_limit?: number }; Returns: number };
      profession_direction_counts: {
        Args: { p_category_id: string; p_parent_id?: string };
        Returns: {
          has_children: boolean;
          icon: string;
          id: string;
          kind: string;
          name_en: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order: number;
          vacancies: number;
        }[];
      };
      profession_direction_worker_counts: {
        Args: { p_category_id: string; p_parent_id?: string };
        Returns: {
          has_children: boolean;
          icon: string;
          id: string;
          kind: string;
          name_en: string;
          name_ru: string;
          name_uz: string;
          slug: string;
          sort_order: number;
          workers: number;
        }[];
      };
      profession_images_backfill_candidates: {
        Args: { p_limit?: number };
        Returns: { node_id: string }[];
      };
      profession_node_trail: {
        Args: { p_node_id: string };
        Returns: {
          depth: number;
          id: string;
          name_en: string;
          name_ru: string;
          name_uz: string;
          selectable: boolean;
        }[];
      };
      profession_relation: {
        Args: { p_vacancy_path: string[]; p_worker_path: string[] };
        Returns: number;
      };
      profession_subtree: { Args: { p_node_id: string }; Returns: string[] };
      profile_display_name: { Args: { p_profile: string }; Returns: string };
      profile_rating: {
        Args: { p_profile_id: string };
        Returns: {
          avg_rating: number;
          reviews_count: number;
        }[];
      };
      promote_worker: { Args: Record<PropertyKey, never>; Returns: string };
      public_companies: {
        Args: {
          p_limit?: number;
          p_offset?: number;
          p_query?: string;
          p_region_id?: string;
        };
        Returns: {
          about: string;
          active_jobs: number;
          id: string;
          industry_category_id: string;
          is_government: boolean;
          logo_url: string;
          name: string;
          region_id: string;
          slug: string;
          total_count: number;
          verified: boolean;
        }[];
      };
      public_tariffs: { Args: Record<PropertyKey, never>; Returns: Json };
      publish_vacancy: {
        Args: { p_vacancy_id: string };
        Returns: Database["public"]["Enums"]["vacancy_status"];
      };
      purge_analytics: { Args: Record<PropertyKey, never>; Returns: undefined };
      purge_contact_reveals: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      purge_old_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      purge_search_logs: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      recommended_vacancies: {
        Args: { p_limit?: number };
        Returns: {
          reasons: Json;
          score: number;
          vacancy_id: string;
        }[];
      };
      recommended_workers: {
        Args: { p_limit?: number; p_vacancy_id: string };
        Returns: {
          reasons: Json;
          score: number;
          worker_id: string;
        }[];
      };
      record_vacancy_view: {
        Args: { p_vacancy_id: string };
        Returns: undefined;
      };
      record_worker_view: { Args: { p_worker_id: string }; Returns: undefined };
      refresh_matches_for_vacancy: {
        Args: { p_vacancy_id: string };
        Returns: number;
      };
      refresh_matches_for_worker: {
        Args: { p_worker_id: string };
        Returns: number;
      };
      refresh_worker_completeness: {
        Args: { p_worker_id: string };
        Returns: number;
      };
      request_contact: { Args: { p_owner: string }; Returns: string };
      request_moderation_appeal: {
        Args: { p_entity: string; p_id: string; p_note?: string };
        Returns: undefined;
      };
      request_vacancy_moderation: {
        Args: { p_vacancy_id: string };
        Returns: undefined;
      };
      respond_contact_request: {
        Args: { p_approve: boolean; p_request_id: string };
        Returns: Database["public"]["Enums"]["contact_request_status"];
      };
      respond_offer: {
        Args: { p_accept: boolean; p_offer_id: string };
        Returns: undefined;
      };
      run_saved_search_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      salary_insight: {
        Args: {
          p_region_id?: string;
          p_salary_type?: Database["public"]["Enums"]["salary_type"];
          p_subcategory_id: string;
        };
        Returns: {
          p25: number;
          p50: number;
          p75: number;
          sample_size: number;
        }[];
      };
      salary_monthly_equivalent: {
        Args: {
          p_amount: number;
          p_type: Database["public"]["Enums"]["salary_type"];
        };
        Returns: number;
      };
      save_simple_vacancy: { Args: { p: Json }; Returns: Json };
      save_simple_worker_listing: { Args: { p: Json }; Returns: Json };
      saved_search_new_count: {
        Args: { p_search_id: string; p_since: string };
        Returns: number;
      };
      schedule_interview: {
        Args: {
          p_application_id: string;
          p_at: string;
          p_note?: string;
          p_place?: string;
        };
        Returns: undefined;
      };
      search_profession_nodes: {
        Args: { p_category_id?: string; p_limit?: number; p_query: string };
        Returns: {
          category_id: string;
          depth: number;
          has_children: boolean;
          icon: string;
          id: string;
          name_en: string;
          name_ru: string;
          name_uz: string;
          parent_id: string;
          score: number;
          selectable: boolean;
          slug: string;
          trail: Json;
        }[];
      };
      search_vacancies: {
        Args: {
          p_benefits?: string[];
          p_category_id?: string;
          p_company_id?: string;
          p_district_ids?: string[];
          p_employment_types?: Database["public"]["Enums"]["employment_type"][];
          p_experience_max_months?: number;
          p_government_only?: boolean;
          p_is_remote?: boolean;
          p_limit?: number;
          p_no_experience?: boolean;
          p_offset?: number;
          p_opportunity_types?: Database["public"]["Enums"]["opportunity_type"][];
          p_query?: string;
          p_region_id?: string;
          p_salary_min?: number;
          p_schedules?: Database["public"]["Enums"]["work_schedule"][];
          p_sort?: string;
          p_start_today?: boolean;
          p_student_friendly?: boolean;
          p_subcategory_id?: string;
          p_verified_only?: boolean;
          p_work_format?: Database["public"]["Enums"]["work_format"];
        };
        Returns: {
          applications_count: number;
          benefits: string[];
          category_id: string;
          category_slug: string;
          company_id: string;
          company_logo_url: string;
          company_name: string;
          company_verified: boolean;
          district_id: string;
          district_name_ru: string;
          district_name_uz: string;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          expires_at: string;
          has_applied: boolean;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_paid: boolean;
          is_remote: boolean;
          is_saved: boolean;
          match_reasons: Json;
          match_score: number;
          opportunity_type: Database["public"]["Enums"]["opportunity_type"];
          published_at: string;
          region_id: string;
          region_name_ru: string;
          region_name_uz: string;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          student_friendly: boolean;
          title: string;
          total_count: number;
          views_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      search_vacancies_v2: {
        Args: {
          p_benefits?: string[];
          p_category_id?: string;
          p_company_id?: string;
          p_district_ids?: string[];
          p_employment_types?: Database["public"]["Enums"]["employment_type"][];
          p_experience_max_months?: number;
          p_government_only?: boolean;
          p_is_remote?: boolean;
          p_limit?: number;
          p_no_experience?: boolean;
          p_offset?: number;
          p_opportunity_types?: Database["public"]["Enums"]["opportunity_type"][];
          p_profession_node_id?: string;
          p_query?: string;
          p_region_id?: string;
          p_salary_min?: number;
          p_schedules?: Database["public"]["Enums"]["work_schedule"][];
          p_sort?: string;
          p_start_today?: boolean;
          p_student_friendly?: boolean;
          p_subcategory_id?: string;
          p_verified_only?: boolean;
          p_work_format?: Database["public"]["Enums"]["work_format"];
        };
        Returns: {
          applications_count: number;
          benefits: string[];
          category_id: string;
          category_slug: string;
          company_id: string;
          company_logo_url: string;
          company_name: string;
          company_verified: boolean;
          district_id: string;
          district_name_ru: string;
          district_name_uz: string;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          expires_at: string;
          has_applied: boolean;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_paid: boolean;
          is_remote: boolean;
          is_saved: boolean;
          match_reasons: Json;
          match_score: number;
          opportunity_type: Database["public"]["Enums"]["opportunity_type"];
          published_at: string;
          region_id: string;
          region_name_ru: string;
          region_name_uz: string;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          student_friendly: boolean;
          title: string;
          total_count: number;
          views_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      search_vacancies_v3: {
        Args: {
          p_benefits?: string[];
          p_category_id?: string;
          p_company_id?: string;
          p_district_ids?: string[];
          p_education?: Database["public"]["Enums"]["education_level"];
          p_employment_types?: Database["public"]["Enums"]["employment_type"][];
          p_experience_max_months?: number;
          p_government_only?: boolean;
          p_is_remote?: boolean;
          p_limit?: number;
          p_no_experience?: boolean;
          p_offset?: number;
          p_opportunity_types?: Database["public"]["Enums"]["opportunity_type"][];
          p_profession_node_id?: string;
          p_query?: string;
          p_region_id?: string;
          p_salary_max?: number;
          p_salary_min?: number;
          p_schedules?: Database["public"]["Enums"]["work_schedule"][];
          p_sort?: string;
          p_start_today?: boolean;
          p_student_friendly?: boolean;
          p_subcategory_id?: string;
          p_verified_only?: boolean;
          p_work_format?: Database["public"]["Enums"]["work_format"];
        };
        Returns: {
          applications_count: number;
          benefits: string[];
          category_id: string;
          category_slug: string;
          company_id: string;
          company_logo_url: string;
          company_name: string;
          company_verified: boolean;
          district_id: string;
          district_name_ru: string;
          district_name_uz: string;
          employment_type: Database["public"]["Enums"]["employment_type"];
          experience_min_months: number;
          expires_at: string;
          has_applied: boolean;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_paid: boolean;
          is_remote: boolean;
          is_saved: boolean;
          match_reasons: Json;
          match_score: number;
          opportunity_type: Database["public"]["Enums"]["opportunity_type"];
          published_at: string;
          region_id: string;
          region_name_ru: string;
          region_name_uz: string;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          student_friendly: boolean;
          title: string;
          total_count: number;
          views_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      search_workers: {
        Args: {
          p_availability?: Database["public"]["Enums"]["availability"][];
          p_category_id?: string;
          p_district_ids?: string[];
          p_education_min?: Database["public"]["Enums"]["education_level"];
          p_employment_types?: Database["public"]["Enums"]["employment_type"][];
          p_experience_min_months?: number;
          p_gender?: Database["public"]["Enums"]["gender"];
          p_has_portfolio?: boolean;
          p_language_codes?: string[];
          p_lat?: number;
          p_limit?: number;
          p_lng?: number;
          p_max_distance_km?: number;
          p_offset?: number;
          p_query?: string;
          p_region_id?: string;
          p_remote?: boolean;
          p_salary_max?: number;
          p_schedules?: Database["public"]["Enums"]["work_schedule"][];
          p_skill_ids?: string[];
          p_sort?: string;
          p_statuses?: Database["public"]["Enums"]["worker_status"][];
          p_subcategory_id?: string;
          p_vacancy_id?: string;
          p_verified_only?: boolean;
          p_work_format?: Database["public"]["Enums"]["work_format"];
        };
        Returns: {
          availability: Database["public"]["Enums"]["availability"];
          avatar_url: string;
          category_id: string;
          category_name_ru: string;
          category_name_uz: string;
          completeness: number;
          distance_km: number;
          district_name_ru: string;
          district_name_uz: string;
          employment_types: Database["public"]["Enums"]["employment_type"][];
          experience_level: Database["public"]["Enums"]["experience_level"];
          first_name: string;
          has_portfolio: boolean;
          headline: string;
          id: string;
          is_saved: boolean;
          languages: Json;
          last_active_at: string;
          last_initial: string;
          match_reasons: Json;
          match_score: number;
          phone_verified: boolean;
          profile_id: string;
          region_name_ru: string;
          region_name_uz: string;
          remote_preference: Database["public"]["Enums"]["remote_preference"];
          salary_expected: number;
          salary_min: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedules: Database["public"]["Enums"]["work_schedule"][];
          skills: Json;
          status: Database["public"]["Enums"]["worker_status"];
          subcategory_name_ru: string;
          subcategory_name_uz: string;
          total_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
        }[];
      };
      search_workers_v2: {
        Args: {
          p_availability?: Database["public"]["Enums"]["availability"][];
          p_category_id?: string;
          p_district_ids?: string[];
          p_education_min?: Database["public"]["Enums"]["education_level"];
          p_employment_types?: Database["public"]["Enums"]["employment_type"][];
          p_experience_min_months?: number;
          p_gender?: Database["public"]["Enums"]["gender"];
          p_has_portfolio?: boolean;
          p_language_codes?: string[];
          p_lat?: number;
          p_limit?: number;
          p_lng?: number;
          p_max_distance_km?: number;
          p_offset?: number;
          p_profession_node_id?: string;
          p_query?: string;
          p_region_id?: string;
          p_remote?: boolean;
          p_salary_max?: number;
          p_schedules?: Database["public"]["Enums"]["work_schedule"][];
          p_skill_ids?: string[];
          p_sort?: string;
          p_statuses?: Database["public"]["Enums"]["worker_status"][];
          p_subcategory_id?: string;
          p_vacancy_id?: string;
          p_verified_only?: boolean;
          p_work_format?: Database["public"]["Enums"]["work_format"];
        };
        Returns: {
          availability: Database["public"]["Enums"]["availability"];
          avatar_url: string;
          category_id: string;
          category_name_ru: string;
          category_name_uz: string;
          completeness: number;
          distance_km: number;
          district_name_ru: string;
          district_name_uz: string;
          employment_types: Database["public"]["Enums"]["employment_type"][];
          experience_level: Database["public"]["Enums"]["experience_level"];
          first_name: string;
          has_portfolio: boolean;
          headline: string;
          id: string;
          is_saved: boolean;
          languages: Json;
          last_active_at: string;
          last_initial: string;
          match_reasons: Json;
          match_score: number;
          phone_verified: boolean;
          profile_id: string;
          region_name_ru: string;
          region_name_uz: string;
          remote_preference: Database["public"]["Enums"]["remote_preference"];
          salary_expected: number;
          salary_min: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedules: Database["public"]["Enums"]["work_schedule"][];
          skills: Json;
          status: Database["public"]["Enums"]["worker_status"];
          subcategory_name_ru: string;
          subcategory_name_uz: string;
          total_count: number;
          work_format: Database["public"]["Enums"]["work_format"];
        }[];
      };
      security_account_restricted: {
        Args: { p_profile_id: string };
        Returns: boolean;
      };
      security_active_restriction: {
        Args: { p_scope: string; p_subject: string };
        Returns: Json;
      };
      security_alert_admins: { Args: { p_event_id: string }; Returns: number };
      security_hit: {
        Args: { p_key: string; p_window_seconds: number };
        Returns: number;
      };
      security_log_event: {
        Args: {
          p_action_taken?: string;
          p_actor_id?: string;
          p_details?: Json;
          p_event_type: string;
          p_reason_code: string;
          p_request_id?: string;
          p_route?: string;
          p_rule_version?: string;
          p_session_ref?: string;
          p_severity: string;
          p_subject_hash?: string;
        };
        Returns: string;
      };
      security_maintenance: { Args: Record<PropertyKey, never>; Returns: Json };
      security_restrict: {
        Args: {
          p_enforce?: boolean;
          p_event_id?: string;
          p_reason_code: string;
          p_rule_version: string;
          p_scope: string;
          p_state: string;
          p_subject: string;
          p_ttl_seconds: number;
        };
        Returns: Json;
      };
      security_revoke_sessions: {
        Args: {
          p_profile_id: string;
          p_reason_code: string;
          p_request_id?: string;
        };
        Returns: Json;
      };
      security_revoke_sessions_internal: {
        Args: { p_profile_id: string };
        Returns: number;
      };
      send_message: {
        Args: {
          p_attachment_meta?: Json;
          p_attachment_path?: string;
          p_body?: string;
          p_conversation_id: string;
          p_lat?: number;
          p_lng?: number;
          p_type?: Database["public"]["Enums"]["message_type"];
        };
        Returns: number;
      };
      send_offer: {
        Args: {
          p_message?: string;
          p_salary_from?: number;
          p_salary_to?: number;
          p_title?: string;
          p_vacancy_id?: string;
          p_worker_id: string;
        };
        Returns: string;
      };
      set_application_status: {
        Args: {
          p_application_id: string;
          p_note?: string;
          p_status: Database["public"]["Enums"]["application_status"];
        };
        Returns: undefined;
      };
      set_conversation_block: {
        Args: { p_blocked: boolean; p_conversation_id: string };
        Returns: undefined;
      };
      set_match_subscription: {
        Args: {
          p_enabled: boolean;
          p_mode?: string;
          p_profession_node_id?: string;
          p_region_id?: string;
          p_role: string;
          p_salary_min?: number;
          p_schedules?: Database["public"]["Enums"]["work_schedule"][];
          p_vacancy_ids?: string[];
        };
        Returns: Json;
      };
      set_my_interests: { Args: { p_category_ids: string[] }; Returns: number };
      set_vacancy_status: {
        Args: {
          p_status: Database["public"]["Enums"]["vacancy_status"];
          p_vacancy_id: string;
        };
        Returns: undefined;
      };
      setting_bool: {
        Args: { p_default: boolean; p_key: string };
        Returns: boolean;
      };
      setting_int: {
        Args: { p_default: number; p_key: string };
        Returns: number;
      };
      similar_vacancies: {
        Args: { p_vacancy_id: string };
        Returns: {
          created_at: string;
          id: string;
          similarity: number;
          status: Database["public"]["Enums"]["vacancy_status"];
          title: string;
        }[];
      };
      simple_listing_features: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      simple_search_vacancies: {
        Args: {
          p_district_id?: string;
          p_limit?: number;
          p_no_experience?: boolean;
          p_offset?: number;
          p_profession_node_id?: string;
          p_region_id?: string;
          p_remote?: boolean;
          p_salary_min?: number;
          p_schedule?: Database["public"]["Enums"]["work_schedule"];
        };
        Returns: {
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          employer_name: string;
          employer_verified: boolean;
          experience_min_months: number;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_remote: boolean;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          published_at: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          summary: string;
          title: string;
          total_count: number;
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      simple_search_vacancies_v2: {
        Args: {
          p_district_id?: string;
          p_limit?: number;
          p_no_experience?: boolean;
          p_offset?: number;
          p_profession_node_id?: string;
          p_region_id?: string;
          p_remote?: boolean;
          p_salary_min?: number;
          p_salary_type?: Database["public"]["Enums"]["salary_type"];
          p_schedule?: Database["public"]["Enums"]["work_schedule"];
        };
        Returns: {
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          employer_name: string;
          employer_verified: boolean;
          experience_min_months: number;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_remote: boolean;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          published_at: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          summary: string;
          title: string;
          total_count: number;
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      simple_search_vacancies_v3: {
        Args: {
          p_district_id?: string;
          p_employer_type?: Database["public"]["Enums"]["employer_type"];
          p_featured?: boolean;
          p_limit?: number;
          p_mass?: boolean;
          p_no_experience?: boolean;
          p_offset?: number;
          p_profession_node_id?: string;
          p_region_id?: string;
          p_remote?: boolean;
          p_salary_min?: number;
          p_salary_type?: Database["public"]["Enums"]["salary_type"];
          p_schedule?: Database["public"]["Enums"]["work_schedule"];
        };
        Returns: {
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          employer_name: string;
          employer_verified: boolean;
          experience_min_months: number;
          id: string;
          is_featured: boolean;
          is_government: boolean;
          is_remote: boolean;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          published_at: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          salary_from: number;
          salary_negotiable: boolean;
          salary_to: number;
          salary_type: Database["public"]["Enums"]["salary_type"];
          schedule: Database["public"]["Enums"]["work_schedule"];
          slug: string;
          summary: string;
          title: string;
          total_count: number;
          work_time_from: string;
          work_time_to: string;
        }[];
      };
      simple_search_workers: {
        Args: {
          p_district_id?: string;
          p_experienced?: boolean;
          p_limit?: number;
          p_offset?: number;
          p_profession_node_id?: string;
          p_region_id?: string;
          p_remote?: boolean;
        };
        Returns: {
          about: string;
          avatar_url: string;
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          experience_level: Database["public"]["Enums"]["experience_level"];
          first_name: string;
          headline: string;
          id: string;
          is_promoted: boolean;
          last_active_at: string;
          last_initial: string;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          remote_ok: boolean;
          salary_expected: number;
          total_count: number;
        }[];
      };
      simple_search_workers_v2: {
        Args: {
          p_daily?: boolean;
          p_district_id?: string;
          p_experienced?: boolean;
          p_limit?: number;
          p_offset?: number;
          p_profession_node_id?: string;
          p_region_id?: string;
          p_remote?: boolean;
        };
        Returns: {
          about: string;
          avatar_url: string;
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          experience_level: Database["public"]["Enums"]["experience_level"];
          first_name: string;
          headline: string;
          id: string;
          is_promoted: boolean;
          last_active_at: string;
          last_initial: string;
          phone: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          region_wide: boolean;
          remote_ok: boolean;
          salary_expected: number;
          total_count: number;
        }[];
      };
      simple_vacancy_phone: { Args: { p_vacancy_id: string }; Returns: string };
      simple_worker_listing: {
        Args: { p_id: string; p_phone?: boolean };
        Returns: {
          about: string;
          avatar_url: string;
          category_icon: string;
          category_slug: string;
          district_name_en: string;
          district_name_oz: string;
          district_name_ru: string;
          district_name_uz: string;
          experience_level: Database["public"]["Enums"]["experience_level"];
          first_name: string;
          headline: string;
          id: string;
          is_listed: boolean;
          is_owner: boolean;
          last_active_at: string;
          last_initial: string;
          phone: string;
          phone2: string;
          profession_name_en: string;
          profession_name_ru: string;
          profession_name_uz: string;
          profession_node_id: string;
          region_name_en: string;
          region_name_oz: string;
          region_name_ru: string;
          region_name_uz: string;
          remote_ok: boolean;
          salary_expected: number;
          schedules: Database["public"]["Enums"]["work_schedule"][];
          unlocked: boolean;
        }[];
      };
      slugify: { Args: { input: string }; Returns: string };
      slug_translit: { Args: { input: string }; Returns: string };
      vacancy_slug_redirect: { Args: { p_slug: string }; Returns: string | null };
      company_slug_redirect: { Args: { p_slug: string }; Returns: string | null };
      master_search: {
        Args: {
          p_category?: string;
          p_district?: string;
          p_limit?: number;
          p_min_experience?: number;
          p_min_rating?: number;
          p_offset?: number;
          p_price_max?: number;
          p_query?: string;
          p_region?: string;
          p_sort?: string;
          p_terms?: string[];
        };
        Returns: {
          avatar_url: string;
          category_id: string;
          category_slug: string;
          display_name: string;
          district_id: string;
          experience_years: number;
          id: string;
          is_demo: boolean;
          licensed: boolean;
          phone_public: boolean;
          photos: string[];
          price_from: number;
          price_negotiable: boolean;
          price_to: number;
          published_at: string;
          rating_avg: number;
          rating_count: number;
          region_id: string;
          score: number;
          service_area: string;
          services: string[];
          slug: string;
          title: string;
          total_count: number;
          work_from: string;
          work_to: string;
        }[];
      };
      master_search_log_correct: {
        Args: { p_category?: string; p_log: number; p_service?: string };
        Returns: undefined;
      };
      master_slug_redirect: { Args: { p_slug: string }; Returns: string | null };
      stale_raw_media: {
        Args: { p_limit?: number };
        Returns: {
          bucket_id: string;
          name: string;
        }[];
      };
      stale_raw_vacancy_photos: {
        Args: { p_limit?: number };
        Returns: {
          bucket_id: string;
          name: string;
        }[];
      };
      submit_employer_verification: {
        Args: {
          p_document_paths?: string[];
          p_identity_number?: string;
          p_note?: string;
        };
        Returns: undefined;
      };
      submit_report: {
        Args: {
          p_details?: string;
          p_reason: Database["public"]["Enums"]["report_reason"];
          p_target_id: string;
          p_target_type: Database["public"]["Enums"]["report_target"];
        };
        Returns: string;
      };
      tariff_of: { Args: { p_kind: string; p_plan: string }; Returns: Json };
      tariff_price: {
        Args: {
          p_plan: string;
          p_purpose: Database["public"]["Enums"]["payment_purpose"];
        };
        Returns: number;
      };
      tariff_tiers: {
        Args: { p_purpose: Database["public"]["Enums"]["payment_purpose"] };
        Returns: Json;
      };
      tariffs_enabled: { Args: Record<PropertyKey, never>; Returns: boolean };
      telegram_auth_lookup: {
        Args: { p_telegram_user_id: number };
        Returns: Json;
      };
      telegram_blocked: { Args: { p_profile_id: string }; Returns: undefined };
      telegram_outbox_claim: {
        Args: { p_limit?: number };
        Returns: {
          created_at: string;
          dedupe_key: string | null;
          id: number;
          link: string | null;
          open_token: string;
          opened_at: string | null;
          payload: NonNullable<Json>;
          profile_id: string;
          push_sent_at: string | null;
          read_at: string | null;
          telegram_sent_at: string | null;
          tg_attempts: number;
          tg_error: string | null;
          tg_next_at: string;
          tg_status: string;
          type: Database["public"]["Enums"]["notification_type"];
        }[];
        SetofOptions: {
          from: "*";
          to: "notifications";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      telegram_update_failed: {
        Args: { p_error: string; p_update_id: number };
        Returns: boolean;
      };
      telegram_update_first_seen: {
        Args: { p_update_id: number };
        Returns: boolean;
      };
      touch_last_seen: { Args: Record<PropertyKey, never>; Returns: undefined };
      unlock_worker_contact: { Args: { p_worker_id: string }; Returns: Json };
      unread_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          applications: number;
          messages: number;
          notifications: number;
          offers: number;
        }[];
      };
      claim_guest_listings: { Args: { p_guest: string; p_owner: string }; Returns: Json };
      gov_vacancy_phones_public: { Args: { p_id: number }; Returns: string[] | null };
      search_gov_vacancies: {
        Args: { p_node_id?: string | null; p_text?: string | null; p_region_id?: string | null; p_district_id?: string | null; p_limit?: number; p_offset?: number; p_salary_min?: number | null };
        Returns: {
          id: number;
          external_id: number;
          title: string;
          title_ru: string | null;
          title_orig: string;
          company: string;
          region_id: string | null;
          district_id: string | null;
          salary: number | null;
          slots: number;
          date_start: string | null;
          total: number;
          source: string;
        }[];
      };
      telegram_web_login_create: { Args: { p_token_hash: string; p_browser_hash: string; p_user_agent: string | null; p_next_path?: string | null }; Returns: string };
      telegram_web_login_preview: { Args: { p_token_hash: string }; Returns: { id: string | null; status: string; user_agent: string | null }[] };
      telegram_web_login_confirm: { Args: { p_id: string; p_telegram_user_id: number; p_profile_id: string }; Returns: string };
      telegram_web_login_consume: { Args: { p_id: string; p_browser_hash: string }; Returns: { status: string; profile_id: string | null; telegram_user_id: number | null }[] };
      listing_phones_public: { Args: { p_kind: string; p_id: string }; Returns: { phone: string; phone2: string | null }[] };
      uz_fold: { Args: { t: string }; Returns: string };
      vacancy_employer_kind: {
        Args: {
          p_company_id: string;
          p_employer_type: Database["public"]["Enums"]["employer_type"];
          p_is_government: boolean;
        };
        Returns: Database["public"]["Enums"]["employer_type"];
      };
      vacancy_managers: { Args: { p_vacancy_id: string }; Returns: string[] };
      vacancy_public_stub: { Args: { p_slug: string }; Returns: Json };
      vacancy_publish_mode: { Args: { p_vacancy_id: string }; Returns: string };
      vacancy_publish_quote: { Args: { p_vacancy_id: string }; Returns: Json };
      vacancy_risk_flags: {
        Args: { p_description: string; p_title: string };
        Returns: string[];
      };
      vacancy_section_counts: {
        Args: { p_district_id?: string; p_region_id?: string };
        Returns: {
          company: number;
          daily: number;
          entrepreneur: number;
          featured: number;
          government: number;
          mass: number;
          no_experience: number;
          person: number;
          remote: number;
          today: number;
          total: number;
        }[];
      };
      vacancy_title_key: { Args: { p_title: string }; Returns: string };
      wallet_enabled: { Args: Record<PropertyKey, never>; Returns: boolean };
      wallet_pay:
        | {
            Args: {
              p_purpose: Database["public"]["Enums"]["payment_purpose"];
              p_target_id: string | null;
            };
            Returns: Json;
          }
        | {
            Args: {
              p_plan: string;
              p_purpose: Database["public"]["Enums"]["payment_purpose"];
              p_target_id: string;
            };
            Returns: Json;
          };
      withdraw_offer: { Args: { p_offer_id: string }; Returns: undefined };
      worker_access_ok: { Args: { p_worker_id: string }; Returns: boolean };
      worker_completeness: {
        Args: { p_worker_id: string };
        Returns: {
          score: number;
          suggestions: string[];
        }[];
      };
      worker_dashboard_stats: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      worker_listings_paid: { Args: Record<PropertyKey, never>; Returns: boolean };
      worker_listing_quote: { Args: Record<PropertyKey, never>; Returns: Json };
      worker_promotion_mode: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      worker_promotion_quote: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      worker_related_to_vacancy: {
        Args: { p_vacancy_id: string };
        Returns: boolean;
      };
      worker_section_counts: {
        Args: { p_district_id?: string; p_region_id?: string };
        Returns: {
          daily: number;
          experienced: number;
          remote: number;
          total: number;
        }[];
      };
      write_audit: {
        Args: {
          p_action: string;
          p_after?: Json;
          p_before?: Json;
          p_target_id: string;
          p_target_type: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      admin_role: "super_admin" | "admin" | "moderator" | "support" | "analyst";
      app_locale: "uz" | "oz" | "ru" | "en";
      app_role: "worker" | "employer";
      application_status:
        | "sent"
        | "viewed"
        | "shortlisted"
        | "interview"
        | "offered"
        | "hired"
        | "rejected"
        | "withdrawn";
      availability:
        "today" | "tomorrow" | "within_3_days" | "within_week" | "negotiable";
      company_member_role: "owner" | "admin" | "recruiter" | "viewer";
      company_size: "1_10" | "11_50" | "51_200" | "201_500" | "500_plus";
      contact_request_status: "pending" | "approved" | "declined";
      device_platform: "web" | "android" | "ios";
      education_level:
        "secondary" | "vocational" | "incomplete_higher" | "higher" | "master";
      employer_type:
        | "company"
        | "individual_entrepreneur"
        | "person"
        | "government"
        | "self_employed"
        | "other";
      employment_type:
        | "permanent"
        | "temporary"
        | "part_time"
        | "full_time"
        | "shift"
        | "remote"
        | "freelance"
        | "internship";
      experience_level:
        "none" | "lt_6m" | "6_12m" | "1_2y" | "2_3y" | "3_5y" | "5y_plus";
      gender: "male" | "female";
      language_level: "a1" | "a2" | "b1" | "b2" | "c1" | "c2" | "native";
      master_listing_status:
        "draft" | "pending_review" | "active" | "hidden" | "rejected";
      master_request_status: "new" | "seen" | "done";
      message_type:
        "text" | "image" | "document" | "location" | "voice" | "system";
      notification_type:
        | "application_received"
        | "application_status"
        | "offer_received"
        | "offer_response"
        | "new_message"
        | "interview_invite"
        | "vacancy_expiring"
        | "new_matching_vacancy"
        | "new_matching_worker"
        | "verification_result"
        | "review_received"
        | "system";
      offer_status:
        "sent" | "viewed" | "accepted" | "declined" | "expired" | "withdrawn";
      opportunity_type:
        | "job"
        | "fixed_term"
        | "one_time"
        | "seasonal"
        | "internship"
        | "practice"
        | "apprenticeship";
      payment_provider: "payme" | "click" | "wallet";
      payment_purpose:
        | "vacancy_publish"
        | "worker_promotion"
        | "ai_alerts"
        | "worker_listing"
        | "wallet_topup"
        | "contact_unlock";
      payment_status: "pending" | "paid" | "cancelled" | "failed";
      phone_visibility: "nobody" | "applicants" | "on_request" | "everyone";
      portfolio_type: "image" | "video" | "pdf" | "document" | "link";
      remote_preference: "yes" | "no" | "any";
      report_reason:
        | "fraud"
        | "fake_vacancy"
        | "asked_money"
        | "wrong_info"
        | "spam"
        | "abuse"
        | "other";
      report_status: "open" | "in_review" | "resolved" | "dismissed";
      report_target: "profile" | "vacancy" | "company" | "message" | "review" | "ai_content";
      review_status: "pending" | "approved" | "rejected";
      salary_type: "monthly" | "daily" | "hourly" | "piecework" | "negotiable";
      service_frequency: "daily" | "weekly" | "monthly" | "few_per_year" | "once" | "on_demand";
      skill_level: "beginner" | "intermediate" | "good" | "professional";
      vacancy_status:
        | "draft"
        | "pending_review"
        | "active"
        | "paused"
        | "closed"
        | "expired"
        | "hidden"
        | "rejected";
      verification_status:
        "unverified" | "pending" | "verified" | "rejected" | "suspended";
      verification_type:
        | "phone"
        | "telegram"
        | "identity"
        | "education"
        | "company"
        | "tin"
        | "documents";
      work_format: "official" | "unofficial" | "any";
      work_schedule:
        "5_2" | "6_1" | "2_2" | "shift" | "flexible" | "negotiable";
      worker_status: "active" | "open" | "not_looking";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      admin_role: ["super_admin", "admin", "moderator", "support", "analyst"],
      app_locale: ["uz", "oz", "ru", "en"],
      app_role: ["worker", "employer"],
      application_status: [
        "sent",
        "viewed",
        "shortlisted",
        "interview",
        "offered",
        "hired",
        "rejected",
        "withdrawn",
      ],
      availability: [
        "today",
        "tomorrow",
        "within_3_days",
        "within_week",
        "negotiable",
      ],
      company_member_role: ["owner", "admin", "recruiter", "viewer"],
      company_size: ["1_10", "11_50", "51_200", "201_500", "500_plus"],
      contact_request_status: ["pending", "approved", "declined"],
      device_platform: ["web", "android", "ios"],
      education_level: [
        "secondary",
        "vocational",
        "incomplete_higher",
        "higher",
        "master",
      ],
      employer_type: [
        "company",
        "individual_entrepreneur",
        "person",
        "government",
        "self_employed",
        "other",
      ],
      employment_type: [
        "permanent",
        "temporary",
        "part_time",
        "full_time",
        "shift",
        "remote",
        "freelance",
        "internship",
      ],
      experience_level: [
        "none",
        "lt_6m",
        "6_12m",
        "1_2y",
        "2_3y",
        "3_5y",
        "5y_plus",
      ],
      gender: ["male", "female"],
      language_level: ["a1", "a2", "b1", "b2", "c1", "c2", "native"],
      master_listing_status: [
        "draft",
        "pending_review",
        "active",
        "hidden",
        "rejected",
      ],
      master_request_status: ["new", "seen", "done"],
      message_type: [
        "text",
        "image",
        "document",
        "location",
        "voice",
        "system",
      ],
      notification_type: [
        "application_received",
        "application_status",
        "offer_received",
        "offer_response",
        "new_message",
        "interview_invite",
        "vacancy_expiring",
        "new_matching_vacancy",
        "new_matching_worker",
        "verification_result",
        "review_received",
        "system",
      ],
      offer_status: [
        "sent",
        "viewed",
        "accepted",
        "declined",
        "expired",
        "withdrawn",
      ],
      opportunity_type: [
        "job",
        "fixed_term",
        "one_time",
        "seasonal",
        "internship",
        "practice",
        "apprenticeship",
      ],
      payment_provider: ["payme", "click", "wallet"],
      payment_purpose: [
        "vacancy_publish",
        "worker_promotion",
        "ai_alerts",
        "worker_listing",
        "wallet_topup",
        "contact_unlock",
      ],
      payment_status: ["pending", "paid", "cancelled", "failed"],
      phone_visibility: ["nobody", "applicants", "on_request", "everyone"],
      portfolio_type: ["image", "video", "pdf", "document", "link"],
      remote_preference: ["yes", "no", "any"],
      report_reason: [
        "fraud",
        "fake_vacancy",
        "asked_money",
        "wrong_info",
        "spam",
        "abuse",
        "other",
      ],
      report_status: ["open", "in_review", "resolved", "dismissed"],
      report_target: ["profile", "vacancy", "company", "message", "review", "ai_content"],
      review_status: ["pending", "approved", "rejected"],
      salary_type: ["monthly", "daily", "hourly", "piecework", "negotiable"],
      service_frequency: ["daily", "weekly", "monthly", "few_per_year", "once", "on_demand"],
      skill_level: ["beginner", "intermediate", "good", "professional"],
      vacancy_status: [
        "draft",
        "pending_review",
        "active",
        "paused",
        "closed",
        "expired",
        "hidden",
        "rejected",
      ],
      verification_status: [
        "unverified",
        "pending",
        "verified",
        "rejected",
        "suspended",
      ],
      verification_type: [
        "phone",
        "telegram",
        "identity",
        "education",
        "company",
        "tin",
        "documents",
      ],
      work_format: ["official", "unofficial", "any"],
      work_schedule: ["5_2", "6_1", "2_2", "shift", "flexible", "negotiable"],
      worker_status: ["active", "open", "not_looking"],
    },
  },
} as const;
