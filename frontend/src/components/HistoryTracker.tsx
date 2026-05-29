// ============================================================
// components/HistoryTracker.tsx
// Historique & Suivi des interventions — CdC §5
// ============================================================

import { useState } from "react";
import { HistoryEntry, Parcel } from "../types";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface Props {
  history: HistoryEntry[];
  parcels: Parcel[];
}

const FILTERS = ["Tous", "Conformes IA", "Non conformes"] as const;
type Filter = (typeof FILTERS)[number];

export default function HistoryTracker({ history = [], parcels }: Props) {
  const [filter, setFilter] = useState<Filter>("Tous");

  // دالة تحويل البيانات للرسم البياني (موجودة الآن داخل المكون)
  const getChartData = () => {
    if (!Array.isArray(history)) return [];
    return history
      .map((h) => ({
        date: new Date(h.timestamp).getDate() + "/" + (new Date(h.timestamp).getMonth() + 1),
        score: h.matched ? 1 : 0,
      }))
      .reverse();
  };

  const getParcelName = (id: string) => parcels.find((p) => p.id === id)?.name ?? id;

  const filtered = history
    .filter((h) => {
      if (filter === "Conformes IA") return h.matched;
      if (filter === "Non conformes") return !h.matched;
      return true;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const total = history.length;
  const matched = history.filter((h) => h.matched).length;
  const matchRate = total ? Math.round((matched / total) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* Header */}
      <div>
        <h2 style={{ color: "#fff", fontSize: 18, fontWeight: 700, margin: "0 0 4px" }}>
          Historique & Suivi
        </h2>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
          Traçabilité des interventions · conformité aux recommandations IA — CdC §5
        </p>
      </div>

      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {[
          { label: "Interventions", value: total, color: "#60a5fa" },
          { label: "Conformes IA", value: matched, color: "#4ade80" },
          { label: "Taux de conformité", value: `${matchRate}%`, color: "#f59e0b" },
        ].map((k) => (
          <div key={k.label} style={{
            background: "rgba(255,255,255,0.04)", borderRadius: 14,
            border: `1px solid ${k.color}33`, padding: "18px", textAlign: "center",
          }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: k.color }}>{k.value}</div>
            <div style={{ color: "#64748b", fontSize: 11, marginTop: 4 }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8 }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "7px 16px", borderRadius: 20, border: "none", cursor: "pointer",
              fontSize: 12, fontWeight: 600,
              background: filter === f ? "rgba(74,222,128,0.15)" : "rgba(255,255,255,0.05)",
              color: filter === f ? "#4ade80" : "#64748b",
              borderBottom: filter === f ? "2px solid #4ade80" : "2px solid transparent",
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Chart */}
      <div style={{ 
        background: "rgba(255,255,255,0.02)", 
        borderRadius: 14, 
        padding: "20px", 
        height: "250px", 
        width: "100%",
        position: "relative" 
      }}>
        <h3 style={{ color: "#94a3b8", fontSize: 12, marginBottom: 20, textTransform: "uppercase" }}>Évolution de conformité</h3>
        <div style={{ width: "100%", height: "160px" }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={getChartData()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={10} />
              <YAxis domain={[-0.5, 1.5]} ticks={[0, 1]} stroke="#64748b" fontSize={10} />
              <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #444" }} />
              <Line 
                type="stepAfter" 
                dataKey="score" 
                stroke="#4ade80" 
                strokeWidth={3} 
                dot={{ r: 6, fill: "#4ade80" }} 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Timeline */}
      <div>
        <h3 style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, margin: "0 0 14px", textTransform: "uppercase" }}>
          Journal des interventions ({filtered.length})
        </h3>
        {/* ... (بقية الكود الخاص بالـ timeline كما هو) ... */}
        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "32px", color: "#475569", fontSize: 13, background: "rgba(255,255,255,0.02)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)" }}>
            Aucune intervention enregistrée.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 0, position: "relative" }}>
            <div style={{ position: "absolute", left: 15, top: 10, bottom: 10, width: 2, background: "rgba(255,255,255,0.06)" }} />
            {filtered.map((entry) => (
              <div key={entry.id} style={{ display: "flex", gap: 14, paddingBottom: 14, position: "relative" }}>
                <div style={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, background: entry.matched ? "rgba(74,222,128,0.15)" : "rgba(148,163,184,0.12)", border: `2px solid ${entry.matched ? "#4ade80" : "#475569"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, zIndex: 1 }}>
                  {entry.matched ? "✓" : "○"}
                </div>
                <div style={{ flex: 1, background: "rgba(255,255,255,0.03)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.07)", padding: "12px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ color: "#e2e8f0", fontWeight: 600, fontSize: 13 }}>{entry.action}</span>
                    <span style={{ color: "#475569", fontSize: 11 }}>{new Date(entry.timestamp).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}</span>
                  </div>
                  <div style={{ color: "#64748b", fontSize: 11, marginBottom: 6 }}>📍 {getParcelName(entry.parcelId)} · 👤 {entry.performedBy}</div>
                  {entry.outcome && <div style={{ color: "#6ee7b7", fontSize: 11, marginBottom: 6 }}>↳ {entry.outcome}</div>}
                  {entry.matched && <span style={{ display: "inline-block", background: "rgba(74,222,128,0.1)", color: "#4ade80", borderRadius: 6, padding: "2px 8px", fontSize: 10, fontWeight: 600 }}>✓ Conforme recommandation IA</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}