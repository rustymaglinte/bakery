import { Router } from "express";
import { listCategories } from "../repos/categories.js";

export function categoriesRouter({ pool }) {
  const router = Router();
  router.get("/", async (req, res) => {
    res.json(await listCategories(pool));
  });
  return router;
}
