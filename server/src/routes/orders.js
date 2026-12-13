import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { withTransaction } from "../db/transaction.js";
import { HttpError, notFound } from "../lib/httpError.js";
import { priceCart } from "../ordering/cart.js";
import {
  ORDERING,
  bakeryNow,
  formatPickupDate,
  formatWindow,
  isBeforeCutoff,
  isManageLinkValid,
  pickupOptions,
  validatePickup,
} from "../ordering/schedule.js";
import { hashToken, isWellFormedToken, newOrderNumber } from "../ordering/tokens.js";
import {
  findOrderByIdempotencyKey,
  findOrderByTokenHash,
  getOrderItems,
  hasNoShow,
  hasOpenPayAtPickupOrder,
  insertOrder,
  insertOrderItems,
  lockCustomer,
  updateOrder,
} from "../repos/orders.js";

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(99),
      }),
      { error: "Your order is empty" },
    )
    .min(1, "Your order is empty")
    .max(50, "Too many different items"),
  pickupDate: z.string({ error: "Choose a pickup date" }),
  pickupHour: z.number({ error: "Choose a pickup time" }).int(),
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be 100 characters or fewer"),
  email: z.string({ error: "Email is required" }).trim().max(254).pipe(z.email("Enter a valid email address")),
  phone: z
    .string({ error: "Phone number is required" })
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{7,15}$/, "Enter a valid phone number")),
  notes: z.string().trim().max(500, "Notes must be 500 characters or fewer").default(""),
  paymentMethod: z.enum(["online", "pickup"], { error: "Choose how you'd like to pay" }),
  idempotencyKey: z.uuid(),
  turnstileToken: z.string().optional(),
});

function toCustomerJson(order, items, { now, onlinePayments }) {
  return {
    number: order.number,
    status: order.status,
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    pickupDate: order.pickup_date,
    pickupDateLabel: formatPickupDate(order.pickup_date),
    pickupHour: order.pickup_hour,
    pickupWindowLabel: formatWindow(order.pickup_hour),
    customerName: order.customer_name,
    items: items.map((i) => ({
      name: i.product_name,
      quantity: i.quantity,
      unitPriceCents: i.unit_price_cents,
    })),
    totalCents: order.total_cents,
    canCancel:
      ["pending_payment", "confirmed"].includes(order.status) &&
      isBeforeCutoff(order.pickup_date, now),
    canPay: order.status === "pending_payment" && onlinePayments,
  };
}

const limiter = (limit, windowMs, message) =>
  rateLimit({ windowMs, limit, standardHeaders: "draft-8", legacyHeaders: false, message: { error: message } });

export function ordersRouter({ pool, config, payments, turnstile, tokens, orders, clock }) {
  const router = Router();
  const tooMany = "Too many requests. Please wait a few minutes and try again.";
  const placeLimiter = limiter(config.orderRateLimit, 60 * 60 * 1000, tooMany);
  const lookupLimiter = limiter(120, 15 * 60 * 1000, tooMany);

  async function startCheckout(order) {
    const items = await getOrderItems(pool, order.id);
    const token = tokens.tokenFor(order.token_nonce);
    const session = await payments.createCheckoutSession({
      order,
      items,
      successUrl: `${config.publicUrl}/orders/${token}?checkout=success`,
      cancelUrl: `${config.publicUrl}/orders/${token}?checkout=cancelled`,
    });
    await updateOrder(pool, order.id, { stripeSessionId: session.id });
    return session.url;
  }

  async function findByToken(token) {
    if (!isWellFormedToken(token)) return null;
    const order = await findOrderByTokenHash(pool, hashToken(token));
    if (!order || !isManageLinkValid(order.pickup_date, clock())) return null;
    return order;
  }

  // What the checkout form needs: pickup dates/times and feature switches.
  router.get("/ordering/options", (req, res) => {
    res.json({
      pickupDates: pickupOptions(clock()),
      cutoffHour: ORDERING.cutoffHour,
      maxDaysAhead: ORDERING.maxDaysAhead,
      onlinePayments: Boolean(payments),
      turnstileSiteKey: config.turnstileSiteKey,
    });
  });

  router.post("/orders", placeLimiter, async (req, res) => {
    const input = orderSchema.parse(req.body ?? {});
    const now = clock();

    // A retried submission returns the order created the first time.
    const existing = await findOrderByIdempotencyKey(pool, input.idempotencyKey);
    if (existing) return res.json({ number: existing.number, status: existing.status, duplicate: true });

    const human = await turnstile.verify(input.turnstileToken, req.ip);
    if (!human.ok) {
      throw new HttpError(
        400,
        human.reason === "unavailable"
          ? "We couldn't verify your request. Please try again."
          : "Please complete the verification check.",
        { turnstile: "Verification failed" },
      );
    }

    const pickupErrors = validatePickup(input.pickupDate, input.pickupHour, now);
    if (pickupErrors) throw new HttpError(400, "Choose another pickup time", pickupErrors);

    const ids = [...new Set(input.items.map((i) => i.productId))];
    const { rows: products } = await pool.query(
      `SELECT p.id, p.name, p.price_cents, p.removed_at,
              COALESCE(p.max_per_order, c.default_max_per_order) AS effective_max_per_order,
              c.requires_prepayment
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.id = ANY($1)`,
      [ids],
    );
    const cart = priceCart(input.items, products);
    if (cart.errors) throw new HttpError(400, "Some items can't be ordered", cart.errors);

    if (input.paymentMethod === "online" && !payments) {
      throw new HttpError(400, "Online payment isn't available right now", {
        paymentMethod: "Choose pay at pickup",
      });
    }
    if (input.paymentMethod === "pickup" && cart.requiresPrepayment) {
      throw new HttpError(400, "Orders with cakes need to be paid online", {
        paymentMethod: "Orders with cakes need to be paid online",
      });
    }

    let placed;
    try {
      placed = await withTransaction(pool, async (tx) => {
        if (input.paymentMethod === "pickup") {
          await lockCustomer(tx, input.email, input.phone);
          if (await hasNoShow(tx, input.email, input.phone)) {
            throw new HttpError(400, "Please pay online for this order", {
              paymentMethod: "Please pay online for this order",
            });
          }
          if (await hasOpenPayAtPickupOrder(tx, input.email, input.phone, bakeryNow(now).date)) {
            throw new HttpError(400, "You already have an order to pay at pickup", {
              paymentMethod:
                "You already have an upcoming order to pay at pickup. Please pay online for this one.",
            });
          }
        }

        const issued = tokens.issue();
        let created = null;
        while (!created) {
          created = await insertOrder(tx, {
            number: newOrderNumber(),
            tokenNonce: issued.nonce,
            tokenHash: issued.hash,
            status: input.paymentMethod === "pickup" ? "confirmed" : "pending_payment",
            paymentMethod: input.paymentMethod,
            customerName: input.name,
            customerEmail: input.email,
            customerPhone: input.phone,
            notes: input.notes,
            pickupDate: input.pickupDate,
            pickupHour: input.pickupHour,
            totalCents: cart.totalCents,
            idempotencyKey: input.idempotencyKey,
          });
        }
        await insertOrderItems(tx, created.id, cart.lines);
        if (input.paymentMethod === "pickup") await orders.queueConfirmationEmails(tx, created);
        return { token: issued.token, order: created };
      });
    } catch (err) {
      // Two identical submissions raced; return the one that won.
      if (err.constraint === "orders_idempotency_key_key") {
        const winner = await findOrderByIdempotencyKey(pool, input.idempotencyKey);
        return res.json({ number: winner.number, status: winner.status, duplicate: true });
      }
      throw err;
    }
    const { token, order } = placed;

    const response = { number: order.number, status: order.status, managePath: `/orders/${token}` };
    if (order.payment_method === "online") {
      try {
        response.checkoutUrl = await startCheckout(order);
      } catch (err) {
        console.error(`Stripe checkout for order ${order.number} failed:`, err.message);
        await updateOrder(pool, order.id, { status: "cancelled", cancelReason: "checkout_failed" });
        throw new HttpError(502, "We couldn't start the online payment. Please try again.");
      }
    }
    return res.status(201).json(response);
  });

  router.get("/orders/:token", lookupLimiter, async (req, res) => {
    const order = await findByToken(req.params.token);
    if (!order) throw notFound("Order");
    const items = await getOrderItems(pool, order.id);
    res.set("Cache-Control", "no-store");
    res.json(toCustomerJson(order, items, { now: clock(), onlinePayments: Boolean(payments) }));
  });

  router.post("/orders/:token/cancel", lookupLimiter, async (req, res) => {
    const order = await findByToken(req.params.token);
    if (!order) throw notFound("Order");
    const cancelled = await orders.cancelOrder(order.id);
    const items = await getOrderItems(pool, order.id);
    res.json(toCustomerJson(cancelled, items, { now: clock(), onlinePayments: Boolean(payments) }));
  });

  // Resume payment for an order whose checkout was abandoned.
  router.post("/orders/:token/checkout", lookupLimiter, async (req, res) => {
    const order = await findByToken(req.params.token);
    if (!order) throw notFound("Order");
    if (order.status !== "pending_payment" || !payments) {
      throw new HttpError(409, "This order doesn't need payment");
    }
    if (order.stripe_session_id) {
      const session = await payments.retrieveSession(order.stripe_session_id);
      if (session.status === "open") return res.json({ checkoutUrl: session.url });
      if (session.paymentStatus === "paid") {
        await orders.confirmOnlinePayment(order.stripe_session_id, session.paymentIntentId);
        throw new HttpError(409, "This order is already paid");
      }
    }
    res.json({ checkoutUrl: await startCheckout(order) });
  });

  return router;
}
