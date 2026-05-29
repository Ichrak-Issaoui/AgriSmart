import { useState, useCallback, useEffect } from "react";
import { User, UserRole } from "../types";
import { MOCK_USERS } from "../utils/mockData";

interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

const AUTH_STORAGE_KEY = "agri_current_user";
const USERS_STORAGE_KEY = "agri_users";
const REQUESTS_STORAGE_KEY = "agri_account_requests";

function getStoredUsers(): any[] {
  const savedUsers = localStorage.getItem(USERS_STORAGE_KEY);

  if (!savedUsers) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(MOCK_USERS));
    return MOCK_USERS;
  }

  try {
    return JSON.parse(savedUsers);
  } catch {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(MOCK_USERS));
    return MOCK_USERS;
  }
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    const savedUser = localStorage.getItem(AUTH_STORAGE_KEY);

    if (!savedUser) {
      setState({ user: null, isLoading: false, error: null });
      return;
    }

    try {
      setState({
        user: JSON.parse(savedUser) as User,
        isLoading: false,
        error: null,
      });
    } catch {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setState({ user: null, isLoading: false, error: null });
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));

    await new Promise((r) => setTimeout(r, 600));

    if (!isValidEmail(email)) {
      setState({ user: null, isLoading: false, error: "Format email incorrect." });
      return;
    }

    const users = getStoredUsers();

    const found = users.find((u) => {
      const userPassword = "password" in u ? String(u.password) : "demo";
      return (
        u.email.toLowerCase() === email.toLowerCase() &&
        userPassword === password
      );
    });

    if (found) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(found));
      setState({ user: found, isLoading: false, error: null });
    } else {
      setState({
        user: null,
        isLoading: false,
        error: "Identifiants incorrects.",
      });
    }
  }, []);

  const requestAccount = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      role: Exclude<UserRole, "admin">
    ) => {
      setState((s) => ({ ...s, isLoading: true, error: null }));

      await new Promise((r) => setTimeout(r, 600));

      if (!name.trim()) {
        setState({ user: null, isLoading: false, error: "Nom obligatoire." });
        return;
      }

      if (!isValidEmail(email)) {
        setState({ user: null, isLoading: false, error: "Format email incorrect." });
        return;
      }

      if (password.length < 4) {
        setState({
          user: null,
          isLoading: false,
          error: "Le mot de passe doit contenir au moins 4 caractères.",
        });
        return;
      }

      const users = getStoredUsers();
      const emailExists = users.some(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );

      if (emailExists) {
        setState({
          user: null,
          isLoading: false,
          error: "Cet email existe déjà.",
        });
        return;
      }

      const savedRequests = localStorage.getItem(REQUESTS_STORAGE_KEY);
      const requests = savedRequests ? JSON.parse(savedRequests) : [];

      const requestExists = requests.some(
        (r: any) => r.email.toLowerCase() === email.toLowerCase()
      );

      if (requestExists) {
        setState({
          user: null,
          isLoading: false,
          error: "Une demande avec cet email existe déjà.",
        });
        return;
      }

      const newRequest = {
        id: crypto.randomUUID(),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        requestedRole: role,
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      localStorage.setItem(
        REQUESTS_STORAGE_KEY,
        JSON.stringify([newRequest, ...requests])
      );

      setState({
        user: null,
        isLoading: false,
        error: "Demande envoyée. En attente de validation par l'administrateur.",
      });
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setState({ user: null, isLoading: false, error: null });
  }, []);

  return {
    user: state.user,
    userRole: state.user?.role as UserRole | null,
    authLoading: state.isLoading,
    authError: state.error,
    login,
    requestAccount,
    logout,
    isAuthenticated: !!state.user,
  };
}