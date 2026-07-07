/**
 * Supabase Database type.
 *
 * Hand-written to match database/migrations exactly so every query is typed.
 * When the project is live you can regenerate this file to stay in sync:
 *
 *   npx supabase gen types typescript --project-id <ref> > src/types/database.ts
 *
 * The generated output uses this same shape, so call sites won't change.
 */

export type UserRole = 'customer' | 'driver' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'pending' | 'suspended' | 'blocked';
export type FavoriteKind = 'home' | 'work' | 'family' | 'custom';
export type DriverStatus = 'offline' | 'online' | 'busy' | 'break' | 'suspended';
export type DriverApproval = 'pending' | 'approved' | 'rejected';
export type RideStatus =
  | 'searching'
  | 'accepted'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';
export type RideActor = 'customer' | 'driver' | 'system';
export type PaymentStatus = 'pending' | 'paid';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          phone: string | null;
          email: string | null;
          language: string;
          status: AccountStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: UserRole;
          phone?: string | null;
          email?: string | null;
          language?: string;
          status?: AccountStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          role?: UserRole;
          phone?: string | null;
          email?: string | null;
          language?: string;
          status?: AccountStatus;
          updated_at?: string;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          id: string;
          first_name: string | null;
          last_name: string | null;
          avatar_url: string | null;
          reliability_score: number;
          ride_count: number;
          cancellation_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          reliability_score?: number;
          ride_count?: number;
          cancellation_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          reliability_score?: number;
          ride_count?: number;
          cancellation_count?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      favorite_places: {
        Row: {
          id: string;
          customer_id: string;
          kind: FavoriteKind;
          label: string;
          address: string | null;
          lat: number | null;
          lng: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          kind?: FavoriteKind;
          label: string;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          kind?: FavoriteKind;
          label?: string;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      areas: {
        Row: {
          id: string;
          name: string;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: { id?: string; name: string; active?: boolean };
        Update: { name?: string; active?: boolean; updated_at?: string };
        Relationships: [];
      };
      routes: {
        Row: {
          id: string;
          from_area_id: string;
          to_area_id: string;
          day_price: number;
          night_price: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          from_area_id: string;
          to_area_id: string;
          day_price: number;
          night_price: number;
          active?: boolean;
        };
        Update: {
          from_area_id?: string;
          to_area_id?: string;
          day_price?: number;
          night_price?: number;
          active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      route_price_history: {
        Row: {
          id: string;
          route_id: string | null;
          old_day_price: number | null;
          new_day_price: number | null;
          old_night_price: number | null;
          new_night_price: number | null;
          changed_by: string | null;
          changed_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      drivers: {
        Row: {
          id: string;
          public_id: string | null;
          full_name: string | null;
          national_id: string | null;
          license_number: string | null;
          insurance_ref: string | null;
          vehicle_type: string | null;
          vehicle_brand: string | null;
          vehicle_model: string | null;
          vehicle_color: string | null;
          plate_number: string | null;
          avatar_url: string | null;
          email: string | null;
          phone_hint: string | null;
          vehicle_registration: string | null;
          rejection_reason: string | null;
          status: DriverStatus;
          approval: DriverApproval;
          reliability_score: number;
          rating_avg: number;
          acceptance_rate: number;
          cancellation_rate: number;
          current_lat: number | null;
          current_lng: number | null;
          location_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          national_id?: string | null;
          license_number?: string | null;
          insurance_ref?: string | null;
          vehicle_type?: string | null;
          vehicle_brand?: string | null;
          vehicle_model?: string | null;
          vehicle_color?: string | null;
          plate_number?: string | null;
          avatar_url?: string | null;
          email?: string | null;
          approval?: DriverApproval;
        };
        Update: {
          full_name?: string | null;
          national_id?: string | null;
          license_number?: string | null;
          vehicle_type?: string | null;
          vehicle_brand?: string | null;
          vehicle_model?: string | null;
          vehicle_color?: string | null;
          vehicle_registration?: string | null;
          plate_number?: string | null;
          avatar_url?: string | null;
          email?: string | null;
          rejection_reason?: string | null;
          status?: DriverStatus;
          approval?: DriverApproval;
        };
        Relationships: [];
      };
      rides: {
        Row: {
          id: string;
          customer_id: string;
          driver_id: string | null;
          from_area_id: string | null;
          to_area_id: string | null;
          fare: number;
          is_night: boolean;
          status: RideStatus;
          payment_method: string;
          payment_status: PaymentStatus;
          pickup_lat: number | null;
          pickup_lng: number | null;
          dest_lat: number | null;
          dest_lng: number | null;
          distance_km: number | null;
          duration_min: number | null;
          dest_label: string | null;
          passenger_count: number;
          is_round_trip: boolean;
          round_trip_wait_minutes: number;
          return_distance_km: number | null;
          return_duration_min: number | null;
          waiting_started_at: string | null;
          waiting_fee: number;
          owner_commission: number | null;
          driver_earnings: number | null;
          cancelled_by: RideActor | null;
          cancel_reason: string | null;
          rating: number | null;
          requested_at: string;
          accepted_at: string | null;
          arrived_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          cancelled_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ride_status_history: {
        Row: { id: string; ride_id: string; status: RideStatus; at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ride_locations: {
        Row: { id: number; ride_id: string; lat: number; lng: number; at: string };
        Insert: { ride_id: string; lat: number; lng: number };
        Update: never;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string | null;
          ride_id: string | null;
          read: boolean;
          created_at: string;
        };
        Insert: never;
        Update: { read?: boolean };
        Relationships: [];
      };
      scheduled_rides: {
        Row: {
          id: string;
          customer_id: string;
          pickup_label: string | null;
          dest_label: string | null;
          passenger_count: number;
          is_round_trip: boolean;
          scheduled_at: string;
          status: 'scheduled' | 'dispatched' | 'cancelled';
          ride_id: string | null;
          reminder_sent: boolean;
        };
        Insert: { customer_id: string; pickup_lat: number; pickup_lng: number; dest_lat: number; dest_lng: number; scheduled_at: string };
        Update: { status?: string; scheduled_at?: string };
        Relationships: [];
      };
      ride_stops: {
        Row: {
          id: string;
          ride_id: string;
          seq: number;
          lat: number;
          lng: number;
          label: string | null;
          waiting_minutes: number;
          created_at: string;
        };
        Insert: { ride_id: string; seq: number; lat: number; lng: number };
        Update: { seq?: number; waiting_minutes?: number };
        Relationships: [];
      };
      ride_destination_changes: {
        Row: {
          id: string;
          ride_id: string;
          requested_by: string;
          new_dest_lat: number;
          new_dest_lng: number;
          new_dest_label: string | null;
          new_distance_km: number | null;
          new_duration_min: number | null;
          new_fare: number | null;
          status: 'pending' | 'accepted' | 'rejected';
          created_at: string;
          resolved_at: string | null;
        };
        Insert: { ride_id: string; requested_by: string; new_dest_lat: number; new_dest_lng: number };
        Update: { status?: string };
        Relationships: [];
      };
      commission_config: {
        Row: { id: number; type: 'fixed' | 'percent'; value: number; updated_at: string };
        Insert: { id?: number; type?: string; value?: number };
        Update: { type?: string; value?: number };
        Relationships: [];
      };
      pricing_config: {
        Row: {
          id: number;
          base_fare: number;
          per_km: number;
          per_minute: number;
          min_fare: number;
          night_multiplier: number;
          updated_at: string;
        };
        Insert: never;
        Update: {
          base_fare?: number;
          per_km?: number;
          per_minute?: number;
          min_fare?: number;
          night_multiplier?: number;
        };
        Relationships: [];
      };
      driver_documents: {
        Row: {
          id: string;
          driver_id: string;
          doc_type: string;
          storage_path: string;
          uploaded_at: string;
        };
        Insert: { driver_id: string; doc_type: string; storage_path: string };
        Update: never;
        Relationships: [];
      };
      approval_logs: {
        Row: {
          id: string;
          driver_id: string;
          action: string;
          reason: string | null;
          admin_id: string | null;
          at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ride_offers: {
        Row: {
          id: string;
          ride_id: string;
          driver_id: string;
          status: string;
          distance_km: number | null;
          created_at: string;
          responded_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          ride_id: string;
          sender_id: string;
          sender_role: 'customer' | 'driver';
          body: string | null;
          image_path: string | null;
          created_at: string;
          delivered_at: string;
          read_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      chat_archives: {
        Row: { ride_id: string; archived_at: string; archived_by: string | null };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_fare: {
        Args: { p_from: string; p_to: string };
        Returns: { route_id: string; price: number; night: boolean }[];
      };
      is_night: { Args: { at?: string }; Returns: boolean };
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_driver: { Args: Record<string, never>; Returns: boolean };
      quote_fare: {
        Args: { p_distance_km: number; p_duration_min: number; p_at?: string };
        Returns: { price: number; night: boolean }[];
      };
      request_ride: {
        Args: {
          p_pickup_lat: number;
          p_pickup_lng: number;
          p_dest_lat: number;
          p_dest_lng: number;
          p_distance_km: number;
          p_duration_min: number;
          p_dest_label: string;
          p_passenger_count?: number;
        };
        Returns: string;
      };
      admin_recent_rides: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          status: RideStatus;
          fare: number;
          distance_km: number | null;
          passenger_count: number;
          dest_label: string | null;
          created_at: string;
        }[];
      };
      admin_commission_stats: {
        Args: Record<string, never>;
        Returns: {
          today: number;
          week: number;
          month: number;
          all_time: number;
          completed_rides: number;
          avg_commission: number;
        }[];
      };
      driver_today_summary: {
        Args: Record<string, never>;
        Returns: { gross: number; commission: number; net: number; rides: number }[];
      };
      accept_ride: { Args: { p_ride: string }; Returns: undefined };
      driver_arrived: { Args: { p_ride: string }; Returns: undefined };
      start_ride: { Args: { p_ride: string }; Returns: undefined };
      complete_ride: { Args: { p_ride: string }; Returns: undefined };
      cancel_ride: { Args: { p_ride: string; p_reason: string }; Returns: undefined };
      set_driver_online: { Args: { p_online: boolean }; Returns: undefined };
      start_shift: { Args: Record<string, never>; Returns: string };
      end_shift: { Args: Record<string, never>; Returns: undefined };
      set_break: { Args: { p_on: boolean }; Returns: undefined };
      admin_driver_shifts: {
        Args: Record<string, never>;
        Returns: {
          driver_id: string;
          public_id: string | null;
          full_name: string | null;
          status: DriverStatus;
          shift_start: string;
          duration_hours: number;
          current_lat: number | null;
          current_lng: number | null;
          rides_today: number;
          earnings_today: number;
        }[];
      };
      set_driver_location: { Args: { p_lat: number; p_lng: number }; Returns: undefined };
      rate_ride: { Args: { p_ride: string; p_rating: number }; Returns: undefined };
      admin_approve_driver: { Args: { p_driver: string }; Returns: undefined };
      register_driver_details: {
        Args: {
          p_full_name: string;
          p_national_id: string;
          p_license_number: string;
          p_vehicle_type: string;
          p_vehicle_registration: string;
          p_plate_number?: string | null;
        };
        Returns: string;
      };
      admin_cancellations: {
        Args: { p_search?: string | null; p_by?: string | null };
        Returns: {
          id: string;
          ride_id: string;
          actor_id: string | null;
          cancelled_by: 'customer' | 'driver' | 'system';
          reason: string | null;
          after_acceptance: boolean;
          created_at: string;
          customer_name: string | null;
          customer_phone: string | null;
          taxi_name: string | null;
          actor_warnings: number;
          actor_penalty: string;
        }[];
      };
      admin_reset_warnings: { Args: { p_user: string }; Returns: undefined };
      admin_ban_user: { Args: { p_user: string }; Returns: undefined };
      request_destination_change: {
        Args: {
          p_ride: string;
          p_dest_lat: number;
          p_dest_lng: number;
          p_dest_label: string;
          p_distance_km: number;
          p_duration_min: number;
        };
        Returns: string;
      };
      respond_destination_change: {
        Args: { p_change: string; p_accept: boolean };
        Returns: undefined;
      };
      set_ride_stops: {
        Args: {
          p_ride: string;
          p_stops: unknown;
          p_total_distance_km: number;
          p_total_duration_min: number;
        };
        Returns: number;
      };
      set_round_trip: {
        Args: {
          p_ride: string;
          p_enabled: boolean;
          p_wait_minutes: number;
          p_return_distance_km: number;
          p_return_duration_min: number;
        };
        Returns: number;
      };
      create_scheduled_ride: {
        Args: {
          p_pickup_lat: number; p_pickup_lng: number; p_pickup_label: string;
          p_dest_lat: number; p_dest_lng: number; p_dest_label: string;
          p_distance_km: number; p_duration_min: number;
          p_passenger_count: number; p_is_round_trip: boolean; p_scheduled_at: string;
        };
        Returns: string;
      };
      update_scheduled_ride: {
        Args: {
          p_id: string; p_scheduled_at: string;
          p_dest_lat: number; p_dest_lng: number; p_dest_label: string;
          p_distance_km: number; p_duration_min: number;
          p_passenger_count: number; p_is_round_trip: boolean;
        };
        Returns: undefined;
      };
      cancel_scheduled_ride: { Args: { p_id: string }; Returns: undefined };
      start_waiting: { Args: { p_ride: string }; Returns: undefined };
      stop_waiting: { Args: { p_ride: string }; Returns: number };
      admin_broadcast: { Args: { p_title: string; p_body: string }; Returns: number };
      mark_all_notifications_read: { Args: Record<string, never>; Returns: undefined };
      admin_analytics: {
        Args: { p_from?: string; p_to?: string };
        Returns: {
          rides_total: number; rides_completed: number; rides_cancelled: number; cancellation_rate: number;
          revenue: number; commission: number; avg_fare: number; avg_duration_min: number; avg_wait_min: number;
          round_trip_rides: number; stop_rides: number; dest_change_rides: number;
          warnings: number; suspensions: number; new_customers: number; active_drivers: number;
        }[];
      };
      admin_rides_by_day: { Args: { p_from?: string; p_to?: string }; Returns: { day: string; rides: number; revenue: number }[] };
      admin_peak_hours: { Args: { p_from?: string; p_to?: string }; Returns: { hour: number; rides: number }[] };
      admin_top_drivers: { Args: { p_from?: string; p_to?: string; p_limit?: number }; Returns: { driver_id: string; name: string | null; rides: number; earnings: number }[] };
      admin_top_customers: { Args: { p_from?: string; p_to?: string; p_limit?: number }; Returns: { customer_id: string; name: string | null; rides: number }[] };
      my_active_penalty: {
        Args: Record<string, never>;
        Returns: { penalty_type: string; suspended_until: string | null; warning_count: number }[];
      };
      admin_reject_driver: { Args: { p_driver: string; p_reason: string }; Returns: undefined };
      admin_suspend_driver: { Args: { p_driver: string; p_reason: string }; Returns: undefined };
      admin_reactivate_driver: { Args: { p_driver: string }; Returns: undefined };
      distance_km: {
        Args: { lat1: number; lng1: number; lat2: number; lng2: number };
        Returns: number;
      };
      dispatch_ride: { Args: { p_ride: string }; Returns: string | null };
      respond_ride_offer: { Args: { p_offer: string; p_accept: boolean }; Returns: undefined };
      advance_dispatch: {
        Args: { p_ride: string; p_timeout_seconds?: number };
        Returns: string | null;
      };
      send_chat_message: {
        Args: { p_ride: string; p_body: string | null; p_image_path: string | null };
        Returns: string;
      };
      mark_chat_read: { Args: { p_ride: string }; Returns: undefined };
      admin_archive_conversation: { Args: { p_ride: string; p_archived: boolean }; Returns: undefined };
      admin_conversations: {
        Args: Record<string, never>;
        Returns: {
          ride_id: string;
          customer_name: string | null;
          driver_public: string | null;
          ride_status: string;
          message_count: number;
          last_message_at: string;
          archived: boolean;
        }[];
      };
      admin_dashboard_stats: {
        Args: Record<string, never>;
        Returns: {
          total_customers: number;
          total_drivers: number;
          pending_drivers: number;
          online_drivers: number;
          active_rides: number;
          completed_rides: number;
          cancelled_rides: number;
          revenue_total: number;
          revenue_today: number;
          driver_earnings_total: number;
          avg_fare: number;
        }[];
      };
      ride_driver_public: {
        Args: { p_ride: string };
        Returns: {
          public_id: string;
          full_name: string | null;
          plate_number: string | null;
          avatar_url: string | null;
          vehicle_type: string | null;
          vehicle_color: string | null;
          rating_avg: number;
          current_lat: number | null;
          current_lng: number | null;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      account_status: AccountStatus;
      favorite_kind: FavoriteKind;
    };
    CompositeTypes: Record<string, never>;
  };
}
