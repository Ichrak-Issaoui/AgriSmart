import { useState, useRef } from "react";
import axios from "axios";
import { Parcel, Alert, WeatherData } from "../types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const DISEASE_RISKS = [
  { disease: "Mildiou (Phytophthora)", crop: "Tomate", riskLevel: 72, conditions: "Humidité élevée + T° 18-22°C", prevention: "Bouillie bordelaise, drainage amélioré", color: "#f87171" },
  { disease: "Oïdium", crop: "Blé dur", riskLevel: 45, conditions: "Températures douces, faible hygrométrie", prevention: "Soufre micronisé, variétés résistantes", color: "#fb923c" },
  { disease: "Cercosporiose", crop: "Olivier", riskLevel: 30, conditions: "Pluies fréquentes en automne", prevention: "Cuivre, taille d'aération", color: "#facc15" },
];

const API_BASE = "http://127.0.0.1:5001";

interface Props {
  parcels: Parcel[];
  alerts: Alert[];
  weather: WeatherData & { isLive?: boolean; description?: string };
  weatherLoading: boolean;
  onAlertCreated: () => Promise<void>;
}
type ClimateResult = {
  risk_level: number;
  risk_percent: number;
  risk_label: string;
  severity: string;
  alert_title: string;
  probable_issue: string;
  factors: string[];
  message: string;
  recommendation: string;
};

type ImageResult = {
  label: string;
  status: "healthy" | "anomaly";
  confidence: number;
  anomaly_probability: number;
  top_predictions: { label: string; confidence: number }[];
};

export default function DiseasePrevention({ parcels, alerts, weather, weatherLoading , onAlertCreated

}: 
Props) {
  const [selectedParcelId, setSelectedParcelId] = useState<string>(parcels[0]?.id ?? "");
  const [climateResult, setClimateResult] = useState<ClimateResult | null>(null);
  const [climateLoading, setClimateLoading] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageResult, setImageResult] = useState<ImageResult | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [treatedAlertIds, setTreatedAlertIds] = useState<string[]>([]);
  const [report, setReport] = useState<string | null>(null);

  const isLive = weather.isLive;
  const diseaseAlerts = alerts.filter((a) => a.type === "disease" && !a.resolved && !treatedAlertIds.includes(a.id));

  const severityColor: Record<string, string> = { critical: "#f87171", warning: "#fb923c", info: "#60a5fa" };

  const handlePredict = async () => {
    const parcel = parcels.find((p) => p.id === selectedParcelId);
    if (!parcel) return;
    setClimateLoading(true);
    setClimateResult(null);
    try {
      const res = await axios.post(`${API_BASE}/predict`, {
        crop: parcel.crop,
        temperature: weather.temperature,
        humidity: weather.humidity,
        soilMoisture: parcel.soilParams.humidity,
        ph: parcel.soilParams.ph,
      });
      setClimateResult(res.data);
 
      if (res.data.severity === "critical" || res.data.severity === "warning") {
        const newAlert = {
          id: Math.random().toString(36).slice(2, 9),
          parcelId: selectedParcelId,
          type: "disease",
          severity: res.data.severity,
          message: res.data.alert_title + " — " + res.data.probable_issue,
          timestamp: new Date().toISOString(),
          resolved: false,
        };
        try {
          await axios.post(`${API_BASE}/alerts`, newAlert);
          await onAlertCreated();
        } catch {
          console.error("MongoDB offline");
        }
      }
    } catch {
      alert("Vérifiez que le serveur IA fonctionne.");
    }
    setClimateLoading(false);
  };
 
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImageResult(null);
    setImageError(null);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };
 
  const handleImageAnalyze = async () => {
    if (!imageFile) return;
    setImageLoading(true);
    setImageError(null);
    setImageResult(null);
    try {
      const formData = new FormData();
      formData.append("image", imageFile);
      const res = await axios.post(`${API_BASE}/api/disease-image-analyze`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setImageResult(res.data);
    } catch {
      setImageError("Erreur lors de l'analyse. Vérifiez que le serveur Flask est actif.");
    }
    setImageLoading(false);
  };
 

const handleGenerateReport = () => {
  // 1. تعريف المتغيرات المطلوبة
  const highRisks = DISEASE_RISKS.filter((r) => r.riskLevel >= 50);
  const criticalParcels = parcels.filter((p) => p.soilParams.humidity >= 60 || p.status === "alert");

  // 2. إنشاء مستند PDF
  const doc = new jsPDF();

  // 3. إضافة العنوان والبيانات الأساسية
  doc.setFontSize(18);
  doc.setTextColor(40);
  doc.text("Rapport Phytosanitaire AgriSmart", 14, 20);
  
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`Date: ${new Date().toLocaleString("fr-FR")}`, 14, 30);

  // 4. إنشاء الجدول (باستخدام الدالة المستوردة autoTable)
  autoTable(doc, {
    startY: 40,
    head: [['Information', 'Détails']],
    body: [
      ['Alertes maladie actives', diseaseAlerts.length.toString()],
      ['Cultures à surveiller', criticalParcels.map((p) => p.name).join(", ") || "Aucune"],
      ['Risques principaux', highRisks.map((r) => `${r.disease} (${r.riskLevel}%)`).join(", ")],
    ],
    // تحسين جمالي بسيط للجدول
    headStyles: { fillColor: [74, 222, 128] }, // اللون الأخضر الخاص بك
    alternateRowStyles: { fillColor: [240, 240, 240] },
  });

  // 5. إضافة ملاحظة الخبير في الأسفل
  const finalY = (doc as any).lastAutoTable.finalY || 60; // الحصول على موضع نهاية الجدول
  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text("Recommandation expert:", 14, finalY + 10);
  doc.setFont("helvetica", "italic");
  doc.text("Renforcer la surveillance et appliquer les mesures préventives adaptées.", 14, finalY + 18);

  // 6. حفظ الملف
  doc.save("Rapport_Phytosanitaire.pdf");
};

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* Header */}
      <div>
        <h2 style={{ color: "#fff", fontSize: 18, fontWeight: 700, margin: "0 0 4px" }}>Prévention des Maladies</h2>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>Détection IA des conditions critiques · recommandations phytosanitaires</p>
      </div>

      {/* Météo */}
      {weatherLoading ? (
        <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: 12, border: "1px dashed rgba(96,165,250,0.3)", padding: "12px 18px", color: "#475569", fontSize: 13 }}>Chargement météo...</div>
      ) : isLive ? (
        <div style={{ background: "rgba(96,165,250,0.08)", borderRadius: 12, border: "1px solid rgba(96,165,250,0.3)", padding: "14px 18px" }}>
          <div style={{ color: "#60a5fa", fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Météo Gafsa — Temps réel</div>
          <div style={{ display: "flex", gap: 24, color: "#cbd5e1", fontSize: 13, flexWrap: "wrap" }}>
            <span>Température: <strong>{weather.temperature}°C</strong></span>
            <span>Humidité: <strong>{weather.humidity}%</strong></span>
            <span>Vent: <strong>{weather.windSpeed} m/s</strong></span>
            {weather.description && <span>{weather.description}</span>}
          </div>
        </div>
      ) : (
        <div style={{ background: "rgba(251,146,60,0.08)", borderRadius: 12, border: "1px solid rgba(251,146,60,0.3)", padding: "12px 18px", color: "#fb923c", fontSize: 13 }}>Météo indisponible — données locales utilisées</div>
      )}

      {/* Alertes */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 10 }}>
          <h3 style={{ color: "#f87171", fontSize: 13, fontWeight: 600, margin: 0, textTransform: "uppercase", letterSpacing: 1 }}>Alertes maladie actives ({diseaseAlerts.length})</h3>
          <button type="button" onClick={handleGenerateReport} style={{ background: "rgba(96,165,250,0.14)", border: "1px solid rgba(96,165,250,0.35)", color: "#60a5fa", borderRadius: 8, padding: "8px 12px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>Générer rapport</button>
        </div>
        {diseaseAlerts.length === 0 ? (
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.07)", padding: "14px 16px", color: "#94a3b8", fontSize: 13 }}>Aucune alerte maladie active.</div>
        ) : diseaseAlerts.map((a) => (
          <div key={a.id} style={{ background: "rgba(248,113,113,0.08)", borderRadius: 12, border: "1px solid rgba(248,113,113,0.3)", padding: "14px 16px", marginBottom: 8, display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "center" }}>
            <div>
              <div style={{ color: "#f87171", fontWeight: 700, marginBottom: 4 }}>{a.message}</div>
              <div style={{ color: "#64748b", fontSize: 11 }}>{new Date(a.timestamp).toLocaleString("fr-FR")}</div>
            </div>
            <button type="button" onClick={() => setTreatedAlertIds((prev) => [...prev, a.id])} style={{ background: "rgba(74,222,128,0.12)", border: "1px solid rgba(74,222,128,0.35)", color: "#4ade80", borderRadius: 8, padding: "8px 10px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>Marquer traité</button>
          </div>
        ))}
      </div>

      {/* Matrice risques */}
      <div>
        <h3 style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, margin: "0 0 12px", textTransform: "uppercase", letterSpacing: 1 }}>Matrice de risques — cultures en cours</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {DISEASE_RISKS.map((d) => (
            <div key={d.disease} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 14, border: `1px solid ${d.color}33`, padding: "18px", display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "center" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <span style={{ color: "#fff", fontWeight: 700, fontSize: 15 }}>{d.disease}</span>
                  <span style={{ background: "rgba(255,255,255,0.08)", color: "#94a3b8", borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>{d.crop}</span>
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

      {/* Rapport */}
      {report && (
        <div style={{ background: "rgba(96,165,250,0.08)", borderRadius: 14, border: "1px solid rgba(96,165,250,0.3)", padding: "18px" }}>
          <h3 style={{ color: "#60a5fa", fontSize: 15, fontWeight: 700, margin: "0 0 10px" }}>Rapport phytosanitaire</h3>
          <pre style={{ whiteSpace: "pre-wrap", margin: 0, color: "#cbd5e1", fontSize: 13, lineHeight: 1.6, fontFamily: "'Segoe UI', system-ui, sans-serif" }}>{report}</pre>
        </div>
      )}

      {/* ── Analyse IA Climat ── */}
      <div style={{ background: "rgba(167,139,250,0.05)", borderRadius: 14, border: "1px dashed rgba(167,139,250,0.3)", padding: "24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <span style={{ fontSize: 24 }}>🧠</span>
          <h3 style={{ color: "#a78bfa", fontSize: 16, fontWeight: 700, margin: 0 }}>Analyse IA — Risque climatique & sol</h3>
        </div>
        <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>Sélectionnez une parcelle pour analyser le risque phytosanitaire selon la météo et les paramètres du sol.</p>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
          <select value={selectedParcelId} onChange={(e) => { setSelectedParcelId(e.target.value); setClimateResult(null); }}
            style={{ padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", color: "#e2e8f0", fontSize: 13, cursor: "pointer", outline: "none" }}>
            {parcels.map((p) => (
              <option key={p.id} value={p.id} style={{ background: "#0f2d1a" }}>{p.name} — {p.crop}</option>
            ))}
          </select>
          <button type="button" onClick={handlePredict} disabled={climateLoading}
            style={{ background: "#a78bfa", border: "none", padding: "10px 24px", borderRadius: 8, color: "white", fontWeight: "bold", cursor: climateLoading ? "not-allowed" : "pointer", opacity: climateLoading ? 0.7 : 1 }}>
            {climateLoading ? "Calcul en cours..." : "Lancer l'analyse IA"}
          </button>
        </div>

        {climateResult && (
          <div style={{ background: `${severityColor[climateResult.severity] ?? "#60a5fa"}11`, border: `1px solid ${severityColor[climateResult.severity] ?? "#60a5fa"}44`, borderRadius: 12, padding: "18px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 56, height: 56, borderRadius: "50%", background: `conic-gradient(${severityColor[climateResult.severity]} ${climateResult.risk_level * 360}deg, rgba(255,255,255,0.07) 0deg)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 40, height: 40, borderRadius: "50%", background: "#0f2d1a", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ color: severityColor[climateResult.severity], fontWeight: 800, fontSize: 12 }}>{climateResult.risk_percent}%</span>
                </div>
              </div>
              <div>
                <div style={{ color: severityColor[climateResult.severity], fontWeight: 800, fontSize: 16 }}>{climateResult.alert_title}</div>
                <div style={{ color: "#64748b", fontSize: 12 }}>Risque {climateResult.risk_label} · {climateResult.probable_issue}</div>
              </div>
            </div>
            {climateResult.factors.length > 0 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                {climateResult.factors.map((f, i) => (
                  <span key={i} style={{ background: "rgba(255,255,255,0.07)", color: "#94a3b8", borderRadius: 6, padding: "3px 8px", fontSize: 11 }}>{f}</span>
                ))}
              </div>
            )}
            <div style={{ color: "#cbd5e1", fontSize: 13, lineHeight: 1.6, background: "rgba(0,0,0,0.15)", borderRadius: 8, padding: "10px 14px" }}>
              <strong style={{ color: "#94a3b8" }}>Recommandation:</strong> {climateResult.recommendation}
            </div>
          </div>
        )}
      </div>

      {/* ── Analyse image plante ── */}
      <div style={{ background: "rgba(74,222,128,0.04)", borderRadius: 14, border: "1px solid rgba(74,222,128,0.2)", padding: "24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <span style={{ fontSize: 24 }}>🌿</span>
          <h3 style={{ color: "#4ade80", fontSize: 16, fontWeight: 700, margin: 0 }}>Analyse d'image — Détection de maladie</h3>
        </div>
        <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 18px" }}>Prenez une photo de la feuille ou de la plante. L'IA analyse l'image et détecte la présence d'une maladie.</p>

        <div onClick={() => fileInputRef.current?.click()}
          style={{ border: "2px dashed rgba(74,222,128,0.35)", borderRadius: 12, padding: "24px", textAlign: "center", cursor: "pointer", marginBottom: 16, background: "rgba(0,0,0,0.12)" }}>
          {imagePreview ? (
            <img src={imagePreview} alt="preview" style={{ maxHeight: 200, maxWidth: "100%", borderRadius: 8, objectFit: "contain" }} />
          ) : (
            <><div style={{ fontSize: 32, marginBottom: 8 }}>📷</div><div style={{ color: "#94a3b8", fontSize: 13 }}>Cliquez pour sélectionner une image (JPG, PNG)</div></>
          )}
        </div>

        <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={handleImageChange} />

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={handleImageAnalyze} disabled={!imageFile || imageLoading}
            style={{ background: imageFile ? "linear-gradient(135deg, #4ade80, #16a34a)" : "rgba(255,255,255,0.06)", border: "none", padding: "10px 20px", borderRadius: 8, color: imageFile ? "#000" : "#64748b", fontWeight: 700, fontSize: 13, cursor: imageFile && !imageLoading ? "pointer" : "not-allowed" }}>
            {imageLoading ? "Analyse en cours..." : "Analyser l'image"}
          </button>
          {imagePreview && (
            <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); setImageResult(null); setImageError(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
              style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.3)", padding: "10px 16px", borderRadius: 8, color: "#f87171", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              Effacer
            </button>
          )}
        </div>

        {imageError && (
          <div style={{ marginTop: 14, background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.3)", borderRadius: 10, padding: "12px 14px", color: "#fca5a5", fontSize: 13 }}>{imageError}</div>
        )}

        {imageResult && (
          <div style={{ marginTop: 18, background: imageResult.status === "healthy" ? "rgba(74,222,128,0.08)" : "rgba(248,113,113,0.08)", border: `1px solid ${imageResult.status === "healthy" ? "rgba(74,222,128,0.3)" : "rgba(248,113,113,0.3)"}`, borderRadius: 12, padding: "18px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <span style={{ fontSize: 32 }}>{imageResult.status === "healthy" ? "✅" : "🔴"}</span>
              <div>
                <div style={{ color: imageResult.status === "healthy" ? "#4ade80" : "#f87171", fontWeight: 800, fontSize: 16 }}>{imageResult.label}</div>
                <div style={{ color: "#64748b", fontSize: 12 }}>Confiance: {(imageResult.confidence * 100).toFixed(1)}%</div>
              </div>
            </div>
          {(imageResult.top_predictions ?? []).length > 0 && (
              <div>
                <div style={{ color: "#94a3b8", fontSize: 12, marginBottom: 8, fontWeight: 600 }}>TOP 3 PRÉDICTIONS</div>
                {(imageResult.top_predictions ?? []).map((p, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "6px 10px", background: "rgba(0,0,0,0.15)", borderRadius: 6, marginBottom: 4 }}>
                    <span style={{ color: "#cbd5e1", fontSize: 12 }}>{p.label}</span>
                    <span style={{ color: "#4ade80", fontSize: 12, fontWeight: 700 }}>{(p.confidence * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}