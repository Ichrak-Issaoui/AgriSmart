import { Parcel, Alert, WeatherData, Recommendation, UserRole } from "../types";

interface Props {
  parcels: Parcel[];
  alerts: Alert[];
  weather: WeatherData & {
    isLive?: boolean;
    description?: string;
    feelsLike?: number;
  };
  recommendations: Recommendation[];
  weatherLoading: boolean;
  userRole: UserRole;
}

const STATUS_COLORS: Record<string, string> = {
  growing: "#4ade80",
  harvesting: "#facc15",
  idle: "#94a3b8",
  alert: "#f87171",
};

const STATUS_LABELS: Record<string, string> = {
  growing: "En croissance",
  harvesting: "Récolte",
  idle: "En repos",
  alert: "⚠ Alerte",
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#f87171",
  warning: "#fb923c",
  info: "#60a5fa",
};

const ROLE_DASHBOARD_LABELS: Record<UserRole, {
  parcelsTitle: string;
  alertsTitle: string;
  recommendationsTitle: string;
}> = {
  farmer: {
    parcelsTitle: "Mes Parcelles",
    alertsTitle: "Alertes actives",
    recommendationsTitle: "Recommandations IA — Priorité haute",
  },
  expert: {
    parcelsTitle: "Parcelles supervisées",
    alertsTitle: "Alertes techniques à analyser",
    recommendationsTitle: "Recommandations IA à valider",
  },
  admin: {
    parcelsTitle: "Supervision des exploitations",
    alertsTitle: "Alertes système et données",
    recommendationsTitle: "Synthèse opérationnelle",
  },
};

function getRoleIntro(userRole: UserRole) {
  if (userRole === "expert") {
    return "Vue analytique pour suivre les cultures, les risques et les recommandations générées.";
  }

  if (userRole === "admin") {
    return "Vue technique pour surveiller les utilisateurs, les données et l'état général du système.";
  }

  return "Vue opérationnelle pour suivre les parcelles, les alertes et les actions agricoles.";
}

export default function Dashboard({
  parcels,
  alerts,
  weather,
  recommendations,
  weatherLoading,
  userRole,
}: Props) {
  const unresolvedAlerts = alerts.filter((a) => !a.resolved);
  const highPrioRecs = recommendations.filter((r) => r.priority === "high");
  const labels = ROLE_DASHBOARD_LABELS[userRole];

  const isLive = weather.isLive;
  const displayTemp = weather.temperature;
  const displayHumidity = weather.humidity;
  const displayWind = weather.windSpeed;
  const totalArea = parcels.reduce((a, p) => a + p.areaha, 0);

  const kpis =
    userRole === "admin"
      ? [
          { label: "Utilisateurs", value: 3, icon: "👥", color: "#f472b6" },
          { label: "Parcelles suivies", value: parcels.length, icon: "🌍", color: "#4ade80" },
          { label: "Alertes données", value: unresolvedAlerts.length, icon: "🔔", color: "#f87171" },
          { label: "État système", value: "OK", icon: "🖥️", color: "#60a5fa" },
        ]
      : [
          {
            label: userRole === "expert" ? "Parcelles supervisées" : "Parcelles",
            value: parcels.length,
            icon: "🌍",
            color: "#4ade80",
          },
          {
            label: userRole === "expert" ? "Alertes à analyser" : "Alertes actives",
            value: unresolvedAlerts.length,
            icon: "🔔",
            color: "#f87171",
          },
          {
            label: userRole === "expert" ? "Reco. à valider" : "Recommandations",
            value: recommendations.length,
            icon: "🤖",
            color: "#60a5fa",
          },
          {
            label: "Surface totale",
            value: `${totalArea.toFixed(1)} ha`,
            icon: "📐",
            color: "#f59e0b",
          },
        ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 16,
          padding: "16px 18px",
          color: "#94a3b8",
          fontSize: 13,
        }}
      >
        {getRoleIntro(userRole)}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 16 }}>
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            style={{
              background: "rgba(255,255,255,0.04)",
              borderRadius: 16,
              border: `1px solid ${kpi.color}33`,
              padding: "20px 18px",
            }}
          >
            <div style={{ fontSize: 28 }}>{kpi.icon}</div>
            <div style={{ fontSize: 28, fontWeight: 700, color: kpi.color, margin: "6px 0 2px" }}>
              {kpi.value}
            </div>
            <div style={{ color: "#94a3b8", fontSize: 12 }}>{kpi.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div>
          <h3
            style={{
              color: "#86efac",
              fontSize: 14,
              fontWeight: 600,
              margin: "0 0 12px",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            {labels.parcelsTitle}
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {parcels.map((p) => (
              <div
                key={p.id}
                style={{
                  background: "rgba(255,255,255,0.04)",
                  borderRadius: 12,
                  border: `1px solid ${STATUS_COLORS[p.status]}44`,
                  padding: "14px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>{p.name}</div>
                  <div style={{ color: "#94a3b8", fontSize: 12 }}>{p.crop} · {p.areaha} ha</div>
                  <div style={{ fontSize: 11, marginTop: 4, color: "#94a3b8" }}>
                    💧 {p.soilParams.humidity}% humidité · pH {p.soilParams.ph}
                  </div>
                </div>

                <div
                  style={{
                    background: `${STATUS_COLORS[p.status]}22`,
                    color: STATUS_COLORS[p.status],
                    borderRadius: 20,
                    padding: "4px 10px",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  {STATUS_LABELS[p.status]}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              background: "rgba(255,255,255,0.04)",
              borderRadius: 16,
              border: isLive ? "1px solid rgba(96,165,250,0.4)" : "1px solid rgba(96,165,250,0.2)",
              padding: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3
                style={{
                  color: "#60a5fa",
                  fontSize: 13,
                  fontWeight: 600,
                  margin: 0,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Météo aujourd'hui
              </h3>

              <div
                style={{
                  background: isLive ? "rgba(74,222,128,0.15)" : "rgba(251,146,60,0.15)",
                  color: isLive ? "#4ade80" : "#fb923c",
                  borderRadius: 20,
                  padding: "2px 10px",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                {weatherLoading ? "⏳ Chargement..." : isLive ? "📡 Temps réel" : "⚠️ Données locales"}
              </div>
            </div>

            <div style={{ display: "flex", gap: 20, alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 44 }}>
                {displayTemp > 35 ? "🌡️" : displayTemp > 25 ? "☀️" : displayTemp > 15 ? "🌤️" : "❄️"}
              </div>
              <div>
                <div style={{ fontSize: 32, fontWeight: 700, color: "#fff" }}>{displayTemp}°C</div>
                <div style={{ color: "#94a3b8", fontSize: 12 }}>
                  💧 {displayHumidity}% · 🌬️ {displayWind} {isLive ? "m/s" : "km/h"}
                  {weather.description && <span> · ☁️ {weather.description}</span>}
                </div>
              </div>
            </div>

            {isLive && displayTemp > 35 && (
              <div
                style={{
                  background: "rgba(251,146,60,0.1)",
                  borderRadius: 8,
                  border: "1px solid rgba(251,146,60,0.3)",
                  padding: "8px 12px",
                  color: "#fb923c",
                  fontSize: 12,
                  marginBottom: 10,
                }}
              >
                🌡️ Chaleur extrême — Irriguer en soirée
              </div>
            )}

            {isLive && displayHumidity < 30 && (
              <div
                style={{
                  background: "rgba(248,113,113,0.1)",
                  borderRadius: 8,
                  border: "1px solid rgba(248,113,113,0.3)",
                  padding: "8px 12px",
                  color: "#f87171",
                  fontSize: 12,
                  marginBottom: 10,
                }}
              >
                ⚠️ Humidité critique ({displayHumidity}%) — Risque de stress hydrique
              </div>
            )}

            {weather.forecast && weather.forecast.length > 0 && (
              <div style={{ display: "flex", gap: 6 }}>
                {weather.forecast.map((f) => {
                  const d = new Date(f.date);
                  const icons: Record<string, string> = {
                    sunny: "☀️",
                    cloudy: "⛅",
                    rainy: "🌧️",
                    stormy: "⛈️",
                  };

                  return (
                    <div
                      key={f.date}
                      style={{
                        flex: 1,
                        textAlign: "center",
                        background: "rgba(255,255,255,0.05)",
                        borderRadius: 8,
                        padding: "8px 4px",
                      }}
                    >
                      <div style={{ fontSize: 10, color: "#64748b" }}>
                        {d.toLocaleDateString("fr-FR", { weekday: "short" }).slice(0, 3)}
                      </div>
                      <div style={{ fontSize: 16 }}>{icons[f.condition]}</div>
                      <div style={{ color: "#fff", fontSize: 11, fontWeight: 600 }}>{f.tempMax}°</div>
                      <div style={{ color: "#60a5fa", fontSize: 10 }}>{f.rainfall}mm</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h3
              style={{
                color: "#f87171",
                fontSize: 13,
                fontWeight: 600,
                margin: "0 0 10px",
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              🔔 {labels.alertsTitle} ({unresolvedAlerts.length})
            </h3>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {unresolvedAlerts.map((a) => (
                <div
                  key={a.id}
                  style={{
                    background: `${SEVERITY_COLORS[a.severity]}11`,
                    border: `1px solid ${SEVERITY_COLORS[a.severity]}44`,
                    borderRadius: 10,
                    padding: "10px 14px",
                  }}
                >
                  <div style={{ color: SEVERITY_COLORS[a.severity], fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                    {a.severity.toUpperCase()} · {a.type.replace("_", " ")}
                  </div>
                  <div style={{ color: "#e2e8f0", fontSize: 12 }}>{a.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {highPrioRecs.length > 0 && (
        <div>
          <h3
            style={{
              color: "#fbbf24",
              fontSize: 13,
              fontWeight: 600,
              margin: "0 0 10px",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            🤖 {labels.recommendationsTitle}
          </h3>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {highPrioRecs.map((r) => (
              <div
                key={r.id}
                style={{
                  background: "rgba(251,191,36,0.06)",
                  borderRadius: 12,
                  border: "1px solid rgba(251,191,36,0.3)",
                  padding: "14px 16px",
                }}
              >
                <div style={{ fontWeight: 600, color: "#fbbf24", marginBottom: 4 }}>{r.title}</div>
                <div style={{ color: "#cbd5e1", fontSize: 12, lineHeight: 1.5 }}>{r.detail}</div>
                <div style={{ marginTop: 8, color: "#6ee7b7", fontSize: 11 }}>
                  Confiance IA: {r.aiConfidence}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}