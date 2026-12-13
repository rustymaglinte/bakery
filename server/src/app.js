import path from "node:path";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/errorHandler.js";
import { sameOrigin } from "./middleware/sameOrigin.js";
import { healthRouter } from "./routes/health.js";
import { categoriesRouter } from "./routes/categories.js";
import { productsRouter } from "./routes/products.js";
import { authRouter } from "./routes/auth.js";
import { imagesRouter } from "./routes/images.js";
import { createSessionMiddleware } from "./lib/session.js";
import { createTurnstileVerifier } from "./lib/turnstile.js";
import { createTokenService } from "./ordering/tokens.js";
import { createOrderService } from "./ordering/service.js";
import { ordersRouter } from "./routes/orders.js";
import { stripeWebhookRouter } from "./routes/stripeWebhook.js";
import { adminOrdersRouter } from "./routes/adminOrders.js";
import { createRequireAdmin } from "./middleware/requireAdmin.js";

// `payments` is the Stripe adapter (null disables online payment); `turnstile`
// and `clock` can be replaced in tests.
export function createApp({
  config,
  pool,
  payments = null,
  turnstile = createTurnstileVerifier(config.turnstileSecretKey, {
    expectedHostname: new URL(config.publicUrl).hostname,
  }),
  clock = () => new Date(),
}) {
  const app = express();
  const tokens = createTokenService(config.sessionSecret);
  const orders = createOrderService({ pool, payments, config, tokens, clock });
  const requireAdmin = createRequireAdmin({ pool, clock });

  if (config.trustProxy) {
    app.set("trust proxy", config.trustProxy);
  } else {
    app.use(warnIfProxiedWithoutTrust());
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "default-src": ["'self'"],
          "script-src": ["'self'", "https://challenges.cloudflare.com"],
          // react-bootstrap sets inline style attributes (carousel, collapse)
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com"],
          "img-src": ["'self'", "data:", "blob:"],
          "frame-src": [
            "https://maps.google.com",
            "https://www.google.com",
            "https://challenges.cloudflare.com",
          ],
          "connect-src": ["'self'"],
          "object-src": ["'none'"],
          "base-uri": ["'self'"],
          "form-action": ["'self'"],
          "frame-ancestors": ["'none'"],
        },
      },
    }),
  );

  // Needs the raw request body, so it comes before the JSON parser.
  app.use("/api/stripe/webhook", stripeWebhookRouter({ payments, orders }));

  app.use(express.json({ limit: "100kb" }));

  const api = express.Router();
  // Before the session middleware, so a database outage reports 503 even for
  // requests that carry a session cookie.
  api.use("/health", healthRouter({ pool }));
  api.use(sameOrigin);
  api.use(createSessionMiddleware({ config, pool }));
  api.use("/auth", authRouter({ config, pool, requireAdmin, clock }));
  api.use("/categories", categoriesRouter({ pool }));
  api.use("/products", productsRouter({ pool, requireAdmin }));
  api.use(ordersRouter({ pool, config, payments, turnstile, tokens, orders, clock }));
  api.use("/admin/orders", adminOrdersRouter({ pool, orders, clock, requireAdmin }));
  api.use((req, res) => res.status(404).json({ error: "Not found" }));
  app.use("/api", api);

  // Product photos, stored in PostgreSQL.
  app.use("/images", imagesRouter({ pool }));

  if (config.clientDist) serveClient(app, config.clientDist);

  app.use(errorHandler);
  app.locals.orders = orders;
  return app;
}

// Behind a reverse proxy every request seems to come from the proxy's address
// unless TRUST_PROXY is set, which makes per-IP rate limits apply to all
// visitors together. Warn once so the misconfiguration is visible.
function warnIfProxiedWithoutTrust(log = console) {
  let warned = false;
  return (req, res, next) => {
    if (!warned && req.headers["x-forwarded-for"]) {
      warned = true;
      log.warn(
        "Requests carry X-Forwarded-For but TRUST_PROXY is 0: rate limits will treat all " +
          "visitors as one. Set TRUST_PROXY to the number of proxies in front of the app.",
      );
    }
    next();
  };
}

// Serves the built React app: hashed assets are cached long-term, and any
// other GET falls back to index.html so client-side routes (/admin) work.
function serveClient(app, clientDist) {
  app.use(
    "/assets",
    express.static(path.join(clientDist, "assets"), { immutable: true, maxAge: "1y" }),
  );
  app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
  app.get("/{*splat}", (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(clientDist, "index.html"));
  });
}
