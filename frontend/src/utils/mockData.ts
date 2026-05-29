

import {
  User, Parcel, Alert, WeatherData, Recommendation, HistoryEntry
} from "../types";

export const MOCK_USERS: User[] = [
  {
    id: "u1",
    name: "Ahmed Ben Salah",
    role: "farmer",
    email: "ahmed@farm.tn",
    password: "demo",
    status: "active",
  },
  {
    id: "u2",
    name: "Dr. Leila Mansour",
    role: "expert",
    email: "leila@agri.tn",
    password: "demo",
    status: "active",
  },
  {
    id: "u3",
    name: "Admin Systeme",
    role: "admin",
    email: "admin@agri.tn",
    password: "demo",
    status: "active",
  },
];

export const MOCK_PARCELS: Parcel[] = [
  {
    id: "p1",
    name: "Parcelle Nord",
    crop: "Blé dur",
    areaha: 4.2,
    soilParams: { humidity: 38, fertility: 72, type: "loamy", ph: 6.8 },
    plantedDate: "2026-01-15",
    expectedHarvest: "2026-06-20",
    status: "growing",
    irrigationSchedule: "Tous les 3 jours",
  },
  {
    id: "p2",
    name: "Parcelle Sud",
    crop: "Olivier",
    areaha: 6.8,
    soilParams: { humidity: 21, fertility: 55, type: "sandy", ph: 7.2 },
    plantedDate: "2025-03-10",
    expectedHarvest: "2026-10-15",
    status: "alert",
    irrigationSchedule: "Hebdomadaire",
  },
  {
    id: "p3",
    name: "Parcelle Est",
    crop: "Tomate",
    areaha: 1.5,
    soilParams: { humidity: 62, fertility: 88, type: "loamy", ph: 6.5 },
    plantedDate: "2026-03-01",
    expectedHarvest: "2026-07-01",
    status: "growing",
    irrigationSchedule: "Quotidien",
  },
  {
    id: "p4",
    name: "Parcelle Ouest",
    crop: "Orge",
    areaha: 3.1,
    soilParams: { humidity: 45, fertility: 60, type: "clay", ph: 7.0 },
    plantedDate: "2026-02-01",
    expectedHarvest: "2026-07-10",
    status: "harvesting",
  },
];

export const MOCK_ALERTS: Alert[] = [
  {
    id: "a1", parcelId: "p2",
    type: "drought", severity: "critical",
    message: "Humidité du sol critique (21%) dans Parcelle Sud. Irrigation urgente recommandée.",
    timestamp: "2026-05-24T08:00:00Z", resolved: false,
  },
  {
    id: "a2", parcelId: "p1",
    type: "nutrient", severity: "warning",
    message: "Carence en azote détectée dans Parcelle Nord. Fertilisation adaptée conseillée.",
    timestamp: "2026-05-23T14:30:00Z", resolved: false,
  },
  {
    id: "a3", parcelId: "p4",
    type: "harvest", severity: "info",
    message: "Parcelle Ouest: récolte prévue dans 16 jours. Préparer les équipements.",
    timestamp: "2026-05-24T06:00:00Z", resolved: false,
  },
  {
    id: "a4", parcelId: "p3",
    type: "disease", severity: "warning",
    message: "Risque de mildiou détecté sur Parcelle Est (humidité élevée + températures douces).",
    timestamp: "2026-05-22T09:00:00Z", resolved: false,
  },
];

export const MOCK_WEATHER: WeatherData = {
  temperature: 28,
  humidity: 55,
  rainfall: 2,
  windSpeed: 14,
  forecast: [
    { date: "2026-05-25", tempMax: 31, tempMin: 18, rainfall: 0, condition: "sunny" },
    { date: "2026-05-26", tempMax: 29, tempMin: 17, rainfall: 5, condition: "cloudy" },
    { date: "2026-05-27", tempMax: 24, tempMin: 15, rainfall: 18, condition: "rainy" },
    { date: "2026-05-28", tempMax: 22, tempMin: 14, rainfall: 8, condition: "rainy" },
    { date: "2026-05-29", tempMax: 27, tempMin: 16, rainfall: 0, condition: "sunny" },
  ],
};

export const MOCK_RECOMMENDATIONS: Recommendation[] = [
  {
    id: "r1", parcelId: "p2",
    type: "irrigation", priority: "high",
    title: "Irrigation immédiate requise",
    detail: "L'humidité du sol est à 21%, bien en dessous du seuil critique de 30% pour l'olivier. Appliquer 35mm d'eau dès maintenant.",
    generatedAt: "2026-05-24T08:01:00Z", aiConfidence: 94,
  },
  {
    id: "r2", parcelId: "p1",
    type: "fertilization", priority: "medium",
    title: "Fertilisation azotée recommandée",
    detail: "Apporter 80 kg/ha d'urée (46% N) en deux fractions pour corriger la carence détectée.",
    generatedAt: "2026-05-23T14:35:00Z", aiConfidence: 87,
  },
  {
    id: "r3", parcelId: "p3",
    type: "disease_prevention", priority: "medium",
    title: "Prévention mildiou — Tomate",
    detail: "Appliquer un fongicide préventif à base de cuivre (Bouillie bordelaise) avant les pluies prévues le 27 mai.",
    generatedAt: "2026-05-22T09:05:00Z", aiConfidence: 79,
  },
  {
    id: "r4", parcelId: "p4",
    type: "harvest", priority: "low",
    title: "Planifier la récolte de l'orge",
    detail: "Programmer la moissonneuse-batteuse pour le 9–11 juin. Surveiller le taux d'humidité des grains (cible: <14%).",
    generatedAt: "2026-05-24T06:05:00Z", aiConfidence: 91,
  },
];

export const MOCK_HISTORY: HistoryEntry[] = [
  {
    id: "h1", parcelId: "p1",
    action: "Irrigation appliquée — 25mm",
    recommendationId: undefined,
    performedBy: "Ahmed Ben Salah",
    timestamp: "2026-05-20T07:00:00Z",
    outcome: "Humidité remontée à 45%",
    matched: true,
  },
  {
    id: "h2", parcelId: "p3",
    action: "Fertilisation NPK 15-15-15",
    recommendationId: "r2",
    performedBy: "Ahmed Ben Salah",
    timestamp: "2026-05-18T09:00:00Z",
    outcome: "Croissance normale observée",
    matched: true,
  },
  {
    id: "h3", parcelId: "p2",
    action: "Inspection manuelle des racines",
    performedBy: "Dr. Leila Mansour",
    timestamp: "2026-05-15T10:00:00Z",
    outcome: "Aucun signe de maladie racinaire",
    matched: false,
  },
];
