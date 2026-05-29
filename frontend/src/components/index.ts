// ============================================================
// types/index.ts
// Central type definitions for the AgriAgent application
// ============================================================

export type UserRole = "farmer" | "expert" | "admin";

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
}

export type SoilType = "sandy" | "clay" | "loamy" | "silty" | "peaty";
export type CropStatus = "growing" | "harvesting" | "idle" | "alert";

export interface SoilParams {
  humidity: number;    // 0-100 %
  fertility: number;   // 0-100 %
  type: SoilType;
  ph: number;          // 0-14
}

export interface Parcel {
  id: string;
  name: string;
  crop: string;
  areaha: number;
  soilParams: SoilParams;
  plantedDate: string; // ISO date
  expectedHarvest: string;
  status: CropStatus;
  irrigationSchedule?: string;
}

export type AlertSeverity = "info" | "warning" | "critical";

export interface Alert {
  id: string;
  parcelId: string;
  type: "drought" | "disease" | "nutrient" | "harvest" | "pest";
  severity: AlertSeverity;
  message: string;
  timestamp: string;
  resolved: boolean;
}

export interface WeatherData {
  temperature: number;  // °C
  humidity: number;     // %
  rainfall: number;     // mm
  windSpeed: number;    // km/h
  forecast: WeatherForecast[];
}

export interface WeatherForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  rainfall: number;
  condition: "sunny" | "cloudy" | "rainy" | "stormy";
}

export interface Recommendation {
  id: string;
  parcelId: string;
  type: "irrigation" | "fertilization" | "harvest" | "disease_prevention" | "pesticide";
  priority: "low" | "medium" | "high";
  title: string;
  detail: string;
  generatedAt: string;
  aiConfidence: number; // 0-100 %
}

export interface HistoryEntry {
  id: string;
  parcelId: string;
  action: string;
  recommendationId?: string;
  performedBy: string;
  timestamp: string;
  outcome?: string;
  matched: boolean; // Did the action match the recommendation?
}
