import { Router } from "express";
import { z } from "zod";
import { getImage } from "../repos/images.js";

const idSchema = z.uuid();

// Serves product photos from the database. An image's bytes never change for
// a given ID (a new photo gets a new ID), so responses are cached for a year
// and revalidation is answered without touching the database.
export function imagesRouter({ pool }) {
  const router = Router();

  router.get("/:id", async (req, res) => {
    const { success, data: id } = idSchema.safeParse(req.params.id);
    if (!success) return res.status(404).json({ error: "Not found" });

    const etag = `"${id}"`;
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.set("ETag", etag);
    if (req.get("if-none-match") === etag) return res.status(304).end();

    const image = await getImage(pool, id);
    if (!image) {
      res.set("Cache-Control", "no-store");
      res.removeHeader("ETag");
      return res.status(404).json({ error: "Not found" });
    }
    res.type(image.content_type).send(image.data);
  });

  return router;
}
