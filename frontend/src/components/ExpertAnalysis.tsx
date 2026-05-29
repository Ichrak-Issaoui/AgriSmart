// ============================================================
// components/ExpertAnalysis.tsx
// Advanced crop analysis for Expert role
// ============================================================

type ParcelLike = {
  id?: string;
  name: string;
  crop: string;
  area?: number;
  surface?: number;
  areaha?: number;
  soilMoisture?: number;
  moisture?: number;
  humidity?: number;
  ph?: number;
  soilPH?: number;
  soilParams?: {
    humidity?: number;
    fertility?: number;
    type?: string;
    ph?: number;
  };
  status?: string;
};

type AlertLike = {
  id?: string;
  type?: string;
  severity?: string;
  category?: string;
  message: string;
  parcelId?: string;
  createdAt?: string;
  timestamp?: string;
};

type WeatherLike = {
  temperature?: number;
  humidity?: number;
  rainfall?: number;
  windSpeed?: number;
  description?: string;
  isLive?: boolean;
};

type RiskResult = {
  label: "Critique" | "Maladie" | "Surveillance" | "Stable";
  color: string;
  score: number;
  diagnostic: string;
};

type ParcelRisk = {
  parcel: ParcelLike;
  risk: RiskResult;
};

interface Props {
  parcels: ParcelLike[];
  alerts: AlertLike[];
  weather: WeatherLike;
}

function getArea(parcel: ParcelLike): number {
  return parcel.area ?? parcel.surface ?? parcel.areaha ?? 0;
}

function getMoisture(parcel: ParcelLike): number {
  return (
    parcel.soilMoisture ??
    parcel.moisture ??
    parcel.humidity ??
    parcel.soilParams?.humidity ??
    0
  );
}

function getPh(parcel: ParcelLike): number | null {
  return parcel.ph ?? parcel.soilPH ?? parcel.soilParams?.ph ?? null;
}

function getRisk(parcel: ParcelLike, weather: WeatherLike): RiskResult {
  const moisture = getMoisture(parcel);
  const temperature = weather.temperature ?? 24;
  const airHumidity = weather.humidity ?? 50;

  if (moisture < 25) {
    return {
      label: "Critique",
      color: "#f87171",
      score: 88,
      diagnostic: "Stress hydrique élevé. Irrigation urgente recommandée.",
    };
  }

  if (airHumidity > 70 && temperature >= 18 && temperature <= 28) {
    return {
      label: "Maladie",
      color: "#fb923c",
      score: 72,
      diagnostic: "Conditions favorables au développement de maladies fongiques.",
    };
  }

  if (moisture < 40) {
    return {
      label: "Surveillance",
      color: "#facc15",
      score: 48,
      diagnostic: "Humidité faible. Suivi rapproché conseillé.",
    };
  }

  return {
    label: "Stable",
    color: "#4ade80",
    score: 18,
    diagnostic: "Culture stable selon les données disponibles.",
  };
}

function average(values: number[]): number {
  const validValues = values.filter((value: number) => Number.isFinite(value));

  if (validValues.length === 0) return 0;

  return Math.round(
    validValues.reduce((sum: number, value: number) => sum + value, 0) /
      validValues.length
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.04)",
        border: `1px solid ${color}33`,
        borderRadius: 12,
        padding: 18,
      }}
    >
      <div style={{ color, fontSize: 28, fontWeight: 900, marginBottom: 6 }}>
        {value}
      </div>
      <div style={{ color: "#94a3b8", fontSize: 13 }}>{label}</div>
    </div>
  );
}

function RiskBadge({ label, color }: { label: string; color: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        background: `${color}22`,
        color,
        borderRadius: 999,
        padding: "4px 9px",
        fontSize: 11,
        fontWeight: 800,
      }}
    >
      {label}
    </span>
  );
}

export default function ExpertAnalysis({ parcels, alerts, weather }: Props) {
  const parcelRisks: ParcelRisk[] = parcels.map((parcel: ParcelLike) => ({
    parcel,
    risk: getRisk(parcel, weather),
  }));

  const criticalParcels: ParcelRisk[] = parcelRisks.filter(
    (item: ParcelRisk) =>
      item.risk.label === "Critique" || item.risk.label === "Maladie"
  );

  const diseaseAlerts: AlertLike[] = alerts.filter((alert: AlertLike) => {
    const text = `${alert.type ?? ""} ${alert.category ?? ""} ${
      alert.message ?? ""
    }`.toLowerCase();

    return (
      text.includes("disease") ||
      text.includes("maladie") ||
      text.includes("mildiou")
    );
  });

  const averageMoisture = average(
    parcels.map((parcel: ParcelLike) => getMoisture(parcel))
  );

  const totalArea = parcels.reduce(
    (sum: number, parcel: ParcelLike) => sum + getArea(parcel),
    0
  );

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 14,
        }}
      >
        <StatCard label="Parcelles supervisées" value={String(parcels.length)} color="#4ade80" />
        <StatCard label="Humidité moyenne" value={`${averageMoisture}%`} color="#60a5fa" />
       <StatCard
  label="Risques critiques"
  value={String(criticalParcels.length)}
  color="#f87171"
/>
        <StatCard label="Surface totale" value={`${totalArea.toFixed(1)} ha`} color="#f59e0b" />
      </div>

      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 12,
          padding: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, marginBottom: 18 }}>
          <div>
            <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 6px" }}>
              Analyse technique des cultures
            </h2>
            <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
              Vue expert sur les parcelles supervisées, les risques et les recommandations techniques.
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
            Analyse Expert
          </div>
        </div>

        <div style={{ display: "grid", gap: 10 }}>
          {parcelRisks.map(({ parcel, risk }: ParcelRisk) => {
            const ph = getPh(parcel);

            return (
              <div
                key={parcel.id ?? parcel.name}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.2fr 0.7fr 1.5fr auto",
                  gap: 12,
                  alignItems: "center",
                  padding: "13px 14px",
                  borderRadius: 10,
                  background: "rgba(0,0,0,0.18)",
                  border: `1px solid ${risk.color}22`,
                }}
              >
                <div>
                  <div style={{ color: "#fff", fontSize: 14, fontWeight: 800 }}>
                    {parcel.name}
                  </div>
                  <div style={{ color: "#94a3b8", fontSize: 12, marginTop: 3 }}>
                    {parcel.crop} · {getArea(parcel).toFixed(1)} ha
                  </div>
                </div>

                <div style={{ color: "#cbd5e1", fontSize: 13 }}>
                  Humidité: <strong style={{ color: "#fff" }}>{getMoisture(parcel)}%</strong>
                  <br />
                  pH: <strong style={{ color: "#fff" }}>{ph === null ? "-" : ph}</strong>
                </div>

                <div style={{ color: "#cbd5e1", fontSize: 13 }}>{risk.diagnostic}</div>

                <div style={{ textAlign: "right" }}>
                  <RiskBadge label={risk.label} color={risk.color} />
                  <div style={{ color: risk.color, fontSize: 12, fontWeight: 800, marginTop: 6 }}>
                    Score {risk.score}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: 12,
            padding: 20,
          }}
        >
          <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 12px" }}>
            Recommandations expert
          </h2>

          <div style={{ display: "grid", gap: 10 }}>
            {criticalParcels.length === 0 ? (
              <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(0,0,0,0.18)", color: "#94a3b8", fontSize: 13 }}>
                Aucune intervention prioritaire détectée.
              </div>
            ) : (
              criticalParcels.map(({ parcel, risk }: ParcelRisk) => (
                <div
                  key={parcel.id ?? parcel.name}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: "rgba(0,0,0,0.18)",
                    border: `1px solid ${risk.color}33`,
                  }}
                >
                  <div style={{ color: risk.color, fontWeight: 800, fontSize: 14 }}>
                    {parcel.name} · {risk.label}
                  </div>
                  <div style={{ color: "#cbd5e1", fontSize: 13, marginTop: 6 }}>
                    {risk.label === "Critique"
                      ? "Revoir immédiatement le planning d'irrigation et vérifier les capteurs d'humidité."
                      : "Renforcer la prévention phytosanitaire et surveiller l'évolution météo."}
                  </div>
                </div>
              ))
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
            Synthèse météo et alertes
          </h2>

          <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(0,0,0,0.18)", marginBottom: 10, color: "#cbd5e1", fontSize: 13 }}>
            Température: <strong style={{ color: "#fff" }}>{weather.temperature ?? "-"}°C</strong>
            {" · "}
            Humidité air: <strong style={{ color: "#fff" }}>{weather.humidity ?? "-"}%</strong>
            {" · "}
            Vent: <strong style={{ color: "#fff" }}>{weather.windSpeed ?? "-"} m/s</strong>
          </div>

          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "rgba(0,0,0,0.18)",
              color: diseaseAlerts.length > 0 ? "#f87171" : "#4ade80",
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            {diseaseAlerts.length > 0
              ? `${diseaseAlerts.length} alerte(s) maladie à analyser.`
              : "Aucune alerte maladie prioritaire."}
          </div>
        </div>
      </div>
    </div>
  );
}