import { Router } from "express";
import { z } from "zod";
import { HttpError, notFound } from "../lib/httpError.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { ORDERING, addDays, bakeryNow, formatPickupDate, formatWindow, isValidDateString } from "../ordering/schedule.js";
import { countOpenOrdersByDate, getItemsForOrders, listOrdersForDate } from "../repos/orders.js";

// Orders that count toward what the kitchen needs to bake
const PREP_STATUSES = new Set(["confirmed", "ready", "picked_up"]);

const statusSchema = z.object({ status: z.enum(["confirmed", "ready", "picked_up", "no_show"]) });
const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

function toAdminJson(order, items) {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    customerName: order.customer_name,
    customerEmail: order.customer_email,
    customerPhone: order.customer_phone,
    notes: order.notes,
    pickupDate: order.pickup_date,
    pickupHour: order.pickup_hour,
    pickupWindowLabel: formatWindow(order.pickup_hour),
    totalCents: order.total_cents,
    cancelReason: order.cancel_reason,
    createdAt: order.created_at,
    items: items.map((i) => ({
      productId: i.product_id,
      name: i.product_name,
      quantity: i.quantity,
      unitPriceCents: i.unit_price_cents,
    })),
  };
}

export function adminOrdersRouter({ pool, orders, clock }) {
  const router = Router();
  router.use(requireAdmin);

  const parseId = (raw) => {
    const result = idSchema.safeParse(raw);
    if (!result.success) throw notFound("Order");
    return result.data;
  };

  // Orders for one pickup day plus the kitchen prep list for that day.
  router.get("/", async (req, res) => {
    const today = bakeryNow(clock()).date;
    const date = req.query.date ?? today;
    if (!isValidDateString(date)) throw new HttpError(400, "Invalid date", { date: "Use YYYY-MM-DD" });

    const rows = await listOrdersForDate(pool, date);
    const items = rows.length ? await getItemsForOrders(pool, rows.map((o) => o.id)) : [];
    const itemsByOrder = Map.groupBy(items, (i) => i.order_id);

    const prep = new Map();
    for (const order of rows) {
      if (!PREP_STATUSES.has(order.status)) continue;
      for (const item of itemsByOrder.get(order.id) ?? []) {
        const entry = prep.get(item.product_id) ?? { productId: item.product_id, name: item.product_name, quantity: 0 };
        entry.quantity += item.quantity;
        prep.set(item.product_id, entry);
      }
    }

    const upcoming = await countOpenOrdersByDate(pool, today, addDays(today, ORDERING.maxDaysAhead));
    res.set("Cache-Control", "no-store");
    res.json({
      date,
      dateLabel: formatPickupDate(date),
      today,
      orders: rows.map((o) => toAdminJson(o, itemsByOrder.get(o.id) ?? [])),
      prepList: [...prep.values()].sort((a, b) => a.name.localeCompare(b.name)),
      upcoming: upcoming.map((u) => ({ ...u, label: formatPickupDate(u.date) })),
    });
  });

  router.post("/:id/status", async (req, res) => {
    const { status } = statusSchema.parse(req.body ?? {});
    const order = await orders.setStatus(parseId(req.params.id), status);
    res.json({ id: order.id, status: order.status });
  });

  router.post("/:id/paid", async (req, res) => {
    const order = await orders.markPaidAtPickup(parseId(req.params.id));
    res.json({ id: order.id, paymentStatus: order.payment_status });
  });

  router.post("/:id/cancel", async (req, res) => {
    const order = await orders.cancelOrder(parseId(req.params.id), { byAdmin: true });
    res.json({ id: order.id, status: order.status, paymentStatus: order.payment_status });
  });

  return router;
}
