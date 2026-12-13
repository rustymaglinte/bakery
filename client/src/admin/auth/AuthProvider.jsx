import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { AuthContext } from "./authContext";

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", admin: null, notice: null });

  // Restore an existing session on load.
  useEffect(() => {
    let active = true;
    api("/auth/me")
      .then((admin) => active && setState({ status: "ready", admin, notice: null }))
      .catch(() => active && setState({ status: "ready", admin: null, notice: null }));
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const admin = await api("/auth/login", { method: "POST", body: { email, password } });
    setState({ status: "ready", admin, notice: null });
  }, []);

  // Only reports success once the server has ended the session; otherwise the
  // admin stays signed in here too, rather than looking signed out while the
  // session is still valid (e.g. on a shared computer).
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setState({ status: "ready", admin: null, notice: "You have been signed out." });
  }, []);

  // Called when the API answers 401 mid-session (expired or revoked).
  const expire = useCallback(() => {
    setState({
      status: "ready",
      admin: null,
      notice: "Your session has expired. Please sign in again.",
    });
  }, []);

  const value = useMemo(() => ({ ...state, login, logout, expire }), [state, login, logout, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
