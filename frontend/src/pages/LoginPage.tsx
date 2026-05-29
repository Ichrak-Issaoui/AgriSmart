// ============================================================
// pages/LoginPage.tsx
// Authentication page
// ============================================================

import { useState } from "react";
import { UserRole } from "../types";

type RequestedRole = Exclude<UserRole, "admin">;

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
  onRequestAccount: (
    name: string,
    email: string,
    password: string,
    role: RequestedRole
  ) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

const DEMO_ACCOUNTS = [
  { label: "Agriculteur", email: "ahmed@farm.tn", color: "#4ade80" },
  { label: "Expert", email: "leila@agri.tn", color: "#60a5fa" },
  { label: "Admin", email: "admin@agri.tn", color: "#f472b6" },
];

const REQUEST_ROLES: { label: string; value: RequestedRole; color: string }[] = [
  { label: "Agriculteur", value: "farmer", color: "#4ade80" },
  { label: "Expert", value: "expert", color: "#60a5fa" },
];

export default function LoginPage({
  onLogin,
  onRequestAccount,
  isLoading,
  error,
}: Props) {
  const [mode, setMode] = useState<"login" | "request">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("demo");
  const [requestedRole, setRequestedRole] = useState<RequestedRole>("farmer");

  const isRequestMode = mode === "request";

  const handleSubmit = async () => {
    if (isRequestMode) {
      await onRequestAccount(name, email, password, requestedRole);
      return;
    }

    await onLogin(email, password);
  };

  const submitDisabled =
    isLoading || !email || !password || (isRequestMode && !name);

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #0f2d1a 0%, #1a4a2e 40%, #0d1f12 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        padding: "20px",
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        {/* Logo / Brand */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #4ade80, #22c55e)",
              margin: "0 auto 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 32,
              boxShadow: "0 0 40px rgba(74,222,128,0.4)",
            }}
          >
            🌾
          </div>
          <h1
            style={{
              color: "#fff",
              fontSize: 26,
              fontWeight: 700,
              margin: "0 0 4px",
            }}
          >
            AgriAgent
          </h1>
          <p style={{ color: "#6ee7b7", margin: 0, fontSize: 13 }}>
            Agent Intelligent pour la Gestion Agricole
          </p>
        </div>

        {/* Card */}
        <div
          style={{
            background: "rgba(255,255,255,0.04)",
            borderRadius: 20,
            border: "1px solid rgba(255,255,255,0.1)",
            padding: "36px 32px",
            backdropFilter: "blur(12px)",
          }}
        >
          <h2
            style={{
              color: "#fff",
              margin: "0 0 18px",
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            {isRequestMode ? "Demande de compte" : "Connexion"}
          </h2>

          {/* Mode switch */}
          <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
            <button
              type="button"
              onClick={() => setMode("login")}
              style={{
                flex: 1,
                padding: "8px 4px",
                borderRadius: 8,
                border: "none",
                background:
                  mode === "login" ? "#4ade80" : "rgba(255,255,255,0.08)",
                color: mode === "login" ? "#000" : "#ccc",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            >
              Connexion
            </button>

            <button
              type="button"
              onClick={() => setMode("request")}
              style={{
                flex: 1,
                padding: "8px 4px",
                borderRadius: 8,
                border: "none",
                background:
                  mode === "request" ? "#4ade80" : "rgba(255,255,255,0.08)",
                color: mode === "request" ? "#000" : "#ccc",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            >
              Inscription
            </button>
          </div>

          {!isRequestMode && (
            <div style={{ marginBottom: 20 }}>
              <p
                style={{
                  color: "#86efac",
                  fontSize: 11,
                  margin: "0 0 8px",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                Comptes de démonstration
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => setEmail(acc.email)}
                    style={{
                      flex: 1,
                      padding: "6px 4px",
                      borderRadius: 8,
                      border: "none",
                      background:
                        email === acc.email
                          ? acc.color
                          : "rgba(255,255,255,0.08)",
                      color: email === acc.email ? "#000" : "#ccc",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isRequestMode && (
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  color: "#86efac",
                  fontSize: 12,
                  fontWeight: 600,
                  display: "block",
                  marginBottom: 6,
                }}
              >
                Nom complet
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Votre nom"
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: 10,
                  boxSizing: "border-box",
                  background: "rgba(255,255,255,0.07)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  color: "#fff",
                  fontSize: 14,
                  outline: "none",
                }}
              />
            </div>
          )}

          {/* Fields */}
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                color: "#86efac",
                fontSize: 12,
                fontWeight: 600,
                display: "block",
                marginBottom: 6,
              }}
            >
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="votre@email.tn"
              style={{
                width: "100%",
                padding: "11px 14px",
                borderRadius: 10,
                boxSizing: "border-box",
                background: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#fff",
                fontSize: 14,
                outline: "none",
              }}
            />
          </div>

          <div style={{ marginBottom: isRequestMode ? 16 : 8 }}>
            <label
              style={{
                color: "#86efac",
                fontSize: 12,
                fontWeight: 600,
                display: "block",
                marginBottom: 6,
              }}
            >
              Mot de passe
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: "100%",
                padding: "11px 14px",
                borderRadius: 10,
                boxSizing: "border-box",
                background: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#fff",
                fontSize: 14,
                outline: "none",
              }}
            />
          </div>

          {isRequestMode && (
            <div style={{ marginBottom: 8 }}>
              <label
                style={{
                  color: "#86efac",
                  fontSize: 12,
                  fontWeight: 600,
                  display: "block",
                  marginBottom: 6,
                }}
              >
                Rôle demandé
              </label>

              <div style={{ display: "flex", gap: 8 }}>
                {REQUEST_ROLES.map((role) => (
                  <button
                    key={role.value}
                    type="button"
                    onClick={() => setRequestedRole(role.value)}
                    style={{
                      flex: 1,
                      padding: "7px 4px",
                      borderRadius: 8,
                      border: "none",
                      background:
                        requestedRole === role.value
                          ? role.color
                          : "rgba(255,255,255,0.08)",
                      color: requestedRole === role.value ? "#000" : "#ccc",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p style={{ color: "#f87171", fontSize: 13, margin: "8px 0" }}>
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitDisabled}
            style={{
              width: "100%",
              padding: "13px",
              marginTop: 16,
              borderRadius: 12,
              border: "none",
              background: submitDisabled
                ? "rgba(74,222,128,0.3)"
                : "linear-gradient(135deg, #4ade80, #16a34a)",
              color: "#000",
              fontWeight: 700,
              fontSize: 15,
              cursor: submitDisabled ? "not-allowed" : "pointer",
              transition: "all 0.2s",
            }}
          >
            {isLoading
              ? isRequestMode
                ? "Envoi en cours..."
                : "Connexion en cours..."
              : isRequestMode
              ? "Envoyer la demande"
              : "Se connecter"}
          </button>
        </div>
      </div>
    </div>
  );
}