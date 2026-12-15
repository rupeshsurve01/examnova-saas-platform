import { useCallback, useState } from "react";
import { AuthContext } from "./AuthContext";

function readSession() {
  try {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user"));
    if (user && token) return { user, token };
  } catch {
    // Unavailable or invalid saved data should still allow the sign-in page to render.
  }
  return { user: null, token: null };
}

export function AuthProvider({ children }) {
  const [{ user, token }, setSession] = useState(readSession);

  const login = ({ user, token }) => {
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("userId", user.id);
    localStorage.setItem("token", token);
    setSession({ user, token });
  };

  const logout = useCallback(() => {
    localStorage.removeItem("user");
    localStorage.removeItem("userId");
    localStorage.removeItem("token");
    setSession({ user: null, token: null });
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: Boolean(user && token), login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
