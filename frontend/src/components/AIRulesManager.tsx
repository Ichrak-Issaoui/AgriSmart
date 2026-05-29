// ============================================================
// components/AIRulesManager.tsx
// Expert IA decision rules management
// ============================================================

import { useEffect, useState } from "react";

export type AIRules = {
  minSoilHumidity: number;
  criticalSoilHumidity: number;
  maxTemperature: number;
  diseaseHumidityRisk: number;
  irrigationAmount: number;
  fertilizationNitrogenThreshold: number;
};

export const RULES_STORAGE_KEY = "agri_ai_rules";

export const DEFAULT_RULES: AIRules = {
  minSoilHumidity: 35,
  criticalSoilHumidity: 25,
  maxTemperature: 35,
  diseaseHumidityRisk: 70,
  irrigationAmount: 35,
  fertilizationNitrogenThreshold: 40,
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

function RuleInput({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div
      style={{
        background: "rgba(0,0,0,0.18)",
        border: "1px solid rgba(255,255,255,0.06)",
        borderRadius: 10,
        padding: 14,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 10,
        }}
      >
        <label style={{ color: "#e2e8f0", fontSize: 13, fontWeight: 700 }}>
          {label}
        </label>
        <span style={{ color: "#4ade80", fontSize: 13, fontWeight: 800 }}>
          {value}
          {unit}
        </span>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: "#4ade80" }}
      />
    </div>
  );
}

export function getStoredAIRules(): AIRules {
  return loadRules();
}

export default function AIRulesManager() {
  const [rules, setRules] = useState<AIRules>(DEFAULT_RULES);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setRules(loadRules());
  }, []);

  const updateRule = (key: keyof AIRules, value: number) => {
    setRules((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const isRuleValid = rules.criticalSoilHumidity < rules.minSoilHumidity;

  const persistRules = (nextRules: AIRules) => {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(nextRules));
    window.dispatchEvent(
      new CustomEvent("agri_ai_rules_updated", { detail: nextRules })
    );
  };

  const handleSave = () => {
    if (!isRuleValid) return;

    persistRules(rules);
    setSaved(true);
  };

  const handleReset = () => {
    setRules(DEFAULT_RULES);
    persistRules(DEFAULT_RULES);
    setSaved(true);
  };

  const testResults = [
    {
      title: "Irrigation",
      status: isRuleValid ? "Règle cohérente" : "Seuil critique à corriger",
      color: isRuleValid ? "#4ade80" : "#f87171",
      description: isRuleValid
        ? `Si l'humidité du sol est inférieure à ${rules.minSoilHumidity}%, le système génère une recommandation d'irrigation. En dessous de ${rules.criticalSoilHumidity}%, l'alerte devient critique.`
        : "Le seuil critique doit être inférieur au seuil minimal d'humidité.",
    },
    {
      title: "Maladies",
      status: "Risque calculé",
      color: "#facc15",
      description: `Si l'humidité dépasse ${rules.diseaseHumidityRisk}% avec une température favorable, le système signale un risque phytosanitaire.`,
    },
    {
      title: "Température",
      status: "Alerte climatique",
      color: "#60a5fa",
      description: `Au-delà de ${rules.maxTemperature}°C, le système renforce les alertes liées au stress hydrique.`,
    },
    {
      title: "Fertilisation",
      status: "Carence surveillée",
      color: "#fb923c",
      description: `Si l'indice d'azote descend sous ${rules.fertilizationNitrogenThreshold}%, le système recommande une fertilisation adaptée.`,
    },
  ];

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 12,
          padding: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            alignItems: "flex-start",
            marginBottom: 18,
          }}
        >
          <div>
            <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 6px" }}>
              Gestion des règles de décision IA
            </h2>
            <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
              L'expert ajuste les seuils utilisés pour générer les
              recommandations agricoles.
            </p>
          </div>

          <div
            style={{
              background: "rgba(96,165,250,0.14)",
              color: "#60a5fa",
              borderRadius: 8,
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 800,
              whiteSpace: "nowrap",
            }}
          >
            Expert
          </div>
        </div>

        {!isRuleValid && (
          <div
            style={{
              background: "rgba(248,113,113,0.1)",
              border: "1px solid rgba(248,113,113,0.35)",
              borderRadius: 10,
              padding: "10px 12px",
              color: "#fca5a5",
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            Le seuil critique doit être inférieur au seuil minimal d'humidité.
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 12,
          }}
        >
          <RuleInput
            label="Humidité minimale du sol"
            unit="%"
            min={10}
            max={80}
            value={rules.minSoilHumidity}
            onChange={(value) => updateRule("minSoilHumidity", value)}
          />

          <RuleInput
            label="Humidité critique du sol"
            unit="%"
            min={5}
            max={60}
            value={rules.criticalSoilHumidity}
            onChange={(value) => updateRule("criticalSoilHumidity", value)}
          />

          <RuleInput
            label="Température critique"
            unit="°C"
            min={20}
            max={50}
            value={rules.maxTemperature}
            onChange={(value) => updateRule("maxTemperature", value)}
          />

          <RuleInput
            label="Seuil humidité risque maladie"
            unit="%"
            min={40}
            max={95}
            value={rules.diseaseHumidityRisk}
            onChange={(value) => updateRule("diseaseHumidityRisk", value)}
          />

          <RuleInput
            label="Quantité irrigation recommandée"
            unit="mm"
            min={5}
            max={80}
            value={rules.irrigationAmount}
            onChange={(value) => updateRule("irrigationAmount", value)}
          />

          <RuleInput
            label="Seuil carence azote"
            unit="%"
            min={10}
            max={80}
            value={rules.fertilizationNitrogenThreshold}
            onChange={(value) =>
              updateRule("fertilizationNitrogenThreshold", value)
            }
          />
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            marginTop: 18,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={handleSave}
            disabled={!isRuleValid}
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              border: "none",
              background: !isRuleValid
                ? "rgba(74,222,128,0.25)"
                : "linear-gradient(135deg, #4ade80, #16a34a)",
              color: "#000",
              fontWeight: 800,
              fontSize: 13,
              cursor: !isRuleValid ? "not-allowed" : "pointer",
            }}
          >
            Sauvegarder les règles
          </button>

          <button
            type="button"
            onClick={handleReset}
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.04)",
              color: "#94a3b8",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Réinitialiser
          </button>

          {saved && (
            <div
              style={{
                color: "#4ade80",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              Règles sauvegardées.
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 12,
          padding: 20,
        }}
      >
        <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 12px" }}>
          Simulation des règles
        </h2>

        <div style={{ display: "grid", gap: 10 }}>
          {testResults.map((result) => (
            <div
              key={result.title}
              style={{
                padding: "12px 14px",
                borderRadius: 10,
                background: "rgba(0,0,0,0.18)",
                border: `1px solid ${result.color}33`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  marginBottom: 6,
                }}
              >
                <strong style={{ color: "#fff", fontSize: 14 }}>
                  {result.title}
                </strong>
                <span
                  style={{
                    color: result.color,
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {result.status}
                </span>
              </div>

              <div style={{ color: "#cbd5e1", fontSize: 13 }}>
                {result.description}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}