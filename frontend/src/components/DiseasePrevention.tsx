import { useState } from "react";
import axios from "axios";
import { Parcel, Alert, WeatherData } from "../types";

const DISEASE_RISKS = [
  {
    disease: "Mildiou (Phytophthora)",
    crop: "Tomate",
    riskLevel: 72,
    conditions: "Humidité élevée + T° 18-22°C",
    prevention: "Bouillie bordelaise, drainage amélioré",
    color: "#f87171",
  },
  {
    disease: "Oïdium",
    crop: "Blé dur",
    riskLevel: 45,
    conditions: "Températures douces, faible hygrométrie",
    prevention: "Soufre micronisé, variétés résistantes",
    color: "#fb923c",
  },
  {
    disease: "Cercosporiose",
    crop: "Olivier",
    riskLevel: 30,
    conditions: "Pluies fréquentes en automne",
    prevention: "Cuivre, taille d'aération",
    color: "#facc15",
  },
];

interface Props {
  parcels: Parcel[];
  alerts: Alert[];
  weather: WeatherData & { isLive?: boolean; description?: string };
  weatherLoading: boolean;
}

interface ClimateRiskResult {
  risk_level: number;
  risk_percent: number;
  risk_label: string;
  severity: "info" | "warning" | "critical";
  alert_title: string;
  probable_issue: string;
  message: string;
  recommendation: string;
  factors: string[];
}

interface ImageAnalysisResult {
  label: string;
  status: "anomaly" | "healthy";
  confidence: number;
  anomaly_probability: number;
}

export default function DiseasePrevention({
  parcels,
  alerts,
  weather,
  weatherLoading,
}: Props) {
  const [climateRisk, setClimateRisk] = useState<ClimateRiskResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [treatedAlertIds, setTreatedAlertIds] = useState<string[]>([]);
  const [report, setReport] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageResult, setImageResult] = useState<ImageAnalysisResult | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  const isLive = weather.isLive;

  const diseaseAlerts = alerts.filter(
    (a) =>
      a.type === "disease" &&
      !a.resolved &&
      !treatedAlertIds.includes(a.id)
  );

  const handlePredict = async () => {
    if (parcels.length === 0) {
      alert("Aucune parcelle disponible pour l'analyse.");
      return;
    }

    setLoading(true);

    try {
      const parcel = parcels[0];

      const response = await axios.post("http://127.0.0.1:5001/predict", {
        crop: parcel.crop,
        temperature: weather.temperature,
        humidity: weather.humidity,
        soilMoisture: parcel.soilParams.humidity,
        ph: parcel.soilParams.ph,
      });

      setClimateRisk(response.data);
    } catch (error) {
      alert("Vérifiez que le serveur IA fonctionne.");
    }

    setLoading(false);
  };

  const handleMarkAsTreated = (alertId: string) => {
    setTreatedAlertIds((prev) => [...prev, alertId]);
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    setImageFile(file);
    setImageResult(null);
    setImageError(null);

    if (!file) {
      setImagePreview(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handleImageAnalyze = async () => {
    if (!imageFile) {
      setImageError("Ajoutez une image de feuille ou de plante avant l'analyse.");
      return;
    }

    setImageLoading(true);
    setImageError(null);
    setImageResult(null);

    try {
      const formData = new FormData();
      formData.append("image", imageFile);

      const response = await axios.post(
        "http://127.0.0.1:5001/api/disease-image-analyze",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setImageResult(response.data);
    } catch (error) {
      setImageError("Analyse impossible. Verifiez le serveur IA et le modele.");
    }

    setImageLoading(false);
  };

  const handleGenerateReport = () => {
    const highRisks = DISEASE_RISKS.filter((risk) => risk.riskLevel >= 50);
    const criticalParcels = parcels.filter(
      (parcel) => parcel.soilParams.humidity >= 60 || parcel.status === "alert"
    );

    setReport(
      [
        `Rapport phytosanitaire généré le ${new Date().toLocaleString("fr-FR")}.`,
        `Alertes maladie actives: ${diseaseAlerts.length}.`,
        `Cultures à surveiller: ${
          criticalParcels.map((parcel) => parcel.name).join(", ") ||
          "aucune priorité immédiate"
        }.`,
        `Risques principaux: ${highRisks
          .map((risk) => `${risk.disease} (${risk.riskLevel}%)`)
          .join(", ")}.`,
        "Recommandation expert: renforcer la surveillance, vérifier les conditions météo et appliquer les mesures préventives adaptées.",
      ].join("\n")
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h2 style={{ color: "#fff", fontSize: 18, fontWeight: 700, margin: "0 0 4px" }}>
          Prévention des Maladies
        </h2>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
          Détection IA des conditions critiques · recommandations phytosanitaires
        </p>
      </div>

      {weatherLoading ? (
        <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: 12, border: "1px dashed rgba(96,165,250,0.3)", padding: "12px 18px", color: "#475569", fontSize: 13 }}>
          Chargement météo...
        </div>
      ) : isLive ? (
        <div style={{ background: "rgba(96,165,250,0.08)", borderRadius: 12, border: "1px solid rgba(96,165,250,0.3)", padding: "14px 18px" }}>
          <div style={{ color: "#60a5fa", fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
            Météo Gafsa — Temps réel
          </div>
          <div style={{ display: "flex", gap: 24, color: "#cbd5e1", fontSize: 13, flexWrap: "wrap" }}>
            <span>Température: <strong>{weather.temperature}°C</strong></span>
            <span>Humidité: <strong>{weather.humidity}%</strong></span>
            <span>Vent: <strong>{weather.windSpeed} m/s</strong></span>
            {weather.description && <span>{weather.description}</span>}
          </div>
        </div>
      ) : (
        <div style={{ background: "rgba(251,146,60,0.08)", borderRadius: 12, border: "1px solid rgba(251,146,60,0.3)", padding: "12px 18px", color: "#fb923c", fontSize: 13 }}>
          Météo indisponible — données locales utilisées
        </div>
      )}

      <div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 10 }}>
          <h3 style={{ color: "#f87171", fontSize: 13, fontWeight: 600, margin: 0, textTransform: "uppercase", letterSpacing: 1 }}>
            Alertes maladie actives ({diseaseAlerts.length})
          </h3>
          <button
            type="button"
            onClick={handleGenerateReport}
            style={{ background: "rgba(96,165,250,0.14)", border: "1px solid rgba(96,165,250,0.35)", color: "#60a5fa", borderRadius: 8, padding: "8px 12px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
          >
            Générer rapport
          </button>
        </div>

        {diseaseAlerts.length === 0 ? (
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.07)", padding: "14px 16px", color: "#94a3b8", fontSize: 13 }}>
            Aucune alerte maladie active.
          </div>
        ) : (
          diseaseAlerts.map((a) => (
            <div key={a.id} style={{ background: "rgba(248,113,113,0.08)", borderRadius: 12, border: "1px solid rgba(248,113,113,0.3)", padding: "14px 16px", marginBottom: 8, display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "center" }}>
              <div>
                <div style={{ color: "#f87171", fontWeight: 700, marginBottom: 4 }}>{a.message}</div>
                <div style={{ color: "#64748b", fontSize: 11 }}>
                  {new Date(a.timestamp).toLocaleString("fr-FR")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleMarkAsTreated(a.id)}
                style={{ background: "rgba(74,222,128,0.12)", border: "1px solid rgba(74,222,128,0.35)", color: "#4ade80", borderRadius: 8, padding: "8px 10px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
              >
                Marquer traité
              </button>
            </div>
          ))
        )}
      </div>

      <div>
        <h3 style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, margin: "0 0 12px", textTransform: "uppercase", letterSpacing: 1 }}>
          Matrice de risques — cultures en cours
        </h3>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {DISEASE_RISKS.map((d) => (
            <div key={d.disease} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 14, border: `1px solid ${d.color}33`, padding: "18px", display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "center" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <span style={{ color: "#fff", fontWeight: 700, fontSize: 15 }}>{d.disease}</span>
                  <span style={{ background: "rgba(255,255,255,0.08)", color: "#94a3b8", borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>
                    {d.crop}
                  </span>
                </div>
                <div style={{ color: "#64748b", fontSize: 12 }}>Conditions: {d.conditions}</div>
                <div style={{ color: "#6ee7b7", fontSize: 12 }}>Prévention: {d.prevention}</div>
              </div>

              <div style={{ textAlign: "center", minWidth: 80 }}>
                <div style={{ width: 72, height: 72, borderRadius: "50%", background: `conic-gradient(${d.color} ${d.riskLevel * 3.6}deg, rgba(255,255,255,0.07) 0deg)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#0f2d1a", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ color: d.color, fontWeight: 700, fontSize: 16 }}>{d.riskLevel}%</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {report && (
        <div style={{ background: "rgba(96,165,250,0.08)", borderRadius: 14, border: "1px solid rgba(96,165,250,0.3)", padding: "18px" }}>
          <h3 style={{ color: "#60a5fa", fontSize: 15, fontWeight: 700, margin: "0 0 10px" }}>
            Rapport phytosanitaire
          </h3>
          <pre style={{ whiteSpace: "pre-wrap", margin: 0, color: "#cbd5e1", fontSize: 13, lineHeight: 1.6, fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
            {report}
          </pre>
        </div>
      )}

      <div style={{ background: "rgba(167,139,250,0.05)", borderRadius: 14, border: "1px dashed rgba(167,139,250,0.3)", padding: "24px", textAlign: "center" }}>
        <div style={{ fontSize: 36, marginBottom: 10 }}>🧠</div>
        <div style={{ color: "#64748b", fontSize: 12, marginBottom: 14 }}>
          {isLive
            ? `Analyse avec météo réelle — ${weather.temperature}°C · ${weather.humidity}% humidité`
            : "Météo non disponible — valeurs par défaut utilisées"}
        </div>

        <button
          type="button"
          onClick={handlePredict}
          disabled={loading}
          style={{ background: "#a78bfa", border: "none", padding: "10px 24px", borderRadius: 8, color: "white", fontWeight: "bold", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}
        >
          {loading ? "Calcul en cours..." : "Lancer l'analyse IA"}
        </button>

        {climateRisk && (
          <div
            style={{
              marginTop: 15,
              background:
                climateRisk.severity === "critical"
                  ? "rgba(248,113,113,0.1)"
                  : climateRisk.severity === "warning"
                  ? "rgba(251,146,60,0.1)"
                  : "rgba(74,222,128,0.1)",
              border:
                climateRisk.severity === "critical"
                  ? "1px solid rgba(248,113,113,0.35)"
                  : climateRisk.severity === "warning"
                  ? "1px solid rgba(251,146,60,0.35)"
                  : "1px solid rgba(74,222,128,0.35)",
              borderRadius: 10,
              padding: "12px 14px",
              color: "#e2e8f0",
              textAlign: "left",
              fontSize: 13,
            }}
          >
            <strong
              style={{
                color:
                  climateRisk.severity === "critical"
                    ? "#f87171"
                    : climateRisk.severity === "warning"
                    ? "#fb923c"
                    : "#4ade80",
              }}
            >
              {climateRisk.alert_title} — {climateRisk.risk_percent}%
            </strong>

            <div style={{ marginTop: 6, color: "#cbd5e1" }}>
              {climateRisk.message}
            </div>

            <div style={{ marginTop: 6, color: "#6ee7b7" }}>
              Recommandation: {climateRisk.recommendation}
            </div>
          </div>
        )}

        <div style={{ marginTop: 22, paddingTop: 20, borderTop: "1px solid rgba(167,139,250,0.2)", textAlign: "left" }}>
          <h3 style={{ color: "#c4b5fd", fontSize: 15, fontWeight: 700, margin: "0 0 12px" }}>
            Analyse d'image
          </h3>

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 180px) minmax(0, 1fr)", gap: 16, alignItems: "stretch" }}>
            <label style={{ minHeight: 150, borderRadius: 12, border: "1px dashed rgba(196,181,253,0.45)", background: "rgba(15,23,42,0.42)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", cursor: "pointer" }}>
              {imagePreview ? (
                <img src={imagePreview} alt="Image de plante selectionnee" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <span style={{ color: "#94a3b8", fontSize: 12, textAlign: "center", padding: 16 }}>
                  Choisir une image
                </span>
              )}
              <input type="file" accept="image/*" onChange={handleImageChange} style={{ display: "none" }} />
            </label>

            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
              <div style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.5 }}>
                Le modele analyse une image de plante en 224x224 et estime si une anomalie est visible.
              </div>

              <button
                type="button"
                onClick={handleImageAnalyze}
                disabled={imageLoading}
                style={{ alignSelf: "flex-start", background: "#22c55e", border: "none", padding: "10px 18px", borderRadius: 8, color: "#052e16", fontWeight: "bold", cursor: imageLoading ? "not-allowed" : "pointer", opacity: imageLoading ? 0.7 : 1 }}
              >
                {imageLoading ? "Analyse en cours..." : "Analyser l'image"}
              </button>

              {imageError && (
                <div style={{ color: "#f87171", fontSize: 13 }}>
                  {imageError}
                </div>
              )}

              {imageResult && (
                <div
                  style={{
                    background:
                      imageResult.status === "anomaly"
                        ? "rgba(248,113,113,0.1)"
                        : "rgba(74,222,128,0.1)",
                    border:
                      imageResult.status === "anomaly"
                        ? "1px solid rgba(248,113,113,0.35)"
                        : "1px solid rgba(74,222,128,0.35)",
                    borderRadius: 10,
                    padding: "12px 14px",
                    color: "#e2e8f0",
                    fontSize: 13,
                  }}
                >
                  <strong style={{ color: imageResult.status === "anomaly" ? "#f87171" : "#4ade80" }}>
                    {imageResult.label}
                  </strong>
                 <div style={{ marginTop: 4, color: "#94a3b8" }}>
                   Confiance: {(imageResult.confidence * 100).toFixed(1)}% ·
                    Score diagnostic:{" "}
                    {(imageResult.confidence * 100).toFixed(1)}%
                 </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}