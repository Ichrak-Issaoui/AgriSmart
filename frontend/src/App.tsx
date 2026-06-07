import { useState, useEffect, useCallback } from "react";
import axios from "axios";

import { useAuth } from "./hooks/useAuth";

import LoginPage from "./pages/LoginPage";
import Dashboard from "./components/Dashboard";
import ParcelManager from "./components/ParcelManager";
import ActionCenter from "./components/ActionCenter";
import HistoryTracker from "./components/HistoryTracker";
import DiseasePrevention from "./components/DiseasePrevention";
import ExpertAnalysis from "./components/ExpertAnalysis";
import AIRulesManager from "./components/AIRulesManager";
import Sidebar, { View } from "./components/Sidebar";
import SystemMonitor from "./components/SystemMonitor";

import {
  MOCK_PARCELS,
  MOCK_ALERTS,
  MOCK_WEATHER,
  MOCK_RECOMMENDATIONS,
  MOCK_HISTORY,
  MOCK_USERS,
} from "./utils/mockData";

import { Alert, HistoryEntry, Parcel, Recommendation, User, UserRole } from "./types";
import { fetchParcels, fetchAlerts, fetchRecommendations } from "./services/api";
const USERS_STORAGE_KEY = "agri_users";
const REQUESTS_STORAGE_KEY = "agri_account_requests";

type AccountRequest = {
  id: string;
  name: string;
  email: string;
  password: string;
  requestedRole: Exclude<UserRole, "admin">;
  status: "pending";
  createdAt: string;
};

const ROLE_ALLOWED_VIEWS: Record<UserRole, View[]> = {
  farmer: ["dashboard", "parcels", "actions", "history"],
  expert: ["dashboard", "expertAnalysis", "disease", "rules"],
  admin: ["dashboard", "users", "system"],
};

const VIEW_TITLES: Record<View, string> = {
  dashboard: "Tableau de bord",
  parcels: "Gestion des Parcelles",
  actions: "Recommandations IA",
  history: "Historique & Suivi",
  disease: "Prévention des Maladies",
  expertAnalysis: "Analyse des Cultures",
  rules: "Règles IA",
  users: "Gestion des Utilisateurs",
  system: "Supervision Système",
};

const ROLE_LABELS: Record<UserRole, string> = {
  farmer: "Agriculteur",
  expert: "Expert",
  admin: "Administrateur",
};

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function safeJsonParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function RolePage({ title, items }: { title: string; items: string[] }) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 12,
        padding: 20,
      }}
    >
      <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 12px" }}>
        {title}
      </h2>
      <div style={{ display: "grid", gap: 10 }}>
        {items.map((item) => (
          <div
            key={item}
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "rgba(0,0,0,0.18)",
              color: "#cbd5e1",
              fontSize: 13,
            }}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminUsersPage({ currentUserId }: { currentUserId: string }) {
  const [requests, setRequests] = useState<AccountRequest[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    const savedRequests = localStorage.getItem(REQUESTS_STORAGE_KEY);
    const savedUsers = localStorage.getItem(USERS_STORAGE_KEY);

    const loadedUsers: User[] = safeJsonParse<User[]>(savedUsers, MOCK_USERS).map(
      (user): User => ({
        ...user,
        status: user.status ?? "active",
      })
    );

    setRequests(safeJsonParse<AccountRequest[]>(savedRequests, []));
    setUsers(loadedUsers);
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(loadedUsers));
  }, []);

  const saveRequests = (nextRequests: AccountRequest[]) => {
    setRequests(nextRequests);
    localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(nextRequests));
  };

  const saveUsers = (nextUsers: User[]) => {
    setUsers(nextUsers);
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(nextUsers));
  };

  const handleApprove = (request: AccountRequest) => {
    const emailExists = users.some(
      (user) => user.email.toLowerCase() === request.email.toLowerCase()
    );

    if (!emailExists) {
      const newUser: User = {
        id: crypto.randomUUID(),
        name: request.name,
        email: request.email,
        password: request.password,
        role: request.requestedRole,
        status: "active",
      };
      saveUsers([...users, newUser]);
    }

    saveRequests(requests.filter((item) => item.id !== request.id));
  };

  const handleReject = (requestId: string) => {
    saveRequests(requests.filter((item) => item.id !== requestId));
  };

  const toggleUserStatus = (userId: string) => {
    if (userId === currentUserId) return;

    const nextUsers: User[] = users.map((user): User =>
      user.id === userId
        ? { ...user, status: user.status === "disabled" ? "active" : "disabled" }
        : user
    );
    saveUsers(nextUsers);
  };

  const roleColors: Record<UserRole, string> = {
    farmer: "#4ade80",
    expert: "#60a5fa",
    admin: "#f472b6",
  };

  const statusColors: Record<string, string> = {
    active: "#4ade80",
    disabled: "#f87171",
  };

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 12,
          padding: 20,
        }}
      >
        <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 6px" }}>
          Demandes de création de comptes
        </h2>
        <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>
          L'administrateur valide les comptes Agriculteur et Expert avant accès.
        </p>

        {requests.length === 0 ? (
          <div
            style={{
              padding: "14px",
              borderRadius: 10,
              background: "rgba(0,0,0,0.18)",
              color: "#94a3b8",
              fontSize: 13,
            }}
          >
            Aucune demande en attente.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {requests.map((request) => (
              <div
                key={request.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 12,
                  alignItems: "center",
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "rgba(0,0,0,0.18)",
                }}
              >
                <div>
                  <div style={{ color: "#e2e8f0", fontSize: 14, fontWeight: 700 }}>
                    {request.name}
                  </div>
                  <div style={{ color: "#94a3b8", fontSize: 12, marginTop: 3 }}>
                    {request.email} · Rôle demandé : {ROLE_LABELS[request.requestedRole]}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => handleApprove(request)}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "none",
                      background: "linear-gradient(135deg, #4ade80, #16a34a)",
                      color: "#000",
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Valider
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReject(request.id)}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "1px solid rgba(248,113,113,0.4)",
                      background: "rgba(248,113,113,0.12)",
                      color: "#fca5a5",
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 12,
          padding: 20,
        }}
      >
        <h2 style={{ color: "#fff", fontSize: 18, margin: "0 0 6px" }}>
          Utilisateurs du système
        </h2>
        <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>
          Gestion des rôles et activation des comptes.
        </p>

        <div style={{ display: "grid", gap: 10 }}>
          {users.map((user) => {
            const status = user.status ?? "active";
            const isCurrentUser = user.id === currentUserId;

            return (
              <div
                key={user.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 12,
                  alignItems: "center",
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "rgba(0,0,0,0.18)",
                  border: `1px solid ${statusColors[status]}22`,
                }}
              >
                <div>
                  <div style={{ color: "#e2e8f0", fontSize: 14, fontWeight: 700 }}>
                    {user.name}
                  </div>
                  <div style={{ color: "#94a3b8", fontSize: 12, marginTop: 4 }}>
                    {user.email}
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <span
                      style={{
                        background: `${roleColors[user.role]}22`,
                        color: roleColors[user.role],
                        borderRadius: 999,
                        padding: "3px 8px",
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {ROLE_LABELS[user.role]}
                    </span>
                    <span
                      style={{
                        background: `${statusColors[status]}22`,
                        color: statusColors[status],
                        borderRadius: 999,
                        padding: "3px 8px",
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {status === "active" ? "Actif" : "Désactivé"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleUserStatus(user.id)}
                  disabled={isCurrentUser}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: isCurrentUser
                      ? "1px solid rgba(255,255,255,0.08)"
                      : `1px solid ${statusColors[status]}55`,
                    background: isCurrentUser
                      ? "rgba(255,255,255,0.04)"
                      : status === "active"
                      ? "rgba(248,113,113,0.12)"
                      : "rgba(74,222,128,0.12)",
                    color: isCurrentUser
                      ? "#64748b"
                      : status === "active"
                      ? "#fca5a5"
                      : "#4ade80",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: isCurrentUser ? "not-allowed" : "pointer",
                  }}
                >
                  {isCurrentUser
                    ? "Compte courant"
                    : status === "active"
                    ? "Désactiver"
                    : "Activer"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  // 1. Tous les Hooks au sommet
  const {
    user,
    userRole,
    authLoading,
    authError,
    login,
    requestAccount,
    logout,
    isAuthenticated,
  } = useAuth();

  const [currentView, setCurrentView] = useState<View>("dashboard");
  const [history, setHistory] = useState<HistoryEntry[]>(MOCK_HISTORY);
  const [liveWeather, setLiveWeather] = useState<any>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [parcels, setParcels] = useState<Parcel[]>(MOCK_PARCELS);
  const [alerts, setAlerts] = useState<Alert[]>(MOCK_ALERTS);
  const [recommendations, setRecommendations] = useState<Recommendation[]>(MOCK_RECOMMENDATIONS);
  const [dataLoading, setDataLoading] = useState(true);

  // 2. Définition des fonctions useCallback
  const handleNavigate = useCallback(
    (view: View) => {
      if (!userRole) return;
      const allowedViews = ROLE_ALLOWED_VIEWS[userRole] ?? ["dashboard"];
      setCurrentView(allowedViews.includes(view) ? view : "dashboard");
    },
    [userRole]
  );

  const handleActionLogged = useCallback((entry: Omit<HistoryEntry, "id">) => {
    setHistory((prev) => [{ ...entry, id: uid() }, ...prev]);
  }, []);

  const refreshAlerts = useCallback(async () => {
    try {
      const apiAlerts = await fetchAlerts();
      if (apiAlerts.length) setAlerts(apiAlerts);
    } catch {}
  }, []);

  const handleResolve = async (alertId: string) => {
  try {
    await axios.patch(`http://127.0.0.1:5001/alerts/${alertId}/resolve`);
    // Rafraîchir la liste des alertes après la mise à jour
    refreshAlerts(); 
  } catch (error) {
    console.error("Erreur lors de la résolution :", error);
  }
};

  // 3. Effets
  useEffect(() => {
    Promise.all([fetchParcels(), fetchAlerts(), fetchRecommendations()])
      .then(([apiParcels, apiAlerts, apiRecommendations]) => {
        setParcels(apiParcels.length ? apiParcels : MOCK_PARCELS);
        setAlerts(apiAlerts.length ? apiAlerts : MOCK_ALERTS);
        setRecommendations(apiRecommendations.length ? apiRecommendations : MOCK_RECOMMENDATIONS);
      })
      .catch(() => {
        setParcels(MOCK_PARCELS);
        setAlerts(MOCK_ALERTS);
        setRecommendations(MOCK_RECOMMENDATIONS);
      })
      .finally(() => setDataLoading(false));
  }, []);

  useEffect(() => {
    axios
      .get("http://127.0.0.1:5001/weather")
      .then((res) => setLiveWeather(res.data))
      .catch(() => setLiveWeather(null))
      .finally(() => setWeatherLoading(false));
  }, []);

  useEffect(() => {
    if (!userRole) return;
    const allowedViews = ROLE_ALLOWED_VIEWS[userRole] ?? ["dashboard"];
    if (!allowedViews.includes(currentView)) {
      setCurrentView("dashboard");
    }
  }, [userRole, currentView]);

  // 4. Calculs de variables
  const weather = liveWeather
    ? {
        temperature: liveWeather.temperature,
        humidity: liveWeather.humidity,
        rainfall: liveWeather.rainfall ?? MOCK_WEATHER.rainfall,
        windSpeed: liveWeather.wind_speed,
        description: liveWeather.description,
        feelsLike: liveWeather.feels_like,
        isLive: true,
        forecast: MOCK_WEATHER.forecast,
      }
    : { ...MOCK_WEATHER, isLive: false };
const getGroupedAlerts = (alerts: Alert[]) => {
  const map = new Map();
  alerts.forEach(alert => {
    // Si l'alerte est déjà présente avec le même type et parcelle, on l'ignore (ou on augmente un compteur)
    const key = `${alert.type}-${alert.parcelId}`;
    if (!map.has(key)) {
      map.set(key, alert);
    }
  });
  return Array.from(map.values());
};
    const activeAlerts = alerts.filter(a => !a.resolved);
  

  // 5. Conditions de rendu
  if (!isAuthenticated) {
    return (
      <LoginPage
        onLogin={login}
        onRequestAccount={requestAccount}
        isLoading={authLoading}
        error={authError}
      />
    );
  }

  if (!userRole || !user) return null;

  // 6. Rendu final (Un seul return)
  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: "linear-gradient(135deg, #0a1f12 0%, #0f2d1a 50%, #0a1a0d 100%)",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        color: "#e2e8f0",
      }}
    >
      <Sidebar
        currentView={currentView}
        onNavigate={handleNavigate}
        userRole={userRole}
        userName={user.name || "Utilisateur"}
        onLogout={logout}
      />

      <main
        style={{
          flex: 1,
          padding: "32px 36px",
          overflowY: "auto",
          minHeight: "100vh",
        }}
      >
        <div style={{ marginBottom: 28 }}>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "#fff",
              margin: "0 0 4px",
            }}
          >
            {VIEW_TITLES[currentView]}
          </h1>
          <div style={{ color: "#475569", fontSize: 13 }}>
            Agent Intelligent Agricole ·{" "}
            {new Date().toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>
        </div>

        {currentView === "dashboard" && (
          <Dashboard
            parcels={parcels}
            alerts={alerts}
            weather={weather}
            recommendations={recommendations}
            weatherLoading={weatherLoading}
            userRole={userRole}
          />
        )}

        {currentView === "parcels" && (
          <ParcelManager
            parcels={parcels}
            canEdit={userRole === "farmer"}
            weather={weather}
            weatherLoading={weatherLoading}
          />
        )}

        {currentView === "actions" && (
          <ActionCenter
            recommendations={recommendations}
            parcels={parcels}
            onActionLogged={handleActionLogged}
            currentUserName={user.name}
          />
        )}

        {currentView === "history" && (
          <HistoryTracker history={history} parcels={parcels} />
        )}

        {currentView === "disease" && (
          <DiseasePrevention
            parcels={parcels}
            alerts={alerts}
            weather={weather}
            weatherLoading={weatherLoading}
            onAlertCreated={refreshAlerts}
          />
        )}

        {currentView === "expertAnalysis" && (
          <ExpertAnalysis
            parcels={parcels}
            alerts={alerts}
            weather={weather}
          />
        )}

        {currentView === "rules" && <AIRulesManager />}

        {currentView === "users" && (
          <AdminUsersPage currentUserId={user.id} />
        )}

        {currentView === "system" && <SystemMonitor />}
      </main>
    </div>
  );
}