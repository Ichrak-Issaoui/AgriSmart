export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      farm_zones: {
        Row: {
          id: string
          name: string
          latitude: number
          longitude: number
          boundary: Json | null
          area_hectares: number
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          latitude: number
          longitude: number
          boundary?: Json | null
          area_hectares?: number
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          latitude?: number
          longitude?: number
          boundary?: Json | null
          area_hectares?: number
          created_at?: string
        }
      }
      sensor_readings: {
        Row: {
          id: string
          zone_id: string | null
          soil_moisture: number
          temperature: number
          humidity: number
          timestamp: string
          created_at: string
        }
        Insert: {
          id?: string
          zone_id?: string | null
          soil_moisture: number
          temperature: number
          humidity: number
          timestamp?: string
          created_at?: string
        }
        Update: {
          id?: string
          zone_id?: string | null
          soil_moisture?: number
          temperature?: number
          humidity?: number
          timestamp?: string
          created_at?: string
        }
      }
      ai_recommendations: {
        Row: {
          id: string
          zone_id: string | null
          recommendation_type: string
          message: string
          priority: string
          created_at: string
        }
        Insert: {
          id?: string
          zone_id?: string | null
          recommendation_type: string
          message: string
          priority?: string
          created_at?: string
        }
        Update: {
          id?: string
          zone_id?: string | null
          recommendation_type?: string
          message?: string
          priority?: string
          created_at?: string
        }
      }
      irrigation_actions: {
        Row: {
          id: string
          zone_id: string | null
          action_type: string
          status: string
          scheduled_for: string
          completed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          zone_id?: string | null
          action_type: string
          status?: string
          scheduled_for?: string
          completed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          zone_id?: string | null
          action_type?: string
          status?: string
          scheduled_for?: string
          completed_at?: string | null
          created_at?: string
        }
      }
    }
  }
}
