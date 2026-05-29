// ============================================================
// components/ActionCenter.tsx
// AI recommendations + action logging — CdC §1 (données) + §2 (IA)
// ============================================================

import { useEffect, useMemo, useState } from "react";
import { Recommendation, Parcel, HistoryEntry } from "../types";

type AIRules = {
  minSoilHumidity: number;
  criticalSoilHumidity: number;
  maxTemperature: number;
  diseaseHumidityRisk: number;
  irrigationAmount: number;
  fertilizationNitrogenThreshold: number;
};

const RULES_STORAGE_KEY = "agri_ai_rules";

const DEFAULT_RULES: AIRules = {
  minSoilHumidity: 35,
  criticalSoilHumidity: 25,
  maxTemperature: 35,
  diseaseHumidityRisk: 70,
  irrigationAmount: 35,
  fertilizationNitrogenThreshold: 40,
};

interface Props {
  recommendations: Recommendation[];
  parcels: Parcel[];
  onActionLogged: (entry: Omit<HistoryEntry, "id">) => void;
  currentUserName: string;
}

const TYPE_ICONS: Record<string, string> = {
  irrigation: "💧",
  fertilization: "🌱",
  harvest: "🌾",
  disease_prevention: "🛡️",
  pesticide: "🧪",
};

const PRIORITY_STYLE: Record<
  string,
  { border: string; badge: string; text: string }
> = {
  high: {
    border: "rgba(248,113,113,0.4)",
    badge: "#f8717122",
    text: "#f87171",
  },
  medium: {
    border: "rgba(251,146,60,0.4)",
    badge: "#fb923c22",
    text: "#fb923c",
  },
  low: {
    border: "rgba(148,163,184,0.3)",
    badge: "#94a3b822",
    text: "#94a3b8",
  },
};

function loadRules(): AIRules {
  const saved = localStorage.getItem(RULES_STORAGE_KEY);

  if (!saved) return DEFAULT_RULES;

  try {
    return { ...DEFAULT_RULES, ...JSON.parse(saved) };
  } catch {
    return DEFAULT_RULES;
  }
}

function getParcel(parcels: Parcel[], id: string) {
  return parcels.find((parcel) => parcel.id === id);
}

function getRecommendationDetail(
  recommendation: Recommendation,
  parcel: Parcel | undefined,
  rules: AIRules
) {
  const humidity = parcel?.soilParams.humidity;
  const fertility = parcel?.soilParams.fertility;

  if (recommendation.type === "irrigation") {
    const humidityText =
      humidity === undefined ? "" : `Humidité actuelle: ${humidity}%. `;

    const severityText =
      humidity !== undefined && humidity <= rules.criticalSoilHumidity
        ? "Le seuil critique est dépassé."
        : `Le seuil minimal défini par l'expert est ${rules.minSoilHumidity}%.`;

    return `${humidityText}${severityText} Appliquer ${rules.irrigationAmount}mm d'eau selon les règles IA validées.`;
  }

  if (recommendation.type === "fertilization") {
    const fertilityText =
      fertility === undefined ? "" : `Fertilité estimée: ${fertility}%. `;

    return `${fertilityText}Si l'indice nutritionnel descend sous ${rules.fertilizationNitrogenThreshold}%, une fertilisation adaptée est recommandée.`;
  }

  if (recommendation.type === "disease_prevention") {
    return `Risque phytosanitaire surveillé. Si l'humidité dépasse ${rules.diseaseHumidityRisk}% avec conditions favorables, appliquer les mesures préventives validées par l'expert.`;
  }

  return recommendation.detail;
}

function getRecommendationPriority(
  recommendation: Recommendation,
  parcel: Parcel | undefined,
  rules: AIRules
): Recommendation["priority"] {
  const humidity = parcel?.soilParams.humidity;

  if (
    recommendation.type === "irrigation" &&
    humidity !== undefined &&
    humidity <= rules.criticalSoilHumidity
  ) {
    return "high";
  }

  if (
    recommendation.type === "irrigation" &&
    humidity !== undefined &&
    humidity <= rules.minSoilHumidity
  ) {
    return "medium";
  }

  return recommendation.priority;
}

export default function ActionCenter({
  recommendations,
  parcels,
  onActionLogged,
  currentUserName,
}: Props) {
  const [selectedRec, setSelectedRec] = useState<Recommendation | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [logged, setLogged] = useState<Set<string>>(new Set());
  const [rules, setRules] = useState<AIRules>(DEFAULT_RULES);

  useEffect(() => {
    setRules(loadRules());

    const handleRulesUpdated = () => {
      setRules(loadRules());
    };

    window.addEventListener("agri_ai_rules_updated", handleRulesUpdated);

    return () => {
      window.removeEventListener("agri_ai_rules_updated", handleRulesUpdated);
    };
  }, []);

  const enrichedRecommendations = useMemo(() => {
    return recommendations.map((recommendation) => {
      const parcel = getParcel(parcels, recommendation.parcelId);
      const detail = getRecommendationDetail(recommendation, parcel, rules);
      const priority = getRecommendationPriority(recommendation, parcel, rules);

      return {
        ...recommendation,
        detail,
        priority,
      };
    });
  }, [recommendations, parcels, rules]);

  const getParcelName = (id: string) =>
    parcels.find((parcel) => parcel.id === id)?.name ?? id;

  const handleLog = () => {
    if (!selectedRec) return;

    onActionLogged({
      parcelId: selectedRec.parcelId,
      action: actionNote || selectedRec.title,
      recommendationId: selectedRec.id,
      performedBy: currentUserName,
      timestamp: new Date().toISOString(),
      matched: true,
    });

    setLogged((prev) => new Set(prev).add(selectedRec.id));
    setSelectedRec(null);
    setActionNote("");
  };

  const selectedParcel = selectedRec
    ? getParcel(parcels, selectedRec.parcelId)
    : undefined;

  const selectedDetail = selectedRec
    ? getRecommendationDetail(selectedRec, selectedParcel, rules)
    : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h2
          style={{
            color: "#fff",
            fontSize: 18,
            fontWeight: 700,
            margin: "0 0 4px",
          }}
        >
          Centre d'Action IA
        </h2>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
          Recommandations générées par l'agent intelligent · règles validées par
          l'expert
        </p>
      </div>

      <div
        style={{
          background: "rgba(96,165,250,0.08)",
          border: "1px solid rgba(96,165,250,0.25)",
          borderRadius: 12,
          padding: "12px 14px",
          color: "#cbd5e1",
          fontSize: 12,
        }}
      >
        Règles IA actives: humidité minimale {rules.minSoilHumidity}% · seuil
        critique {rules.criticalSoilHumidity}% · irrigation{" "}
        {rules.irrigationAmount}mm · risque maladie {rules.diseaseHumidityRisk}%
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
        }}
      >
        {enrichedRecommendations.map((rec) => {
          const ps = PRIORITY_STYLE[rec.priority];
          const isDone = logged.has(rec.id);

          return (
            <div
              key={rec.id}
              onClick={() => !isDone && setSelectedRec(rec)}
              style={{
                background: isDone
                  ? "rgba(74,222,128,0.06)"
                  : "rgba(255,255,255,0.04)",
                borderRadius: 14,
                border: `1px solid ${
                  isDone ? "rgba(74,222,128,0.4)" : ps.border
                }`,
                padding: "18px",
                cursor: isDone ? "default" : "pointer",
                transition: "all 0.2s",
                opacity: isDone ? 0.7 : 1,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 24 }}>
                    {TYPE_ICONS[rec.type] ?? "🤖"}
                  </span>
                  <div>
                    <div
                      style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}
                    >
                      {rec.title}
                    </div>
                    <div style={{ color: "#64748b", fontSize: 11 }}>
                      {getParcelName(rec.parcelId)}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    background: isDone ? "rgba(74,222,128,0.2)" : ps.badge,
                    color: isDone ? "#4ade80" : ps.text,
                    borderRadius: 20,
                    padding: "3px 9px",
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                >
                  {isDone ? "✓ Fait" : rec.priority.toUpperCase()}
                </div>
              </div>

              <p
                style={{
                  color: "#cbd5e1",
                  fontSize: 12,
                  lineHeight: 1.6,
                  margin: "0 0 10px",
                }}
              >
                {rec.detail}
              </p>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  color: "#475569",
                }}
              >
                <span>
                  Confiance IA:{" "}
                  <strong style={{ color: "#6ee7b7" }}>
                    {rec.aiConfidence}%
                  </strong>
                </span>
                <span>{new Date(rec.generatedAt).toLocaleDateString("fr-FR")}</span>
              </div>
            </div>
          );
        })}
      </div>

      {selectedRec && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            backdropFilter: "blur(4px)",
          }}
          onClick={(e) =>
            e.target === e.currentTarget && setSelectedRec(null)
          }
        >
          <div
            style={{
              background: "#0f2d1a",
              borderRadius: 20,
              border: "1px solid rgba(74,222,128,0.3)",
              padding: 32,
              maxWidth: 480,
              width: "90%",
            }}
          >
            <h3 style={{ color: "#4ade80", margin: "0 0 8px" }}>
              Confirmer l'intervention
            </h3>

            <p
              style={{
                color: "#cbd5e1",
                fontSize: 13,
                margin: "0 0 20px",
              }}
            >
              {selectedDetail}
            </p>

            <label style={{ color: "#86efac", fontSize: 12, fontWeight: 600 }}>
              Note sur l'action effectuée (optionnel)
            </label>

            <textarea
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              placeholder={`Ex: Appliqué ${rules.irrigationAmount}mm via goutte-à-goutte...`}
              rows={3}
              style={{
                width: "100%",
                marginTop: 8,
                padding: "10px 14px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#fff",
                fontSize: 13,
                resize: "none",
                outline: "none",
                boxSizing: "border-box",
              }}
            />

            <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
              <button
                type="button"
                onClick={() => setSelectedRec(null)}
                style={{
                  flex: 1,
                  padding: "11px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "transparent",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={handleLog}
                style={{
                  flex: 2,
                  padding: "11px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg, #4ade80, #16a34a)",
                  color: "#000",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✓ Confirmer l'action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}