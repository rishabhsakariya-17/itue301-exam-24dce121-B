import { createContext, useContext, useState } from 'react';

const STORAGE_USER_KEY = 'medislot_user';
const STORAGE_TOKEN_KEY = 'medislot_token';

export const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readStoredToken() {
  try {
    return localStorage.getItem(STORAGE_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(readStoredToken);

  const role = user?.role || null;

  const login = (userOrPayload, maybeToken) => {
    const nextUser = maybeToken ? userOrPayload : userOrPayload?.user;
    const nextToken = maybeToken || userOrPayload?.token;

    if (!nextUser || !nextToken) {
      return;
    }

    setUser(nextUser);
    setToken(nextToken);

    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser));
      localStorage.setItem(STORAGE_TOKEN_KEY, nextToken);
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);

    try {
      localStorage.removeItem(STORAGE_USER_KEY);
      localStorage.removeItem(STORAGE_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, role, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
