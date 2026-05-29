// ============================================================
// components/Sidebar.tsx
// Navigation sidebar with role-based menu
// ============================================================

import { UserRole } from "../types";

type View =
  | "dashboard"
  | "parcels"
  | "actions"
  | "history"
  | "disease"
  | "expertAnalysis"
  | "rules"
  | "users"
  | "system";

interface Props {
  currentView: View;
  onNavigate: (view: View) => void;
  userRole: UserRole;
  userName: string;
  onLogout: () => void;
}

const NAV_ITEMS: { id: View; icon: string; label: string; roles: UserRole[] }[] = [
  { id: "dashboard", icon: "📊", label: "Tableau de bord", roles: ["farmer", "expert", "admin"] },

  // Agriculteur
  { id: "parcels", icon: "🌍", label: "Mes parcelles", roles: ["farmer"] },
  { id: "actions", icon: "🤖", label: "Recommandations IA", roles: ["farmer"] },
  { id: "history", icon: "📋", label: "Historique & Suivi", roles: ["farmer"] },

  // Expert
  { id: "expertAnalysis", icon: "📈", label: "Analyse cultures", roles: ["expert"] },
  { id: "disease", icon: "🛡️", label: "Prévention maladies", roles: ["expert"] },
  { id: "rules", icon: "⚙️", label: "Règles IA", roles: ["expert"] },

  // Administrateur
  { id: "users", icon: "👥", label: "Utilisateurs", roles: ["admin"] },
  { id: "system", icon: "🖥️", label: "Système", roles: ["admin"] },
];

const ROLE_LABELS: Record<UserRole, string> = {
  farmer: "Agriculteur",
  expert: "Expert",
  admin: "Administrateur",
};

const ROLE_COLORS: Record<UserRole, string> = {
  farmer: "#4ade80",
  expert: "#60a5fa",
  admin: "#f472b6",
};

const DEFAULT_VIEW_BY_ROLE: Record<UserRole, View> = {
  farmer: "dashboard",
  expert: "dashboard",
  admin: "dashboard",
};

export default function Sidebar({
  currentView,
  onNavigate,
  userRole,
  userName,
  onLogout,
}: Props) {
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(userRole));

  const handleNavigate = (view: View) => {
    const canAccess = visibleItems.some((item) => item.id === view);
    onNavigate(canAccess ? view : DEFAULT_VIEW_BY_ROLE[userRole]);
  };

  return (
    <div
      style={{
        width: 220,
        flexShrink: 0,
        height: "100vh",
        position: "sticky",
        top: 0,
        background: "rgba(0,0,0,0.3)",
        borderRight: "1px solid rgba(255,255,255,0.07)",
        display: "flex",
        flexDirection: "column",
        padding: "24px 0",
        backdropFilter: "blur(8px)",
      }}
    >
      {/* Brand */}
      <div
        style={{
          padding: "0 20px 24px",
          borderBottom: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "linear-gradient(135deg, #4ade80, #22c55e)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              boxShadow: "0 0 16px rgba(74,222,128,0.3)",
            }}
          >
            🌾
          </div>
          <div>
            <div style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>
              AgriSmart
            </div>
            <div style={{ color: "#4ade80", fontSize: 10 }}>
              Agent Intelligent
            </div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav
        style={{
          flex: 1,
          padding: "16px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        {visibleItems.map((item) => {
          const active = currentView === item.id;

          return (
            <button
              key={item.id}
              onClick={() => handleNavigate(item.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                border: "none",
                background: active ? "rgba(74,222,128,0.15)" : "transparent",
                color: active ? "#4ade80" : "#64748b",
                fontWeight: active ? 600 : 400,
                fontSize: 13,
                cursor: "pointer",
                width: "100%",
                textAlign: "left",
                borderLeft: active
                  ? "3px solid #4ade80"
                  : "3px solid transparent",
                transition: "all 0.2s",
              }}
            >
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* User info */}
      <div
        style={{
          padding: "16px 16px 0",
          borderTop: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            borderRadius: 12,
            padding: "12px",
            marginBottom: 10,
          }}
        >
          <div
            style={{
              color: "#e2e8f0",
              fontWeight: 600,
              fontSize: 13,
              marginBottom: 2,
            }}
          >
            {userName}
          </div>

          <div
            style={{
              display: "inline-block",
              background: `${ROLE_COLORS[userRole]}22`,
              color: ROLE_COLORS[userRole],
              borderRadius: 6,
              padding: "2px 8px",
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            {ROLE_LABELS[userRole]}
          </div>
        </div>

        <button
          onClick={onLogout}
          style={{
            width: "100%",
            padding: "8px",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "transparent",
            color: "#475569",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          ↩ Déconnexion
        </button>
      </div>
    </div>
  );
}

export type { View };