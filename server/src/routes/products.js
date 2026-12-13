import { Router } from "express";
import { listVisibleProducts, toProductJson } from "../repos/products.js";

export function productsRouter({ pool }) {
  const router = Router();

  router.get("/", async (req, res) => {
    const rows = await listVisibleProducts(pool);
    res.json(rows.map((row) => toProductJson(row)));
  });

  return router;
}
