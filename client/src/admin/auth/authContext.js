import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

// { status: "loading" | "ready", admin: { email } | null, notice, login, logout, expire }
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
