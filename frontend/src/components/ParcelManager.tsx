import { useState } from "react";
import { Parcel, SoilType, WeatherData } from "../types";
import { addParcel } from "../services/api";
import type { Alert, Recommendation, User } from '../types.ts';

interface Props {
  parcels: Parcel[];
  canEdit: boolean;
  weather: WeatherData & {
    isLive?: boolean;
    description?: string;
    feelsLike?: number;
  };
  weatherLoading: boolean;
}

const SOIL_LABELS: Record<SoilType, string> = {
  sandy: "Sableux",
  clay: "Argileux",
  loamy: "Limoneux",
  silty: "Limoneux-fin",
  peaty: "Tourbeux",
};

const SOIL_OPTIONS: { value: SoilType; label: string; icon: string }[] = [
  { value: "sandy", label: "Sableux", icon: "🏜️" },
  { value: "clay", label: "Argileux", icon: "🏔️" },
  { value: "loamy", label: "Limoneux", icon: "🌱" },
  { value: "silty", label: "Limoneux-fin", icon: "💧" },
  { value: "peaty", label: "Tourbeux", icon: "🍂" },
];

const CROP_SUGGESTIONS = [
  "Blé dur",
  "Tomate",
  "Olivier",
  "Orge",
  "Pois chiche",
  "Amandier",
  "Grenadier",
  "Pistachier",
];

const inputStyle = {
  width: "100%",
  padding: "11px 14px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(255,255,255,0.05)",
  color: "#e2e8f0",
  fontSize: 14,
  outline: "none",
  boxSizing: "border-box" as const,
  transition: "border-color 0.2s",
};

const labelStyle = {
  color: "#94a3b8",
  fontSize: 11,
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  marginBottom: 6,
  display: "block",
};

const emptyParcelForm = {
  name: "",
  crop: "",
  area: "",
  soilType: "" as SoilType | "",
  ph: "",
  humidity: "",
  fertility: "",
  plantedDate: "",
  expectedHarvest: "",
};

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

export default function ParcelManager({
  parcels: initialParcels,
  canEdit,
  weather,
  weatherLoading,
}: Props) {
  const [parcels, setParcels] = useState<Parcel[]>(initialParcels);
  const [selected, setSelected] = useState<Parcel | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [newParcel, setNewParcel] = useState(emptyParcelForm);

  const humidityColor = (v: number) =>
    v < 30 ? "#f87171" : v < 50 ? "#fb923c" : "#4ade80";

  const handleClose = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setStep(1);
    setNewParcel(emptyParcelForm);
  };

  const openEditForm = (parcel: Parcel) => {
    setEditingId(parcel.id);
    setNewParcel({
      name: parcel.name,
      crop: parcel.crop,
      area: String(parcel.areaha),
      soilType: parcel.soilParams.type,
      ph: String(parcel.soilParams.ph),
      humidity: String(parcel.soilParams.humidity),
      fertility: String(parcel.soilParams.fertility),
      plantedDate: parcel.plantedDate,
      expectedHarvest: parcel.expectedHarvest,
    });
    setStep(1);
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setParcels((prev) => prev.filter((parcel) => parcel.id !== id));
    setSelected((prev) => (prev?.id === id ? null : prev));
  };

 // ✅ صح — كل شيء داخل const handleSubmit
const handleSubmit = async () => {
  const savedParcel: Parcel = {
    id: editingId ?? uid(),
    name: newParcel.name.trim(),
    crop: newParcel.crop.trim(),
    areaha: parseFloat(newParcel.area) || 0,
    status: "growing",
    plantedDate: newParcel.plantedDate || new Date().toISOString().split("T")[0],
    expectedHarvest: newParcel.expectedHarvest || new Date(Date.now() + 90 * 86400000).toISOString().split("T")[0],
    soilParams: {
      type: (newParcel.soilType || "loamy") as SoilType,
      ph: parseFloat(newParcel.ph) || 7,
      humidity: parseInt(newParcel.humidity) || 0,
      fertility: parseInt(newParcel.fertility) || 0,
    },
    irrigationSchedule: undefined,
  };

  setParcels((prev) =>
    editingId
      ? prev.map((parcel) => (parcel.id === editingId ? savedParcel : parcel))
      : [...prev, savedParcel]
  );

  try {
    await addParcel(savedParcel);
  } catch {
    console.error("MongoDB offline — sauvegarde locale uniquement");
  }

  setSelected((prev) => (prev?.id === savedParcel.id ? savedParcel : prev));
  handleClose();
};

  const nameAlreadyExists = parcels.some(
    (p) =>
      p.id !== editingId &&
      p.name.trim().toLowerCase() === newParcel.name.trim().toLowerCase()
  );

  const step1Valid =
    newParcel.name.trim() &&
    newParcel.crop.trim() &&
    newParcel.area &&
    !nameAlreadyExists;

  const step2Valid =
    newParcel.soilType &&
    newParcel.ph &&
    newParcel.humidity &&
    newParcel.fertility;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <div>
          <h2
            style={{
              color: "#fff",
              fontSize: 18,
              fontWeight: 700,
              margin: "0 0 4px",
            }}
          >
            Gestion des Parcelles
          </h2>
          <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
            Paramètres de sol · calendrier cultural — CdC §1
          </p>
        </div>

        {canEdit && (
          <button
            onClick={() => {
              setEditingId(null);
              setNewParcel(emptyParcelForm);
              setStep(1);
              setIsModalOpen(true);
            }}
            style={{
              padding: "9px 18px",
              borderRadius: 10,
              border: "none",
              background: "linear-gradient(135deg, #4ade80, #16a34a)",
              color: "#000",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            + Nouvelle parcelle
          </button>
        )}
      </div>

      {isModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(6px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            padding: 20,
          }}
        >
          <div
            style={{
              background: "linear-gradient(145deg, #0f2218 0%, #0a1a10 100%)",
              borderRadius: 20,
              width: "100%",
              maxWidth: 520,
              border: "1px solid rgba(74,222,128,0.2)",
              boxShadow:
                "0 25px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(74,222,128,0.05)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "22px 28px 18px",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 17 }}>
                  {editingId ? "Modifier la parcelle" : "🌱 Nouvelle parcelle"}
                </div>
                <div style={{ color: "#475569", fontSize: 12, marginTop: 3 }}>
                  Étape {step} sur 3
                </div>
              </div>

              <button
                onClick={handleClose}
                style={{
                  background: "rgba(255,255,255,0.07)",
                  border: "none",
                  color: "#94a3b8",
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 16,
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ height: 3, background: "rgba(255,255,255,0.06)" }}>
              <div
                style={{
                  height: "100%",
                  borderRadius: 2,
                  width: `${(step / 3) * 100}%`,
                  background: "linear-gradient(90deg, #4ade80, #16a34a)",
                  transition: "width 0.4s ease",
                }}
              />
            </div>

            <div style={{ padding: "24px 28px" }}>
              {step === 1 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div style={{ color: "#4ade80", fontSize: 12, fontWeight: 600 }}>
                    INFORMATIONS GÉNÉRALES
                  </div>

                  <div>
                    <label style={labelStyle}>Nom de la parcelle *</label>
                    <input
                      style={{
                        ...inputStyle,
                        borderColor: nameAlreadyExists
                          ? "rgba(248,113,113,0.6)"
                          : "rgba(255,255,255,0.1)",
                      }}
                      type="text"
                      placeholder="Ex: Parcelle Nord, Champ A..."
                      value={newParcel.name}
                      onChange={(e) =>
                        setNewParcel({ ...newParcel, name: e.target.value })
                      }
                    />
                    {nameAlreadyExists && (
                      <div style={{ color: "#f87171", fontSize: 12, marginTop: 6 }}>
                        ⚠️ Ce nom existe déjà — choisissez un nom différent
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={labelStyle}>Type de culture *</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                      {CROP_SUGGESTIONS.map((c) => (
                        <button
                          key={c}
                          onClick={() => setNewParcel({ ...newParcel, crop: c })}
                          style={{
                            padding: "5px 12px",
                            borderRadius: 20,
                            fontSize: 12,
                            cursor: "pointer",
                            border:
                              newParcel.crop === c
                                ? "1px solid #4ade80"
                                : "1px solid rgba(255,255,255,0.1)",
                            background:
                              newParcel.crop === c
                                ? "rgba(74,222,128,0.15)"
                                : "rgba(255,255,255,0.04)",
                            color: newParcel.crop === c ? "#4ade80" : "#94a3b8",
                          }}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <input
                      style={inputStyle}
                      type="text"
                      placeholder="Ou saisir manuellement..."
                      value={newParcel.crop}
                      onChange={(e) =>
                        setNewParcel({ ...newParcel, crop: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Surface hectares *</label>
                    <input
                      style={inputStyle}
                      type="number"
                      placeholder="0.0"
                      min="0"
                      step="0.1"
                      value={newParcel.area}
                      onChange={(e) =>
                        setNewParcel({ ...newParcel, area: e.target.value })
                      }
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div style={{ color: "#4ade80", fontSize: 12, fontWeight: 600 }}>
                    PARAMÈTRES DU SOL
                  </div>

                  <div>
                    <label style={labelStyle}>Type de sol *</label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {SOIL_OPTIONS.map((s) => (
                        <button
                          key={s.value}
                          onClick={() =>
                            setNewParcel({ ...newParcel, soilType: s.value })
                          }
                          style={{
                            padding: "10px 14px",
                            borderRadius: 10,
                            cursor: "pointer",
                            border:
                              newParcel.soilType === s.value
                                ? "1px solid #4ade80"
                                : "1px solid rgba(255,255,255,0.08)",
                            background:
                              newParcel.soilType === s.value
                                ? "rgba(74,222,128,0.12)"
                                : "rgba(255,255,255,0.03)",
                            color:
                              newParcel.soilType === s.value ? "#4ade80" : "#94a3b8",
                            fontSize: 13,
                            textAlign: "left",
                          }}
                        >
                          {s.icon} {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                    <div>
                      <label style={labelStyle}>pH *</label>
                      <input
                        style={inputStyle}
                        type="number"
                        min="0"
                        max="14"
                        step="0.1"
                        value={newParcel.ph}
                        onChange={(e) =>
                          setNewParcel({ ...newParcel, ph: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Humidité % *</label>
                      <input
                        style={inputStyle}
                        type="number"
                        min="0"
                        max="100"
                        value={newParcel.humidity}
                        onChange={(e) =>
                          setNewParcel({ ...newParcel, humidity: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Fertilité % *</label>
                      <input
                        style={inputStyle}
                        type="number"
                        min="0"
                        max="100"
                        value={newParcel.fertility}
                        onChange={(e) =>
                          setNewParcel({ ...newParcel, fertility: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div style={{ color: "#4ade80", fontSize: 12, fontWeight: 600 }}>
                    CALENDRIER CULTURAL
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <label style={labelStyle}>Date de semis</label>
                      <input
                        style={inputStyle}
                        type="date"
                        value={newParcel.plantedDate}
                        onChange={(e) =>
                          setNewParcel({
                            ...newParcel,
                            plantedDate: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Récolte prévue</label>
                      <input
                        style={inputStyle}
                        type="date"
                        value={newParcel.expectedHarvest}
                        onChange={(e) =>
                          setNewParcel({
                            ...newParcel,
                            expectedHarvest: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div
              style={{
                padding: "16px 28px 22px",
                borderTop: "1px solid rgba(255,255,255,0.06)",
                display: "flex",
                gap: 10,
              }}
            >
              {step > 1 && (
                <button
                  onClick={() => setStep(step - 1)}
                  style={{
                    padding: "11px 20px",
                    borderRadius: 10,
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "rgba(255,255,255,0.05)",
                    color: "#94a3b8",
                    cursor: "pointer",
                  }}
                >
                  ← Retour
                </button>
              )}

              <button
                onClick={handleClose}
                style={{
                  padding: "11px 20px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "transparent",
                  color: "#64748b",
                  cursor: "pointer",
                }}
              >
                Annuler
              </button>

              {step < 3 ? (
                <button
                  onClick={() => setStep(step + 1)}
                  disabled={step === 1 ? !step1Valid : !step2Valid}
                  style={{
                    padding: "11px 24px",
                    borderRadius: 10,
                    border: "none",
                    background:
                      step === 1
                        ? step1Valid
                          ? "linear-gradient(135deg, #4ade80, #16a34a)"
                          : "rgba(255,255,255,0.06)"
                        : step2Valid
                          ? "linear-gradient(135deg, #4ade80, #16a34a)"
                          : "rgba(255,255,255,0.06)",
                    color:
                      step === 1
                        ? step1Valid
                          ? "#000"
                          : "#475569"
                        : step2Valid
                          ? "#000"
                          : "#475569",
                    cursor:
                      step === 1
                        ? step1Valid
                          ? "pointer"
                          : "not-allowed"
                        : step2Valid
                          ? "pointer"
                          : "not-allowed",
                    fontWeight: 700,
                    marginLeft: "auto",
                  }}
                >
                  Suivant →
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  style={{
                    padding: "11px 24px",
                    borderRadius: 10,
                    border: "none",
                    background: "linear-gradient(135deg, #4ade80, #16a34a)",
                    color: "#000",
                    cursor: "pointer",
                    fontWeight: 700,
                    marginLeft: "auto",
                  }}
                >
                  {editingId ? "✓ Mettre à jour" : "✓ Enregistrer"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {parcels.map((p) => (
          <div
            key={p.id}
            onClick={() => setSelected(selected?.id === p.id ? null : p)}
            style={{
              background:
                selected?.id === p.id
                  ? "rgba(74,222,128,0.08)"
                  : "rgba(255,255,255,0.04)",
              borderRadius: 14,
              padding: 18,
              border:
                selected?.id === p.id
                  ? "1px solid rgba(74,222,128,0.5)"
                  : "1px solid rgba(255,255,255,0.08)",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <div>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 15 }}>
                  {p.name}
                </div>
                <div style={{ color: "#64748b", fontSize: 12 }}>
                  {p.crop} · {p.areaha} ha
                </div>
              </div>
              <div style={{ fontSize: 24 }}>🌿</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                {
                  label: "Humidité sol",
                  value: p.soilParams.humidity,
                  color: humidityColor(p.soilParams.humidity),
                },
                {
                  label: "Fertilité",
                  value: p.soilParams.fertility,
                  color: "#a78bfa",
                },
              ].map((bar) => (
                <div key={bar.label}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 11,
                      color: "#94a3b8",
                      marginBottom: 4,
                    }}
                  >
                    <span>{bar.label}</span>
                    <span style={{ color: bar.color, fontWeight: 600 }}>
                      {bar.value}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6,
                      borderRadius: 3,
                      background: "rgba(255,255,255,0.08)",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        borderRadius: 3,
                        width: `${bar.value}%`,
                        background: bar.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {selected?.id === p.id && (
              <div
                style={{
                  marginTop: 14,
                  paddingTop: 14,
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                }}
              >
                {[
                  {
                    label: "Type de sol",
                    value: SOIL_LABELS[p.soilParams.type] || "Type inconnu",
                  },
                  { label: "pH", value: String(p.soilParams.ph) },
                  {
                    label: "Date semis",
                    value: new Date(p.plantedDate).toLocaleDateString("fr-FR"),
                  },
                  {
                    label: "Récolte prévue",
                    value: new Date(p.expectedHarvest).toLocaleDateString("fr-FR"),
                  },
                  {
                    label: "Irrigation",
                    value: p.irrigationSchedule ?? "Non programmée",
                  },
                ].map((d) => (
                  <div key={d.label}>
                    <div
                      style={{
                        color: "#475569",
                        fontSize: 10,
                        textTransform: "uppercase",
                        letterSpacing: 0.5,
                      }}
                    >
                      {d.label}
                    </div>
                    <div style={{ color: "#e2e8f0", fontSize: 13, fontWeight: 500 }}>
                      {d.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {canEdit && (
              <div
                style={{
                  marginTop: 16,
                  display: "flex",
                  gap: 10,
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  paddingTop: 14,
                }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditForm(p);
                  }}
                  style={{
                    flex: 1,
                    padding: 8,
                    borderRadius: 6,
                    border: "1px solid #4ade80",
                    background: "transparent",
                    color: "#4ade80",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Modifier
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(p.id);
                  }}
                  style={{
                    flex: 1,
                    padding: 8,
                    borderRadius: 6,
                    border: "1px solid #f87171",
                    background: "transparent",
                    color: "#f87171",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Supprimer
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div
        style={{
          background:
            !weatherLoading && weather
              ? "rgba(96,165,250,0.06)"
              : "rgba(255,255,255,0.03)",
          borderRadius: 14,
          border:
            !weatherLoading && weather
              ? "1px solid rgba(96,165,250,0.4)"
              : "1px dashed rgba(96,165,250,0.3)",
          padding: 20,
        }}
      >
        {weatherLoading ? (
          <div style={{ textAlign: "center", color: "#475569", fontSize: 13 }}>
            Chargement météo...
          </div>
        ) : weather ? (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <div>
                <div style={{ color: "#60a5fa", fontWeight: 700, fontSize: 15 }}>
                  🌤️ Météo Gafsa —{" "}
                  {weather.isLive ? "Temps réel" : "Données simulées"}
                </div>
                {weather.description && (
                  <div style={{ color: "#94a3b8", fontSize: 12, marginTop: 4 }}>
                    {weather.description}
                  </div>
                )}
              </div>

              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 36, fontWeight: 700, color: "#fff" }}>
                  {weather.temperature}°C
                </div>
                {weather.feelsLike !== undefined && (
                  <div style={{ color: "#64748b", fontSize: 12 }}>
                    Ressenti {weather.feelsLike}°C
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>
                💧 Humidité:{" "}
                <span style={{ color: "#60a5fa" }}>{weather.humidity}%</span>
              </div>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>
                🌬️ Vent:{" "}
                <span style={{ color: "#60a5fa" }}>{weather.windSpeed} km/h</span>
              </div>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>
                🌧️ Pluie:{" "}
                <span style={{ color: "#60a5fa" }}>{weather.rainfall} mm</span>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: "center", color: "#f87171", fontSize: 13 }}>
            ❌ Serveur Flask non disponible
          </div>
        )}
      </div>
    </div>
  );
}