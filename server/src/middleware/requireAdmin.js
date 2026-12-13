export function requireAdmin(req, res, next) {
  if (!req.session?.adminId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  return next();
}
