import { useState, useCallback } from "react";

// ── Types ──────────────────────────────────────────────────────
const MOCK_USERS = [
  { id: "u1", name: "Ahmed Ben Salah", role: "farmer", email: "ahmed@farm.tn" },
  { id: "u2", name: "Dr. Leila Mansour", role: "expert", email: "leila@agri.tn" },
  { id: "u3", name: "Admin Système", role: "admin", email: "admin@agri.tn" },
];

const MOCK_PARCELS = [
  { id: "p1", name: "Parcelle Nord", crop: "Blé dur", areaha: 4.2, soilParams: { humidity: 38, fertility: 72, type: "loamy", ph: 6.8 }, plantedDate: "2026-01-15", expectedHarvest: "2026-06-20", status: "growing", irrigationSchedule: "Tous les 3 jours" },
  { id: "p2", name: "Parcelle Sud", crop: "Olivier", areaha: 6.8, soilParams: { humidity: 21, fertility: 55, type: "sandy", ph: 7.2 }, plantedDate: "2025-03-10", expectedHarvest: "2026-10-15", status: "alert", irrigationSchedule: "Hebdomadaire" },
  { id: "p3", name: "Parcelle Est", crop: "Tomate", areaha: 1.5, soilParams: { humidity: 62, fertility: 88, type: "loamy", ph: 6.5 }, plantedDate: "2026-03-01", expectedHarvest: "2026-07-01", status: "growing", irrigationSchedule: "Quotidien" },
  { id: "p4", name: "Parcelle Ouest", crop: "Orge", areaha: 3.1, soilParams: { humidity: 45, fertility: 60, type: "clay", ph: 7.0 }, plantedDate: "2026-02-01", expectedHarvest: "2026-07-10", status: "harvesting" },
];

const MOCK_ALERTS = [
  { id: "a1", parcelId: "p2", type: "drought", severity: "critical", message: "Humidité du sol critique (21%) — Parcelle Sud. Irrigation urgente.", timestamp: "2026-05-24T08:00:00Z", resolved: false },
  { id: "a2", parcelId: "p1", type: "nutrient", severity: "warning", message: "Carence en azote détectée — Parcelle Nord. Fertilisation conseillée.", timestamp: "2026-05-23T14:30:00Z", resolved: false },
  { id: "a3", parcelId: "p4", type: "harvest", severity: "info", message: "Parcelle Ouest: récolte prévue dans 16 jours. Préparer les équipements.", timestamp: "2026-05-24T06:00:00Z", resolved: false },
  { id: "a4", parcelId: "p3", type: "disease", severity: "warning", message: "Risque de mildiou — Parcelle Est (humidité élevée + températures douces).", timestamp: "2026-05-22T09:00:00Z", resolved: false },
];

const MOCK_WEATHER = {
  temperature: 28, humidity: 55, rainfall: 2, windSpeed: 14,
  forecast: [
    { date: "2026-05-25", tempMax: 31, rainfall: 0, condition: "sunny" },
    { date: "2026-05-26", tempMax: 29, rainfall: 5, condition: "cloudy" },
    { date: "2026-05-27", tempMax: 24, rainfall: 18, condition: "rainy" },
    { date: "2026-05-28", tempMax: 22, rainfall: 8, condition: "rainy" },
    { date: "2026-05-29", tempMax: 27, rainfall: 0, condition: "sunny" },
  ],
};

const MOCK_RECS = [
  { id: "r1", parcelId: "p2", type: "irrigation", priority: "high", title: "Irrigation immédiate requise", detail: "L'humidité du sol est à 21%, sous le seuil critique de 30% pour l'olivier. Appliquer 35mm d'eau dès maintenant.", generatedAt: "2026-05-24T08:01:00Z", aiConfidence: 94 },
  { id: "r2", parcelId: "p1", type: "fertilization", priority: "medium", title: "Fertilisation azotée recommandée", detail: "Apporter 80 kg/ha d'urée (46% N) en deux fractions pour corriger la carence détectée.", generatedAt: "2026-05-23T14:35:00Z", aiConfidence: 87 },
  { id: "r3", parcelId: "p3", type: "disease_prevention", priority: "medium", title: "Prévention mildiou — Tomate", detail: "Appliquer un fongicide préventif à base de cuivre (Bouillie bordelaise) avant les pluies du 27 mai.", generatedAt: "2026-05-22T09:05:00Z", aiConfidence: 79 },
  { id: "r4", parcelId: "p4", type: "harvest", priority: "low", title: "Planifier la récolte de l'orge", detail: "Programmer la moissonneuse-batteuse pour le 9–11 juin. Surveiller le taux d'humidité des grains (cible: <14%).", generatedAt: "2026-05-24T06:05:00Z", aiConfidence: 91 },
];

const MOCK_HISTORY = [
  { id: "h1", parcelId: "p1", action: "Irrigation appliquée — 25mm", performedBy: "Ahmed Ben Salah", timestamp: "2026-05-20T07:00:00Z", outcome: "Humidité remontée à 45%", matched: true },
  { id: "h2", parcelId: "p3", action: "Fertilisation NPK 15-15-15", recommendationId: "r2", performedBy: "Ahmed Ben Salah", timestamp: "2026-05-18T09:00:00Z", outcome: "Croissance normale observée", matched: true },
  { id: "h3", parcelId: "p2", action: "Inspection manuelle des racines", performedBy: "Dr. Leila Mansour", timestamp: "2026-05-15T10:00:00Z", outcome: "Aucun signe de maladie racinaire", matched: false },
];

// ── Helpers ─────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2, 9);
const STATUS_C = { growing: "#4ade80", harvesting: "#facc15", idle: "#94a3b8", alert: "#f87171" };
const STATUS_L = { growing: "En croissance", harvesting: "Récolte", idle: "En repos", alert: "⚠ Alerte" };
const SEV_C = { critical: "#f87171", warning: "#fb923c", info: "#60a5fa" };
const WX_I = { sunny: "☀️", cloudy: "⛅", rainy: "🌧️", stormy: "⛈️" };
const TYPE_I = { irrigation: "💧", fertilization: "🌱", harvest: "🌾", disease_prevention: "🛡️", pesticide: "🧪" };
const PRIO_S = {
  high: { border: "rgba(248,113,113,0.4)", text: "#f87171" },
  medium: { border: "rgba(251,146,60,0.4)", text: "#fb923c" },
  low: { border: "rgba(148,163,184,0.3)", text: "#94a3b8" },
};
const ROLE_L = { farmer: "Agriculteur", expert: "Expert", admin: "Administrateur" };
const ROLE_C = { farmer: "#4ade80", expert: "#60a5fa", admin: "#f472b6" };
const DEMO_ACC = [
  { label: "Agriculteur", email: "ahmed@farm.tn", color: "#4ade80" },
  { label: "Expert", email: "leila@agri.tn", color: "#60a5fa" },
  { label: "Admin", email: "admin@agri.tn", color: "#f472b6" },
];
const NAV = [
  { id: "dashboard", icon: "📊", label: "Tableau de bord", roles: ["farmer", "expert", "admin"] },
  { id: "parcels", icon: "🌍", label: "Parcelles", roles: ["farmer", "expert", "admin"] },
  { id: "actions", icon: "🤖", label: "Centre IA", roles: ["farmer", "expert", "admin"] },
  { id: "history", icon: "📋", label: "Historique", roles: ["farmer", "expert", "admin"] },
  { id: "disease", icon: "🛡️", label: "Prévention", roles: ["expert", "admin"] },
];

const s = (obj) => obj; // inline style passthrough

// ── LOGIN ────────────────────────────────────────────────────────
function LoginPage({ onLogin, loading, error }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("demo");
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0f2d1a,#1a4a2e,#0d1f12)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Segoe UI',system-ui,sans-serif", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ width: 68, height: 68, borderRadius: "50%", background: "linear-gradient(135deg,#4ade80,#22c55e)", margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, boxShadow: "0 0 40px rgba(74,222,128,0.4)" }}>🌾</div>
          <h1 style={{ color: "#fff", fontSize: 24, fontWeight: 700, margin: "0 0 4px" }}>AgriAgent</h1>
          <p style={{ color: "#6ee7b7", margin: 0, fontSize: 12 }}>Agent Intelligent pour la Gestion Agricole</p>
        </div>
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 20, border: "1px solid rgba(255,255,255,0.1)", padding: "32px 28px", backdropFilter: "blur(12px)" }}>
          <h2 style={{ color: "#fff", margin: "0 0 20px", fontSize: 17, fontWeight: 600 }}>Connexion</h2>
          <p style={{ color: "#86efac", fontSize: 10, margin: "0 0 6px", textTransform: "uppercase", letterSpacing: 1 }}>Comptes de démonstration</p>
          <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>
            {DEMO_ACC.map(a => (
              <button key={a.email} onClick={() => setEmail(a.email)} style={{ flex: 1, padding: "6px 2px", borderRadius: 8, border: "none", background: email === a.email ? a.color : "rgba(255,255,255,0.08)", color: email === a.email ? "#000" : "#ccc", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>{a.label}</button>
            ))}
          </div>
          {[["Email", email, setEmail, "email", "votre@email.tn"], ["Mot de passe", pw, setPw, "password", "••••••••"]].map(([label, val, set, type, ph]) => (
            <div key={label} style={{ marginBottom: 12 }}>
              <label style={{ color: "#86efac", fontSize: 11, fontWeight: 600, display: "block", marginBottom: 5 }}>{label}</label>
              <input type={type} value={val} onChange={e => set(e.target.value)} placeholder={ph}
                style={{ width: "100%", padding: "10px 12px", borderRadius: 10, boxSizing: "border-box", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", fontSize: 13, outline: "none" }} />
            </div>
          ))}
          {error && <p style={{ color: "#f87171", fontSize: 12, margin: "6px 0" }}>{error}</p>}
          <button onClick={() => onLogin(email, pw)} disabled={loading || !email}
            style={{ width: "100%", padding: "12px", marginTop: 12, borderRadius: 12, border: "none", background: loading || !email ? "rgba(74,222,128,0.3)" : "linear-gradient(135deg,#4ade80,#16a34a)", color: "#000", fontWeight: 700, fontSize: 14, cursor: loading || !email ? "not-allowed" : "pointer" }}>
            {loading ? "Connexion..." : "Se connecter"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── SIDEBAR ──────────────────────────────────────────────────────
function Sidebar({ view, setView, role, name, onLogout }) {
  const items = NAV.filter(n => n.roles.includes(role));
  return (
    <div style={{ width: 210, flexShrink: 0, height: "100vh", position: "sticky", top: 0, background: "rgba(0,0,0,0.3)", borderRight: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column", padding: "20px 0", backdropFilter: "blur(8px)" }}>
      <div style={{ padding: "0 16px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg,#4ade80,#22c55e)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🌾</div>
          <div><div style={{ color: "#fff", fontWeight: 700, fontSize: 13 }}>AgriAgent</div><div style={{ color: "#4ade80", fontSize: 9 }}>PFA 2026</div></div>
        </div>
      </div>
      <nav style={{ flex: 1, padding: "12px 10px", display: "flex", flexDirection: "column", gap: 3 }}>
        {items.map(item => {
          const active = view === item.id;
          return (
            <button key={item.id} onClick={() => setView(item.id)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 10px", borderRadius: 9, border: "none", background: active ? "rgba(74,222,128,0.15)" : "transparent", color: active ? "#4ade80" : "#64748b", fontWeight: active ? 600 : 400, fontSize: 12, cursor: "pointer", width: "100%", textAlign: "left", borderLeft: active ? "3px solid #4ade80" : "3px solid transparent", transition: "all 0.15s" }}>
              <span style={{ fontSize: 14 }}>{item.icon}</span>{item.label}
            </button>
          );
        })}
      </nav>
      <div style={{ padding: "14px 12px 0", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 10, padding: "10px", marginBottom: 8 }}>
          <div style={{ color: "#e2e8f0", fontWeight: 600, fontSize: 12, marginBottom: 3 }}>{name}</div>
          <span style={{ background: `${ROLE_C[role]}22`, color: ROLE_C[role], borderRadius: 5, padding: "2px 7px", fontSize: 9, fontWeight: 700 }}>{ROLE_L[role]}</span>
        </div>
        <button onClick={onLogout} style={{ width: "100%", padding: "7px", borderRadius: 7, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#475569", fontSize: 11, cursor: "pointer" }}>↩ Déconnexion</button>
      </div>
    </div>
  );
}

// ── DASHBOARD ────────────────────────────────────────────────────
function Dashboard({ parcels, alerts, weather, recs }) {
  const ua = alerts.filter(a => !a.resolved);
  const hp = recs.filter(r => r.priority === "high");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
        {[{ label: "Parcelles", value: parcels.length, icon: "🌍", color: "#4ade80" }, { label: "Alertes", value: ua.length, icon: "🔔", color: "#f87171" }, { label: "Recommandations IA", value: recs.length, icon: "🤖", color: "#60a5fa" }, { label: "Surface totale", value: `${parcels.reduce((a, p) => a + p.areaha, 0).toFixed(1)} ha`, icon: "📐", color: "#f59e0b" }].map(k => (
          <div key={k.label} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 14, border: `1px solid ${k.color}33`, padding: "18px 16px" }}>
            <div style={{ fontSize: 24 }}>{k.icon}</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: k.color, margin: "5px 0 2px" }}>{k.value}</div>
            <div style={{ color: "#94a3b8", fontSize: 11 }}>{k.label}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div>
          <h3 style={{ color: "#86efac", fontSize: 12, fontWeight: 600, margin: "0 0 10px", textTransform: "uppercase", letterSpacing: 1 }}>Parcelles</h3>
          {parcels.map(p => (
            <div key={p.id} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 11, border: `1px solid ${STATUS_C[p.status]}33`, padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div>
                <div style={{ color: "#fff", fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                <div style={{ color: "#64748b", fontSize: 11 }}>{p.crop} · {p.areaha} ha · 💧{p.soilParams.humidity}%</div>
              </div>
              <div style={{ background: `${STATUS_C[p.status]}22`, color: STATUS_C[p.status], borderRadius: 20, padding: "3px 9px", fontSize: 10, fontWeight: 600 }}>{STATUS_L[p.status]}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 14, border: "1px solid rgba(96,165,250,0.2)", padding: 16 }}>
            <h3 style={{ color: "#60a5fa", fontSize: 11, fontWeight: 600, margin: "0 0 10px", textTransform: "uppercase", letterSpacing: 1 }}>Météo · Sfax</h3>
            <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 36 }}>🌤️</span>
              <div><div style={{ fontSize: 28, fontWeight: 700, color: "#fff" }}>{weather.temperature}°C</div><div style={{ color: "#64748b", fontSize: 11 }}>💧{weather.humidity}% · 🌬️{weather.windSpeed}km/h</div></div>
            </div>
            <div style={{ display: "flex", gap: 5 }}>
              {weather.forecast.map(f => {
                const d = new Date(f.date);
                return (
                  <div key={f.date} style={{ flex: 1, textAlign: "center", background: "rgba(255,255,255,0.05)", borderRadius: 7, padding: "6px 2px" }}>
                    <div style={{ fontSize: 9, color: "#475569" }}>{d.toLocaleDateString("fr-FR", { weekday: "short" }).slice(0, 3)}</div>
                    <div style={{ fontSize: 14 }}>{WX_I[f.condition]}</div>
                    <div style={{ color: "#fff", fontSize: 10, fontWeight: 600 }}>{f.tempMax}°</div>
                    <div style={{ color: "#60a5fa", fontSize: 9 }}>{f.rainfall}mm</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <h3 style={{ color: "#f87171", fontSize: 11, fontWeight: 600, margin: "0 0 8px", textTransform: "uppercase", letterSpacing: 1 }}>🔔 Alertes ({ua.length})</h3>
            {ua.map(a => (
              <div key={a.id} style={{ background: `${SEV_C[a.severity]}11`, border: `1px solid ${SEV_C[a.severity]}33`, borderRadius: 9, padding: "9px 12px", marginBottom: 6 }}>
                <div style={{ color: SEV_C[a.severity], fontSize: 9, fontWeight: 700, marginBottom: 2 }}>{a.severity.toUpperCase()}</div>
                <div style={{ color: "#e2e8f0", fontSize: 11 }}>{a.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {hp.length > 0 && (
        <div>
          <h3 style={{ color: "#fbbf24", fontSize: 12, fontWeight: 600, margin: "0 0 10px", textTransform: "uppercase", letterSpacing: 1 }}>🤖 Recommandations IA — Priorité haute</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {hp.map(r => (
              <div key={r.id} style={{ background: "rgba(251,191,36,0.05)", borderRadius: 12, border: "1px solid rgba(251,191,36,0.25)", padding: "14px" }}>
                <div style={{ fontWeight: 600, color: "#fbbf24", marginBottom: 4 }}>{r.title}</div>
                <div style={{ color: "#cbd5e1", fontSize: 11, lineHeight: 1.5 }}>{r.detail}</div>
                <div style={{ marginTop: 6, color: "#6ee7b7", fontSize: 10 }}>Confiance IA: {r.aiConfidence}%</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── ACTION CENTER ────────────────────────────────────────────────
function ActionCenter({ recs, parcels, onLog, userName }) {
  const [sel, setSel] = useState(null);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(new Set());
  const getP = id => parcels.find(p => p.id === id)?.name ?? id;
  const confirm = () => {
    if (!sel) return;
    onLog({ parcelId: sel.parcelId, action: note || sel.title, recommendationId: sel.id, performedBy: userName, timestamp: new Date().toISOString(), matched: true });
    setDone(prev => new Set(prev).add(sel.id));
    setSel(null); setNote("");
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div><h2 style={{ color: "#fff", fontSize: 17, fontWeight: 700, margin: "0 0 3px" }}>Centre d'Action IA</h2><p style={{ color: "#64748b", fontSize: 12, margin: 0 }}>Recommandations de l'agent intelligent · confirmez vos interventions</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {recs.map(r => {
          const isDone = done.has(r.id);
          const ps = PRIO_S[r.priority];
          return (
            <div key={r.id} onClick={() => !isDone && setSel(r)} style={{ background: isDone ? "rgba(74,222,128,0.06)" : "rgba(255,255,255,0.04)", borderRadius: 13, border: `1px solid ${isDone ? "rgba(74,222,128,0.4)" : ps.border}`, padding: "16px", cursor: isDone ? "default" : "pointer", opacity: isDone ? 0.7 : 1, transition: "all 0.2s" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 22 }}>{TYPE_I[r.type] ?? "🤖"}</span>
                  <div><div style={{ color: "#fff", fontWeight: 600, fontSize: 13 }}>{r.title}</div><div style={{ color: "#64748b", fontSize: 10 }}>{getP(r.parcelId)}</div></div>
                </div>
                <div style={{ background: isDone ? "rgba(74,222,128,0.15)" : `${ps.text}22`, color: isDone ? "#4ade80" : ps.text, borderRadius: 20, padding: "2px 8px", fontSize: 9, fontWeight: 700 }}>{isDone ? "✓ Fait" : r.priority.toUpperCase()}</div>
              </div>
              <p style={{ color: "#94a3b8", fontSize: 11, lineHeight: 1.5, margin: "0 0 8px" }}>{r.detail}</p>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#475569" }}>
                <span>Confiance: <strong style={{ color: "#6ee7b7" }}>{r.aiConfidence}%</strong></span>
                {!isDone && <span style={{ color: "#4ade80", fontSize: 10 }}>▶ Cliquer pour confirmer</span>}
              </div>
            </div>
          );
        })}
      </div>
      {sel && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, backdropFilter: "blur(4px)" }} onClick={e => e.target === e.currentTarget && setSel(null)}>
          <div style={{ background: "#0f2d1a", borderRadius: 18, border: "1px solid rgba(74,222,128,0.3)", padding: 28, maxWidth: 460, width: "90%" }}>
            <h3 style={{ color: "#4ade80", margin: "0 0 8px" }}>Confirmer l'intervention</h3>
            <p style={{ color: "#cbd5e1", fontSize: 12, margin: "0 0 16px" }}>{sel.detail}</p>
            <label style={{ color: "#86efac", fontSize: 11, fontWeight: 600 }}>Note (optionnel)</label>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} placeholder="Ex: Appliqué 35mm via goutte-à-goutte..." style={{ width: "100%", marginTop: 6, padding: "9px 12px", borderRadius: 9, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", fontSize: 12, resize: "none", outline: "none", boxSizing: "border-box" }} />
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button onClick={() => setSel(null)} style={{ flex: 1, padding: "10px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.15)", background: "transparent", color: "#94a3b8", cursor: "pointer", fontWeight: 600 }}>Annuler</button>
              <button onClick={confirm} style={{ flex: 2, padding: "10px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#4ade80,#16a34a)", color: "#000", fontWeight: 700, cursor: "pointer" }}>✓ Confirmer l'action</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── HISTORY TRACKER ──────────────────────────────────────────────
function HistoryTracker({ history, parcels }) {
  const sorted = [...history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const getP = id => parcels.find(p => p.id === id)?.name ?? id;
  const matchRate = history.length ? Math.round(history.filter(h => h.matched).length / history.length * 100) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div><h2 style={{ color: "#fff", fontSize: 17, fontWeight: 700, margin: "0 0 3px" }}>Historique & Suivi</h2><p style={{ color: "#64748b", fontSize: 12, margin: 0 }}>Traçabilité des interventions · CdC §5</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
        {[{ label: "Interventions", value: history.length, color: "#60a5fa" }, { label: "Conformes IA", value: history.filter(h => h.matched).length, color: "#4ade80" }, { label: "Taux conformité", value: `${matchRate}%`, color: "#f59e0b" }].map(k => (
          <div key={k.label} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 13, border: `1px solid ${k.color}33`, padding: "14px", textAlign: "center" }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: k.color }}>{k.value}</div>
            <div style={{ color: "#64748b", fontSize: 10, marginTop: 3 }}>{k.label}</div>
          </div>
        ))}
      </div>
      <div style={{ background: "rgba(251,191,36,0.04)", borderRadius: 13, border: "1px dashed rgba(251,191,36,0.25)", padding: 18, textAlign: "center" }}>
        <div style={{ fontSize: 28, marginBottom: 6 }}>📊</div>
        <div style={{ color: "#fbbf24", fontWeight: 600, marginBottom: 3 }}>Graphique d'évolution temporelle</div>
        <div style={{ color: "#475569", fontSize: 11 }}>Recharts — données réelles à connecter</div>
        <div style={{ marginTop: 10, display: "inline-block", background: "rgba(251,191,36,0.1)", borderRadius: 7, padding: "3px 10px", color: "#fbbf24", fontSize: 10 }}>🚧 PLACEHOLDER — CdC §5</div>
      </div>
      <div>
        <h3 style={{ color: "#94a3b8", fontSize: 11, fontWeight: 600, margin: "0 0 10px", textTransform: "uppercase", letterSpacing: 1 }}>Journal</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 0, position: "relative" }}>
          <div style={{ position: "absolute", left: 15, top: 10, bottom: 10, width: 2, background: "rgba(255,255,255,0.06)" }} />
          {sorted.map(entry => (
            <div key={entry.id} style={{ display: "flex", gap: 14, paddingBottom: 14, position: "relative" }}>
              <div style={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, background: entry.matched ? "rgba(74,222,128,0.15)" : "rgba(148,163,184,0.15)", border: `2px solid ${entry.matched ? "#4ade80" : "#475569"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, zIndex: 1 }}>{entry.matched ? "✓" : "○"}</div>
              <div style={{ flex: 1, background: "rgba(255,255,255,0.03)", borderRadius: 11, border: "1px solid rgba(255,255,255,0.07)", padding: "10px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ color: "#e2e8f0", fontWeight: 600, fontSize: 12 }}>{entry.action}</span>
                  <span style={{ color: "#475569", fontSize: 10 }}>{new Date(entry.timestamp).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}</span>
                </div>
                <div style={{ color: "#64748b", fontSize: 11 }}>📍 {getP(entry.parcelId)} · 👤 {entry.performedBy}</div>
                {entry.outcome && <div style={{ color: "#6ee7b7", fontSize: 10, marginTop: 3 }}>↳ {entry.outcome}</div>}
                {entry.matched && <span style={{ marginTop: 4, display: "inline-block", background: "rgba(74,222,128,0.1)", color: "#4ade80", borderRadius: 5, padding: "2px 7px", fontSize: 9, fontWeight: 600 }}>✓ Conforme recommandation IA</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── PARCELS ──────────────────────────────────────────────────────
function ParcelManager({ parcels, canEdit }) {
  const [sel, setSel] = useState(null);
  const hC = v => v < 30 ? "#f87171" : v < 50 ? "#fb923c" : "#4ade80";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><h2 style={{ color: "#fff", fontSize: 17, fontWeight: 700, margin: "0 0 3px" }}>Gestion des Parcelles</h2><p style={{ color: "#64748b", fontSize: 12, margin: 0 }}>Paramètres sol · calendrier cultural — CdC §1</p></div>
        {canEdit && <button style={{ padding: "8px 16px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#4ade80,#16a34a)", color: "#000", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>+ Nouvelle parcelle</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {parcels.map(p => (
          <div key={p.id} onClick={() => setSel(sel?.id === p.id ? null : p)} style={{ background: sel?.id === p.id ? "rgba(74,222,128,0.07)" : "rgba(255,255,255,0.04)", borderRadius: 13, padding: "16px", border: sel?.id === p.id ? "1px solid rgba(74,222,128,0.4)" : "1px solid rgba(255,255,255,0.07)", cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <div><div style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>{p.name}</div><div style={{ color: "#64748b", fontSize: 11 }}>{p.crop} · {p.areaha} ha</div></div>
              <span style={{ fontSize: 22 }}>🌿</span>
            </div>
            {[{ label: "Humidité sol", value: p.soilParams.humidity, color: hC(p.soilParams.humidity) }, { label: "Fertilité", value: p.soilParams.fertility, color: "#a78bfa" }].map(bar => (
              <div key={bar.label} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#94a3b8", marginBottom: 3 }}><span>{bar.label}</span><span style={{ color: bar.color, fontWeight: 600 }}>{bar.value}%</span></div>
                <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.07)" }}><div style={{ height: "100%", borderRadius: 3, width: `${bar.value}%`, background: bar.color }} /></div>
              </div>
            ))}
            {sel?.id === p.id && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.07)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[["Type sol", p.soilParams.type], ["pH", p.soilParams.ph], ["Semis", new Date(p.plantedDate).toLocaleDateString("fr-FR")], ["Récolte prévue", new Date(p.expectedHarvest).toLocaleDateString("fr-FR")], ["Irrigation", p.irrigationSchedule ?? "—"]].map(([l, v]) => (
                  <div key={l}><div style={{ color: "#475569", fontSize: 9, textTransform: "uppercase" }}>{l}</div><div style={{ color: "#e2e8f0", fontSize: 12 }}>{v}</div></div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ background: "rgba(96,165,250,0.04)", borderRadius: 13, border: "1px dashed rgba(96,165,250,0.25)", padding: 18, textAlign: "center" }}>
        <div style={{ fontSize: 26, marginBottom: 6 }}>🌐</div>
        <div style={{ color: "#60a5fa", fontWeight: 600, marginBottom: 3 }}>Intégration API Météo externe</div>
        <div style={{ color: "#475569", fontSize: 11 }}>OpenWeatherMap / Meteomatics par parcelle</div>
        <div style={{ marginTop: 10, display: "inline-block", background: "rgba(96,165,250,0.1)", borderRadius: 7, padding: "3px 10px", color: "#60a5fa", fontSize: 10 }}>🚧 PLACEHOLDER — CdC §1</div>
      </div>
    </div>
  );
}

// ── DISEASE PREVENTION ───────────────────────────────────────────
function DiseasePrevention({ parcels, alerts }) {
  const da = alerts.filter(a => a.type === "disease" && !a.resolved);
  const risks = [
    { disease: "Mildiou (Phytophthora)", crop: "Tomate", risk: 72, cond: "Humidité élevée + T° 18-22°C", prev: "Bouillie bordelaise, drainage", color: "#f87171" },
    { disease: "Oïdium", crop: "Blé dur", risk: 45, cond: "Températures douces, faible hygro.", prev: "Soufre micronisé, variétés résistantes", color: "#fb923c" },
    { disease: "Cercosporiose", crop: "Olivier", risk: 30, cond: "Pluies fréquentes en automne", prev: "Cuivre, taille d'aération", color: "#facc15" },
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div><h2 style={{ color: "#fff", fontSize: 17, fontWeight: 700, margin: "0 0 3px" }}>Prévention des Maladies</h2><p style={{ color: "#64748b", fontSize: 12, margin: 0 }}>Détection IA des conditions critiques — CdC §2</p></div>
      {da.length > 0 && da.map(a => (
        <div key={a.id} style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.3)", borderRadius: 11, padding: "12px 14px" }}>
          <div style={{ color: "#f87171", fontWeight: 600, marginBottom: 3 }}>⚠ {a.message}</div>
          <div style={{ color: "#475569", fontSize: 10 }}>{new Date(a.timestamp).toLocaleString("fr-FR")}</div>
        </div>
      ))}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {risks.map(d => (
          <div key={d.disease} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 13, border: `1px solid ${d.color}33`, padding: "16px", display: "grid", gridTemplateColumns: "1fr auto", gap: 14, alignItems: "center" }}>
            <div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 5 }}>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>{d.disease}</span>
                <span style={{ background: "rgba(255,255,255,0.07)", color: "#94a3b8", borderRadius: 5, padding: "2px 7px", fontSize: 10 }}>{d.crop}</span>
              </div>
              <div style={{ color: "#64748b", fontSize: 11, marginBottom: 3 }}>🌡️ {d.cond}</div>
              <div style={{ color: "#6ee7b7", fontSize: 11 }}>🛡️ {d.prev}</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ width: 64, height: 64, borderRadius: "50%", background: `conic-gradient(${d.color} ${d.risk * 3.6}deg, rgba(255,255,255,0.06) 0deg)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 46, height: 46, borderRadius: "50%", background: "#0f2d1a", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ color: d.color, fontWeight: 700, fontSize: 14 }}>{d.risk}%</span>
                </div>
              </div>
              <div style={{ color: "#475569", fontSize: 9, marginTop: 3 }}>Risque</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ background: "rgba(167,139,250,0.04)", borderRadius: 13, border: "1px dashed rgba(167,139,250,0.25)", padding: 20, textAlign: "center" }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>🧠</div>
        <div style={{ color: "#a78bfa", fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Modèle IA — Scikit-learn / TensorFlow</div>
        <div style={{ color: "#475569", fontSize: 12, lineHeight: 1.6, maxWidth: 440, margin: "0 auto" }}>
          Backend Python (Flask/Django) exposera <code style={{ color: "#c4b5fd", background: "rgba(167,139,250,0.1)", padding: "1px 5px", borderRadius: 4 }}>POST /api/disease-predict</code> avec paramètres sol + météo en input.
        </div>
        <div style={{ marginTop: 12, display: "inline-block", background: "rgba(167,139,250,0.1)", borderRadius: 7, padding: "4px 12px", color: "#a78bfa", fontSize: 10, fontWeight: 600 }}>🚧 PLACEHOLDER — CdC §2</div>
      </div>
    </div>
  );
}

// ── ROOT APP ─────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [view, setView] = useState("dashboard");
  const [history, setHistory] = useState(MOCK_HISTORY);

  // useAuth logic inlined for single-file artifact
  const login = useCallback(async (email, _pw) => {
    setLoading(true); setAuthError(null);
    await new Promise(r => setTimeout(r, 800));
    const found = MOCK_USERS.find(u => u.email === email);
    if (found) { setUser(found); setAuthError(null); }
    else { setAuthError("Identifiants incorrects."); }
    setLoading(false);
  }, []);

  const logout = useCallback(() => { setUser(null); setView("dashboard"); }, []);

  const handleLog = useCallback((entry) => {
    setHistory(prev => [{ ...entry, id: uid() }, ...prev]);
  }, []);

  if (!user) {
    return <LoginPage onLogin={login} loading={loading} error={authError} />;
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "linear-gradient(135deg,#0a1f12,#0f2d1a,#0a1a0d)", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0" }}>
      <Sidebar view={view} setView={setView} role={user.role} name={user.name} onLogout={logout} />
      <main style={{ flex: 1, padding: "28px 32px", overflowY: "auto" }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: "#fff", margin: "0 0 3px" }}>
            {{ dashboard: "Tableau de bord", parcels: "Gestion des Parcelles", actions: "Centre d'Action IA", history: "Historique & Suivi", disease: "Prévention des Maladies" }[view]}
          </h1>
          <div style={{ color: "#475569", fontSize: 12 }}>
            AgriAgent · {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </div>
        </div>
        {view === "dashboard" && <Dashboard parcels={MOCK_PARCELS} alerts={MOCK_ALERTS} weather={MOCK_WEATHER} recs={MOCK_RECS} />}
        {view === "parcels" && <ParcelManager parcels={MOCK_PARCELS} canEdit={user.role === "farmer" || user.role === "admin"} />}
        {view === "actions" && <ActionCenter recs={MOCK_RECS} parcels={MOCK_PARCELS} onLog={handleLog} userName={user.name} />}
        {view === "history" && <HistoryTracker history={history} parcels={MOCK_PARCELS} />}
        {view === "disease" && <DiseasePrevention parcels={MOCK_PARCELS} alerts={MOCK_ALERTS} />}
      </main>
    </div>
  );
}
