import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Spinner from "react-bootstrap/Spinner";
import Table from "react-bootstrap/Table";
import { api } from "../api/client";
import { PAYMENT_MAX_POLLS, queryKeys, useCustomerOrder } from "../hooks/queries";
import { clearPendingOrder } from "../cart/pendingOrder";
import { formatPrice } from "../utils/formatPrice";
import PageShell from "./PageShell";
import ConfirmDialog from "../components/ConfirmDialog";
import { BAKERY, BAKERY_ADDRESS } from "../bakery";
import { useOrderingOptions } from "../hooks/queries";
import { customerPaymentText, orderStatusBadge } from "../orders/labels";
import { redirectTo } from "./redirect";




export default function OrderPage() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const checkout = searchParams.get("checkout");
  const justPlaced = searchParams.get("placed") === "1";

  const queryClient = useQueryClient();
  const { data: order, error, reload: load, updates } = useCustomerOrder(token, {
    pollWhilePending: checkout === "success",
  });
  const [confirmCancel, setConfirmCancel] = useState(false);
  const cutoffLabel = useOrderingOptions().data?.cutoffLabel ?? "the cutoff time";
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Once the order is paid or cancelled, stop reminding about it at checkout.
  useEffect(() => {
    if (order && order.status !== "pending_payment") clearPendingOrder(order.number);
  }, [order]);

  useEffect(() => {
    document.title = order ? `Order ${order.number} · My Bakery` : "Your order · My Bakery";
    return () => {
      document.title = "My Bakery";
    };
  }, [order]);

  // Back from Stripe: the webhook usually lands within seconds; the query
  // polls briefly (see useCustomerOrder).
  const waitingForPayment =
    checkout === "success" && order?.status === "pending_payment" && updates <= PAYMENT_MAX_POLLS;

  async function cancelOrder() {
    setBusy(true);
    setActionError(null);
    try {
      const cancelled = await api(`/orders/${token}/cancel`, { method: "POST" });
      queryClient.setQueryData(queryKeys.order(token), cancelled);
      setConfirmCancel(false);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function completePayment() {
    setBusy(true);
    setActionError(null);
    try {
      const { checkoutUrl } = await api(`/orders/${token}/checkout`, { method: "POST" });
      redirectTo(checkoutUrl);
    } catch (err) {
      setActionError(err.message);
      setBusy(false);
      load();
    }
  }

  if (error && !order) {
    return (
      <PageShell>
        <h1 className="h3">Order not found</h1>
        <p>
          {error.status === 404
            ? "This link isn't valid anymore. Order links stop working a week after pickup."
            : "We couldn't load your order. Please try again in a moment."}
        </p>
        <Link to="/">Back to My Bakery</Link>
      </PageShell>
    );
  }

  if (!order) {
    return (
      <PageShell>
        <div className="py-5 text-center" role="status">
          <Spinner animation="border" />
          <span className="visually-hidden">Loading your order…</span>
        </div>
      </PageShell>
    );
  }

  const status = orderStatusBadge(order.status, "customer");

  return (
    <PageShell>
      {justPlaced && order.status === "confirmed" && (
        <Alert variant="success">
          <strong>Thank you! Your order is placed.</strong> We&apos;ve emailed you a confirmation with a
          link back to this page.
        </Alert>
      )}
      {waitingForPayment && (
        <Alert variant="info" role="status">
          <Spinner size="sm" className="me-2" aria-hidden="true" />
          Confirming your payment…
        </Alert>
      )}
      {checkout === "success" && order.status === "confirmed" && (
        <Alert variant="success">
          <strong>Payment received. Thank you!</strong> Your confirmation is on its way to your inbox.
        </Alert>
      )}
      {order.status === "pending_payment" && !waitingForPayment && (
        <Alert variant="warning">
          {checkout === "success"
            ? "We haven't received confirmation of your payment yet. Refresh this page in a minute, or complete the payment below."
            : "Your payment wasn't completed, so this order isn't confirmed yet."}
        </Alert>
      )}
      {actionError && !confirmCancel && <Alert variant="danger">{actionError}</Alert>}

      <div className="order-panel">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <h1 className="h3 mb-1">Order {order.number}</h1>
            <div className="text-muted">for {order.customerName}</div>
          </div>
          <Badge bg={status.bg} text={status.text} className="fs-6">
            {status.label}
          </Badge>
        </div>

        <dl className="row mb-3">
          <dt className="col-sm-3">Pickup</dt>
          <dd className="col-sm-9">
            {order.pickupDateLabel}, {order.pickupWindowLabel}
          </dd>
          <dt className="col-sm-3">Where</dt>
          <dd className="col-sm-9">
            {BAKERY.name}, {BAKERY_ADDRESS}
          </dd>
          <dt className="col-sm-3">Payment</dt>
          <dd className="col-sm-9">{customerPaymentText(order)}</dd>
        </dl>

        <Table size="sm" className="mb-3">
          <tbody>
            {order.items.map((item) => (
              <tr key={item.name}>
                <td className="text-nowrap">{item.quantity} ×</td>
                <td>{item.name}</td>
                <td className="text-end">{formatPrice(item.unitPriceCents * item.quantity)}</td>
              </tr>
            ))}
            <tr className="fw-bold">
              <td></td>
              <td>Total</td>
              <td className="text-end">{formatPrice(order.totalCents)}</td>
            </tr>
          </tbody>
        </Table>

        <div className="d-flex flex-wrap gap-2">
          {order.canPay && (
            <Button variant="dark" onClick={completePayment} disabled={busy}>
              Complete payment
            </Button>
          )}
          {order.canCancel && (
            <Button variant="outline-danger" onClick={() => setConfirmCancel(true)} disabled={busy}>
              Cancel order
            </Button>
          )}
        </div>
        {!order.canCancel && ["confirmed", "ready"].includes(order.status) && (
          <p className="small text-muted mt-2 mb-0">
            Need to change something? Online cancellation closes at {cutoffLabel} the day before
            pickup, so please call the bakery.
          </p>
        )}
      </div>

      {confirmCancel && (
        <ConfirmDialog
          title="Cancel this order?"
          confirmLabel="Cancel order"
          cancelLabel="Keep order"
          busy={busy}
          error={actionError}
          onConfirm={cancelOrder}
          onCancel={() => {
            setConfirmCancel(false);
            setActionError(null);
          }}
        >
          {order.paymentStatus === "paid"
            ? `Your payment of ${formatPrice(order.totalCents)} will be refunded to your card.`
            : "Your order will be cancelled."}
        </ConfirmDialog>
      )}
    </PageShell>
  );
}
