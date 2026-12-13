import session from "express-session";
import connectPgSimple from "connect-pg-simple";

const PgStore = connectPgSimple(session);

export const SESSION_COOKIE = "bakery.sid";
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

export function sessionCookieOptions(config) {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: config.cookieSecure,
    path: "/",
  };
}

export function createSessionMiddleware({ config, pool }) {
  return session({
    name: SESSION_COOKIE,
    store: new PgStore({
      pool,
      tableName: "session",
      // Expired sessions are cleaned up every 15 minutes (not in tests, where
      // the timer would keep the process alive).
      pruneSessionInterval: config.env === "test" ? false : 15 * 60,
    }),
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    // Sliding expiry: the 8-hour window restarts on each request.
    rolling: true,
    cookie: { ...sessionCookieOptions(config), maxAge: EIGHT_HOURS },
  });
}

// Promise wrappers around express-session's callback API
export const regenerateSession = (req) =>
  new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
export const saveSession = (req) =>
  new Promise((resolve, reject) => req.session.save((err) => (err ? reject(err) : resolve())));
export const destroySession = (req) =>
  new Promise((resolve, reject) => req.session.destroy((err) => (err ? reject(err) : resolve())));
