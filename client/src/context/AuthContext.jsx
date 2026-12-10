import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

const TOKEN_STORAGE_KEY = 'access_token';
const USER_STORAGE_KEY = 'user';

export const AuthContext = createContext(null);

function sanitizeUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') {
    return null;
  }

  return {
    id: rawUser.id,
    name: rawUser.name,
    email: rawUser.email,
    role: rawUser.role,
    ...(rawUser.createdAt !== undefined && { createdAt: rawUser.createdAt }),
    ...(rawUser.updatedAt !== undefined && { updatedAt: rawUser.updatedAt }),
  };
}

function readStoredToken() {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    return token && token.trim() ? token : null;
  } catch {
    return null;
  }
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return sanitizeUser(parsed);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken());
  const [user, setUser] = useState(() => readStoredUser());

  const login = useCallback((accessToken, rawUser) => {
    const safeUser = sanitizeUser(rawUser);

    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
      if (safeUser) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(safeUser));
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota/availability errors while keeping in-memory state updated.
    }

    setToken(accessToken);
    setUser(safeUser);
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }

    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token),
      login,
      logout,
    }),
    [token, user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
