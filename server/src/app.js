import path from "node:path";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/errorHandler.js";
import { sameOrigin } from "./middleware/sameOrigin.js";
import { healthRouter } from "./routes/health.js";
import { categoriesRouter } from "./routes/categories.js";
import { productsRouter } from "./routes/products.js";
import { authRouter } from "./routes/auth.js";
import { createSessionMiddleware } from "./lib/session.js";

export function createApp({ config, pool }) {
  const app = express();

  if (config.trustProxy) app.set("trust proxy", config.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "default-src": ["'self'"],
          "script-src": ["'self'"],
          // react-bootstrap sets inline style attributes (carousel, collapse)
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com"],
          "img-src": ["'self'", "data:", "blob:"],
          "frame-src": ["https://maps.google.com", "https://www.google.com"],
          "connect-src": ["'self'"],
          "object-src": ["'none'"],
          "base-uri": ["'self'"],
          "form-action": ["'self'"],
          "frame-ancestors": ["'none'"],
        },
      },
    }),
  );

  app.use(express.json({ limit: "100kb" }));

  const api = express.Router();
  api.use(sameOrigin);
  api.use(createSessionMiddleware({ config, pool }));
  api.use("/health", healthRouter({ pool }));
  api.use("/auth", authRouter({ config, pool }));
  api.use("/categories", categoriesRouter({ pool }));
  api.use("/products", productsRouter({ config, pool }));
  api.use((req, res) => res.status(404).json({ error: "Not found" }));
  app.use("/api", api);

  // Product images. File names are random and never reused, so they can be
  // cached indefinitely.
  app.use(
    "/uploads",
    express.static(config.uploadDir, { immutable: true, maxAge: "1y", fallthrough: false }),
  );

  if (config.clientDist) serveClient(app, config.clientDist);

  app.use(errorHandler);
  return app;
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
