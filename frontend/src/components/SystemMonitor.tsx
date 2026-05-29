// ============================================================
// components/SystemMonitor.tsx
// Admin system supervision dashboard
// ============================================================

import { useMemo, useState } from "react";

type SystemStatus = "online" | "warning" | "offline";

type SystemLog = {
  id: string;
  level: "info" | "warning" | "error";
  message: string;
  color: string;
};

const USERS_STORAGE_KEY = "agri_users";
const REQUESTS_STORAGE_KEY = "agri_account_requests";
const RULES_STORAGE_KEY = "agri_ai_rules";
const CURRENT_USER_KEY = "agri_current_user";

function safeJsonParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;

  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function makeLog(
  level: SystemLog["level"],
  message: string,
  color: string
): SystemLog {
  return {
    id: crypto.randomUUID(),
    level,
    message,
    color,
  };
}

function StatusBadge({ status }: { status: SystemStatus }) {
  const colors: Record<SystemStatus, string> = {
    online: "#4ade80",
    warning: "#facc15",
    offline: "#f87171",
  };

  const labels: Record<SystemStatus, string> = {
    online: "Opérationnel",
    warning: "À surveiller",
    offline: "Hors service",
  };

  return (
    <span
      style={{
        background: `${colors[status]}22`,
        color: colors[status],
        borderRadius: 999,
        padding: "4px 9px",
        fontSize: 11,
        fontWeight: 800,
      }}
    >
      {labels[status]}
    </span>
  );
}

function MetricCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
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

export default function SystemMonitor() {
  const [checkedAt, setCheckedAt] = useState(new Date());
  const [sessionCleared, setSessionCleared] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [manualLogs, setManualLogs] = useState<SystemLog[]>([]);

  const users = safeJsonParse<any[]>(
    localStorage.getItem(USERS_STORAGE_KEY),
    []
  );

  const requests = safeJsonParse<any[]>(
    localStorage.getItem(REQUESTS_STORAGE_KEY),
    []
  );

  const rules = safeJsonParse<Record<string, unknown> | null>(
    localStorage.getItem(RULES_STORAGE_KEY),
    null
  );

  const storageKeys = Object.keys(localStorage).filter((key) =>
    key.startsWith("agri_")
  );

  const activeUsers = users.filter((user) => user.status !== "disabled").length;
  const disabledUsers = users.filter(
    (user) => user.status === "disabled"
  ).length;

  const systemStatus: SystemStatus = useMemo(() => {
    if (storageKeys.length === 0) return "warning";
    if (requests.length > 5 || disabledUsers > activeUsers) return "warning";
    return "online";
  }, [storageKeys.length, requests.length, disabledUsers, activeUsers]);

  const baseLogs: SystemLog[] = [
    makeLog(
      "info",
      `Contrôle système effectué le ${checkedAt.toLocaleString("fr-FR")}.`,
      "#60a5fa"
    ),
    makeLog(
      requests.length > 0 ? "warning" : "info",
      requests.length > 0
        ? `${requests.length} demande(s) de compte en attente.`
        : "Aucune demande de compte en attente.",
      requests.length > 0 ? "#facc15" : "#4ade80"
    ),
    makeLog(
      rules ? "info" : "warning",
      rules
        ? "Règles IA configurées par l'expert."
        : "Règles IA par défaut utilisées.",
      rules ? "#4ade80" : "#facc15"
    ),
    makeLog(
      disabledUsers > 0 ? "warning" : "info",
      disabledUsers > 0
        ? `${disabledUsers} compte(s) désactivé(s).`
        : "Tous les comptes utilisateurs sont actifs.",
      disabledUsers > 0 ? "#facc15" : "#4ade80"
    ),
  ];

  const logs = [...manualLogs, ...baseLogs];

  const handleCheckSystem = () => {
    const now = new Date();

    setCheckedAt(now);
    setSessionCleared(false);
    setCheckMessage("Vérification terminée.");

    setManualLogs((prev) => [
      makeLog(
        systemStatus === "online" ? "info" : "warning",
        `Vérification manuelle lancée le ${now.toLocaleString(
          "fr-FR"
        )}. Statut: ${
          systemStatus === "online" ? "opérationnel" : "à surveiller"
        }.`,
        systemStatus === "online" ? "#4ade80" : "#facc15"
      ),
      ...prev,
    ]);

    window.setTimeout(() => setCheckMessage(null), 2500);
  };

  const handleClearSession = () => {
    localStorage.removeItem(CURRENT_USER_KEY);
    setSessionCleared(true);
    setCheckMessage(null);

    setManualLogs((prev) => [
      makeLog(
        "warning",
        `Session courante supprimée le ${new Date().toLocaleString("fr-FR")}.`,
        "#facc15"
      ),
      ...prev,
    ]);
  };

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 14,
        }}
      >
        <MetricCard
          label="Utilisateurs actifs"
          value={activeUsers}
          color="#4ade80"
        />
        <MetricCard
          label="Comptes désactivés"
          value={disabledUsers}
          color="#f87171"
        />
        <MetricCard
          label="Demandes en attente"
          value={requests.length}
          color="#facc15"
        />
        <MetricCard
          label="Stockage local"
          value={`${storageKeys.length} clés`}
          color="#60a5fa"
        />
      </div>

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
              Supervision technique
            </h2>
            <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
              Vue administrateur sur l'état du système, les accès et les données
              locales.
            </p>
          </div>

          <StatusBadge status={systemStatus} />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 12,
          }}
        >
          <div
            style={{
              background: "rgba(0,0,0,0.18)",
              borderRadius: 10,
              padding: 14,
              border: "1px solid rgba(74,222,128,0.18)",
            }}
          >
            <div style={{ color: "#4ade80", fontSize: 13, fontWeight: 800 }}>
              Application Frontend
            </div>
            <div style={{ color: "#cbd5e1", fontSize: 13, marginTop: 6 }}>
              Interface React active · contrôle des rôles opérationnel.
            </div>
          </div>

          <div
            style={{
              background: "rgba(0,0,0,0.18)",
              borderRadius: 10,
              padding: 14,
              border: "1px solid rgba(96,165,250,0.18)",
            }}
          >
            <div style={{ color: "#60a5fa", fontSize: 13, fontWeight: 800 }}>
              Données locales
            </div>
            <div style={{ color: "#cbd5e1", fontSize: 13, marginTop: 6 }}>
              Utilisateurs, demandes et règles IA stockés dans localStorage.
            </div>
          </div>

          <div
            style={{
              background: "rgba(0,0,0,0.18)",
              borderRadius: 10,
              padding: 14,
              border: "1px solid rgba(250,204,21,0.18)",
            }}
          >
            <div style={{ color: "#facc15", fontSize: 13, fontWeight: 800 }}>
              Sécurité des accès
            </div>
            <div style={{ color: "#cbd5e1", fontSize: 13, marginTop: 6 }}>
              Les vues sont filtrées selon le rôle utilisateur.
            </div>
          </div>

          <div
            style={{
              background: "rgba(0,0,0,0.18)",
              borderRadius: 10,
              padding: 14,
              border: "1px solid rgba(244,114,182,0.18)",
            }}
          >
            <div style={{ color: "#f472b6", fontSize: 13, fontWeight: 800 }}>
              Administration
            </div>
            <div style={{ color: "#cbd5e1", fontSize: 13, marginTop: 6 }}>
              Validation des comptes et activation/désactivation centralisées.
            </div>
          </div>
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
            onClick={handleCheckSystem}
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              border: "none",
              background: "linear-gradient(135deg, #4ade80, #16a34a)",
              color: "#000",
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Vérifier système
          </button>

          <button
            type="button"
            onClick={handleClearSession}
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid rgba(248,113,113,0.35)",
              background: "rgba(248,113,113,0.1)",
              color: "#fca5a5",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Nettoyer session courante
          </button>

          {checkMessage && (
            <div
              style={{
                color: "#4ade80",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {checkMessage}
            </div>
          )}

          {sessionCleared && (
            <div
              style={{
                color: "#facc15",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              Session supprimée. Reconnectez-vous au prochain rechargement.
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
          Journaux système
        </h2>

        <div style={{ display: "grid", gap: 10 }}>
          {logs.map((log) => (
            <div
              key={log.id}
              style={{
                padding: "12px 14px",
                borderRadius: 10,
                background: "rgba(0,0,0,0.18)",
                border: `1px solid ${log.color}33`,
              }}
            >
              <div
                style={{
                  color: log.color,
                  fontSize: 12,
                  fontWeight: 800,
                  marginBottom: 4,
                  textTransform: "uppercase",
                }}
              >
                {log.level}
              </div>
              <div style={{ color: "#cbd5e1", fontSize: 13 }}>
                {log.message}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}