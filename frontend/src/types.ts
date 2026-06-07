// src/types.ts

export type UserRole = "farmer" | "expert" | "admin";
export type UserStatus = "active" | "disabled";

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  password?: string;
  status?: UserStatus;
}

export type SoilType = "sandy" | "clay" | "loamy" | "silty" | "peaty"; 

export interface SoilParams {
  humidity: number;
  fertility: number;
  type: SoilType;  // ← بدل string
  ph: number;
  nitrogen?: number;
}
export interface Parcel {
  id: string;
  name: string;
  crop: string;
  areaha: number;
  soilParams: SoilParams;
  plantedDate: string;
  expectedHarvest: string;
  status: "growing" | "alert" | "harvesting";
  irrigationSchedule?: string;
}

export interface Alert {
  id: string;
  parcelId: string;
  type: "drought" | "nutrient" | "harvest" | "disease";
  severity: "critical" | "warning" | "info";
  message: string;
  timestamp: string;
  resolved: boolean;
}

export interface WeatherData {
  temperature: number;
  humidity: number;
  rainfall: number;
  windSpeed: number;
  forecast: Array<{ date: string; tempMax: number; tempMin: number; rainfall: number; condition: string }>;
}

export interface Recommendation {
  id: string;
  parcelId: string;
  type: "irrigation" | "fertilization" | "disease_prevention" | "harvest";
  priority: "high" | "medium" | "low";
  title: string;
  detail: string;
  generatedAt: string;
  aiConfidence: number;
}

export interface HistoryEntry {
  id: string;
  parcelId: string;
  action: string;
  recommendationId?: string;
  performedBy: string;
  timestamp: string;
  matched: boolean;
  outcome?: string;
}

export interface AIOutput {
  action: 'IRRIGATE' | 'HOLD' | 'FERTILIZE' | 'MONITOR';
  confidence: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  explanation: string[];
  prediction: number[];
  risk: 'low' | 'medium' | 'high';
  suggestedVolume: string;
  timeToAct: string;
}