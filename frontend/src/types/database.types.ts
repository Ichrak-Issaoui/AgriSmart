export interface Database {
  public: {
    Tables: {
      farm_zones: {
        Row: {
          id: string;
          name: string;
          latitude: number;
          longitude: number;
          boundary: any;
        };
      };

      sensor_readings: {
        Row: {
          id: string;
          zone_id: string;
          soil_moisture: number;
          timestamp: string;
        };
      };

      ai_recommendations: {
        Row: {
          id: string;
          recommendation_type: string;
          message: string;
          priority: string;
          zone_name: string;
        };
      };

      irrigation_actions: {
        Row: {
          id: string;
          zone_id: string;
          action_type: string;
          status: string;
          scheduled_for: string;
        };

        Insert: {
          zone_id: string;
          action_type: string;
          status?: string;
          scheduled_for?: string;
        };
      };
    };
  };
}