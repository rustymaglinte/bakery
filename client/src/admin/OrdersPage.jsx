import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";
import { api } from "../api/client";
import useApi from "../hooks/useApi";
import { formatPrice } from "../utils/formatPrice";
import { useAuth } from "./auth/authContext";

const STATUS = {
  pending_payment: { label: "Awaiting payment", bg: "warning", text: "dark" },
  confirmed: { label: "Confirmed", bg: "success" },
  ready: { label: "Ready", bg: "primary" },
  picked_up: { label: "Picked up", bg: "secondary" },
  cancelled: { label: "Cancelled", bg: "secondary" },
  no_show: { label: "No-show", bg: "danger" },
};
const OPEN = new Set(["pending_payment", "confirmed", "ready"]);

const addDays = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const formatPhone = (digits) =>
  digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : digits;

function paymentBadge(order) {
  if (order.status === "cancelled" && order.paymentMethod === "online" && order.paymentStatus === "paid") {
    return <Badge bg="danger">Refund pending</Badge>;
  }
  if (order.paymentStatus === "paid") return <Badge bg="success">{order.paymentMethod === "online" ? "Paid online" : "Paid"}</Badge>;
  if (order.paymentStatus === "refunded") return <Badge bg="secondary">Refunded</Badge>;
  if (order.paymentMethod === "pickup") return <Badge bg="warning" text="dark">Collect {formatPrice(order.totalCents)}</Badge>;
  return <Badge bg="light" text="dark">Unpaid</Badge>;
}

export default function OrdersPage() {
  const { expire } = useAuth();
  const [params, setParams] = useSearchParams();
  const requestedDate = params.get("date");
  const { data, loading, error, reload } = useApi(
    requestedDate ? `/admin/orders?date=${encodeURIComponent(requestedDate)}` : "/admin/orders",
  );
  const [showAll, setShowAll] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [cancelError, setCancelError] = useState(null);

  useEffect(() => {
    if (error?.status === 401) expire();
  }, [error, expire]);

  // The date being asked for wins over the data still on screen, so quick
  // clicks on ‹ › step from the right day.
  const date = requestedDate ?? data?.date;
  const switching = Boolean(data) && loading && data.date !== date;
  const setDate = (next) => setParams(next ? { date: next } : {});

  const visible = useMemo(
    () => (data?.orders ?? []).filter((o) => showAll || OPEN.has(o.status)),
    [data, showAll],
  );
  const byWindow = useMemo(() => Map.groupBy(visible, (o) => o.pickupWindowLabel), [visible]);
  const hiddenCount = (data?.orders.length ?? 0) - visible.length;

  // Returns null on success, or the error message.
  async function act(order, path, body, success, { showError = true } = {}) {
    setBusyId(order.id);
    setNotice(null);
    try {
      await api(`/admin/orders/${order.id}/${path}`, { method: "POST", body });
      setNotice({ variant: "success", text: success });
      reload();
      return null;
    } catch (err) {
      if (err.status === 401) expire();
      else if (showError) setNotice({ variant: "danger", text: `${order.number}: ${err.message}` });
      return err.message;
    } finally {
      setBusyId(null);
    }
  }

  async function confirmCancel() {
    const order = cancelling;
    const refunded = order.paymentMethod === "online" && order.paymentStatus === "paid";
    setCancelError(null);
    // Errors are shown inside the dialog, which stays open.
    const failure = await act(
      order,
      "cancel",
      undefined,
      `${order.number} cancelled${refunded ? " and refunded" : ""}. The customer has been emailed.`,
      { showError: false },
    );
    if (failure) setCancelError(failure);
    else setCancelling(null);
  }

  const closeCancel = () => {
    setCancelling(null);
    setCancelError(null);
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 mb-0">Orders {data && <small className="text-muted fs-5">· {data.dateLabel}</small>}</h1>
        <div className="d-flex align-items-center gap-2 admin-no-print">
          <Button variant="outline-dark" size="sm" onClick={() => setDate(addDays(date, -1))} disabled={!date} aria-label="Previous day">
            ‹
          </Button>
          <Form.Control
            type="date"
            size="sm"
            value={date ?? ""}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Pickup date"
            style={{ width: "10rem" }}
          />
          <Button variant="outline-dark" size="sm" onClick={() => setDate(addDays(date, 1))} disabled={!date} aria-label="Next day">
            ›
          </Button>
          {data && date !== data.today && (
            <Button variant="link" size="sm" onClick={() => setDate(null)}>
              Today
            </Button>
          )}
          <Button variant="outline-secondary" size="sm" onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>

      {data?.upcoming.length > 0 && (
        <div className="d-flex flex-wrap gap-2 mb-3 admin-no-print" aria-label="Upcoming pickup days">
          {data.upcoming.map((u) => (
            <Button
              key={u.date}
              size="sm"
              variant={u.date === date ? "dark" : "outline-dark"}
              onClick={() => setDate(u.date)}
            >
              {u.label} <Badge bg={u.date === date ? "light" : "secondary"} text={u.date === date ? "dark" : undefined}>{u.orders}</Badge>
            </Button>
          ))}
        </div>
      )}

      {notice && (
        <Alert variant={notice.variant} dismissible onClose={() => setNotice(null)}>
          {notice.text}
        </Alert>
      )}

      {switching && (
        <div className="small text-muted mb-2" role="status">
          <Spinner size="sm" className="me-2" aria-hidden="true" />
          Loading {date}…
        </div>
      )}

      {loading && !data ? (
        <div className="py-5 text-center" role="status">
          <Spinner animation="border" />
          <span className="visually-hidden">Loading orders…</span>
        </div>
      ) : error && error.status !== 401 ? (
        <Alert variant="danger">
          Couldn&apos;t load orders: {error.message}{" "}
          <Button variant="link" className="p-0 align-baseline" onClick={reload}>
            Try again
          </Button>
        </Alert>
      ) : data ? (
        <Row className="g-4" style={switching ? { opacity: 0.5 } : undefined} aria-busy={switching}>
          <Col lg={4} className="order-lg-2">
            <section className="admin-prep" aria-labelledby="prep-title">
              <h2 id="prep-title" className="h5">
                Prep list
              </h2>
              {data.prepList.length === 0 ? (
                <p className="text-muted mb-0">Nothing to prepare for this day.</p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {data.prepList.map((p) => (
                    <li key={p.productId} className="d-flex justify-content-between border-bottom py-1">
                      <span>{p.name}</span>
                      <strong>{p.quantity}</strong>
                    </li>
                  ))}
                </ul>
              )}
              <p className="small text-muted mt-2 mb-0">Confirmed, ready and picked-up orders.</p>
            </section>
          </Col>

          <Col lg={8}>
            <Form.Check
              type="switch"
              id="show-all-orders"
              className="mb-2 admin-no-print"
              label={`Show cancelled and completed orders${hiddenCount > 0 && !showAll ? ` (${hiddenCount})` : ""}`}
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
            />
            {visible.length === 0 ? (
              <p className="text-muted py-4">No {showAll ? "" : "open "}orders for this day.</p>
            ) : (
              [...byWindow].map(([window, orders]) => (
                <section key={window} aria-label={`Pickup ${window}`}>
                  <h2 className="admin-window-heading">{window}</h2>
                  <div className="d-grid gap-2">
                    {orders.map((o) => (
                      <article key={o.id} className={`admin-order ${OPEN.has(o.status) ? "" : "inactive"}`} aria-label={`Order ${o.number}`}>
                        <div className="d-flex flex-wrap justify-content-between gap-2">
                          <div>
                            <strong className="me-2">{o.number}</strong>
                            {o.customerName}
                            <div className="small">
                              <a href={`tel:${o.customerPhone}`}>{formatPhone(o.customerPhone)}</a>
                              {" · "}
                              <a href={`mailto:${o.customerEmail}`}>{o.customerEmail}</a>
                            </div>
                          </div>
                          <div className="d-flex gap-1 align-items-start">
                            {paymentBadge(o)}
                            <Badge bg={STATUS[o.status].bg} text={STATUS[o.status].text}>
                              {STATUS[o.status].label}
                            </Badge>
                          </div>
                        </div>
                        <ul className="mb-1 mt-2 ps-3">
                          {o.items.map((i) => (
                            <li key={i.productId}>
                              {i.quantity} × {i.name}
                            </li>
                          ))}
                        </ul>
                        {o.notes && <div className="small fst-italic mb-1">Note: {o.notes}</div>}
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2">
                          <strong>{formatPrice(o.totalCents)}</strong>
                          <div className="d-flex flex-wrap gap-1 admin-no-print">
                            {o.status === "confirmed" && (
                              <Button size="sm" variant="primary" disabled={busyId === o.id} onClick={() => act(o, "status", { status: "ready" }, `${o.number} marked ready. The customer has been emailed.`)}>
                                Mark ready
                              </Button>
                            )}
                            {["confirmed", "ready"].includes(o.status) && (
                              <>
                                {o.paymentMethod === "pickup" && o.paymentStatus === "unpaid" && (
                                  <Button size="sm" variant="outline-success" disabled={busyId === o.id} onClick={() => act(o, "paid", undefined, `${o.number} marked as paid.`)}>
                                    Mark paid
                                  </Button>
                                )}
                                <Button size="sm" variant="success" disabled={busyId === o.id} onClick={() => act(o, "status", { status: "picked_up" }, `${o.number} picked up.`)}>
                                  Picked up
                                </Button>
                                <Button size="sm" variant="outline-secondary" disabled={busyId === o.id} onClick={() => act(o, "status", { status: "no_show" }, `${o.number} marked as a no-show. Their next order must be paid online.`)}>
                                  No-show
                                </Button>
                              </>
                            )}
                            {!["cancelled", "picked_up"].includes(o.status) && (
                              <Button size="sm" variant="outline-danger" disabled={busyId === o.id} onClick={() => setCancelling(o)}>
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))
            )}
          </Col>
        </Row>
      ) : null}

      {cancelling && (
        <Modal show onHide={busyId ? undefined : closeCancel} centered>
          <Modal.Header closeButton={!busyId}>
            <Modal.Title>Cancel {cancelling.number}?</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {cancelError && (
              <Alert variant="danger" className="mb-3">
                {cancelError}
              </Alert>
            )}
            <p className="mb-0">
              {cancelling.customerName}&apos;s order will be cancelled and they&apos;ll get an email.
              {cancelling.paymentMethod === "online" && cancelling.paymentStatus === "paid" &&
                ` Their payment of ${formatPrice(cancelling.totalCents)} will be refunded to their card.`}
              {cancelling.paymentMethod === "pickup" && cancelling.paymentStatus === "paid" &&
                " They paid in person, so refund them at the counter."}
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={closeCancel} disabled={Boolean(busyId)}>
              Keep order
            </Button>
            <Button variant="danger" onClick={confirmCancel} disabled={Boolean(busyId)}>
              {busyId && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              Cancel order
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </>
  );
}
