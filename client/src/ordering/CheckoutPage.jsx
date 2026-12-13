import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";
import { api } from "../api/client";
import CartLines from "../cart/CartLines";
import useCartLines from "../cart/useCartLines";
import useApi from "../hooks/useApi";
import { formatPrice } from "../utils/formatPrice";
import PageShell from "./PageShell";
import Turnstile from "./Turnstile";
import { redirectTo } from "./redirect";

const EMPTY_FORM = { pickupDate: "", pickupHour: "", name: "", email: "", phone: "", notes: "" };

function validate(form, paymentMethod) {
  const errors = {};
  if (!form.pickupDate) errors.pickupDate = "Choose a pickup date";
  if (form.pickupHour === "") errors.pickupHour = "Choose a pickup time";
  if (!form.name.trim()) errors.name = "Name is required";
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "Enter a valid email address";
  if (form.phone.replace(/\D/g, "").length < 7) errors.phone = "Enter a valid phone number";
  if (!paymentMethod) errors.paymentMethod = "Choose how you'd like to pay";
  return errors;
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, lines, unavailable, subtotalCents, requiresPrepayment, loading } = useCartLines();
  const options = useApi("/ordering/options");

  const [form, setForm] = useState(EMPTY_FORM);
  const [chosenPayment, setChosenPayment] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [notice, setNotice] = useState(null);
  // One key per checkout visit: a retried submit can't create a second order.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    document.title = "Order for pickup · My Bakery";
    return () => {
      document.title = "My Bakery";
    };
  }, []);

  const config = options.data;
  const onlineAvailable = Boolean(config?.onlinePayments);
  const pickupAllowed = !requiresPrepayment;
  // The customer's choice if it's still possible; otherwise the only remaining option.
  let paymentMethod = null;
  if (chosenPayment === "online" && onlineAvailable) paymentMethod = "online";
  else if (chosenPayment === "pickup" && pickupAllowed) paymentMethod = "pickup";
  else if (onlineAvailable && !pickupAllowed) paymentMethod = "online";
  else if (config && !onlineAvailable && pickupAllowed) paymentMethod = "pickup";

  const windows = useMemo(
    () => config?.pickupDates.find((d) => d.date === form.pickupDate)?.windows ?? [],
    [config, form.pickupDate],
  );

  const setField = (field) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value, ...(field === "pickupDate" && { pickupHour: "" }) }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    const found = validate(form, paymentMethod);
    if (config?.turnstileSiteKey && !turnstileToken) {
      found.turnstile = "Please wait for the verification check to finish";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const result = await api("/orders", {
        method: "POST",
        body: {
          items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          pickupDate: form.pickupDate,
          pickupHour: Number(form.pickupHour),
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          notes: form.notes.trim(),
          paymentMethod,
          idempotencyKey,
          turnstileToken: turnstileToken ?? undefined,
        },
      });
      if (result.duplicate) {
        cart.clear();
        setNotice(`Your order ${result.number} was already placed. Check your email for the details.`);
        setSubmitting(false);
        return;
      }
      cart.clear();
      if (result.checkoutUrl) {
        redirectTo(result.checkoutUrl);
      } else {
        navigate(`${result.managePath}?placed=1`, { replace: true });
      }
    } catch (err) {
      setSubmitting(false);
      setTurnstileReset((n) => n + 1);
      setTurnstileToken(null);
      const fields = err.fields ?? {};
      setErrors(fields);
      setFormError(Array.isArray(fields.items) ? null : err.message);
    }
  }

  if (notice) {
    return (
      <PageShell>
        <Alert variant="success">{notice}</Alert>
        <Link to="/">Back to My Bakery</Link>
      </PageShell>
    );
  }

  if (!loading && lines.length === 0) {
    return (
      <PageShell>
        <h1 className="h3">Your order is empty</h1>
        <p>Add something from the menu to order it for pickup.</p>
        <Link to="/#products" className="btn btn-dark">
          See the menu
        </Link>
      </PageShell>
    );
  }

  const itemErrors = Array.isArray(errors.items) ? errors.items : [];
  const noPaymentPossible = config && requiresPrepayment && !onlineAvailable;

  return (
    <PageShell>
      <h1 className="h3 mb-3">Order for pickup</h1>
      {formError && <Alert variant="danger">{formError}</Alert>}
      {itemErrors.length > 0 && (
        <Alert variant="danger">
          <ul className="mb-0">
            {itemErrors.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Alert>
      )}
      {unavailable.length > 0 && (
        <Alert variant="warning">Some items are no longer available and were removed from your order.</Alert>
      )}

      <Row className="g-4">
        <Col lg={5} className="order-lg-2">
          <section className="order-panel" aria-labelledby="summary-title">
            <h2 id="summary-title" className="h5">
              Your order
            </h2>
            {loading ? (
              <Spinner size="sm" />
            ) : (
              <CartLines
                lines={lines}
                onChange={(product, q) => cart.setQuantity(product.id, q, product.maxPerOrder)}
                onRemove={(product) => cart.remove(product.id)}
              />
            )}
            <div className="d-flex justify-content-between fw-bold mt-3">
              <span>Total</span>
              <span>{formatPrice(subtotalCents)}</span>
            </div>
            <p className="small text-muted mb-0 mt-1">Prices include tax.</p>
          </section>
        </Col>

        <Col lg={7}>
          <Form onSubmit={handleSubmit} noValidate className="order-panel">
            <fieldset className="mb-4">
              <legend className="h5">Pickup time</legend>
              {options.loading && !config ? (
                <Spinner size="sm" />
              ) : options.error ? (
                <Alert variant="danger">Couldn&apos;t load pickup times. Please refresh the page.</Alert>
              ) : (
                <Row className="g-3">
                  <Form.Group as={Col} sm={7} controlId="pickup-date">
                    <Form.Label>Date</Form.Label>
                    <Form.Select value={form.pickupDate} onChange={setField("pickupDate")} isInvalid={!!errors.pickupDate}>
                      <option value="">Choose a day</option>
                      {config.pickupDates.map((d) => (
                        <option key={d.date} value={d.date}>
                          {d.label}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">{errors.pickupDate}</Form.Control.Feedback>
                  </Form.Group>
                  <Form.Group as={Col} sm={5} controlId="pickup-hour">
                    <Form.Label>Time</Form.Label>
                    <Form.Select
                      value={form.pickupHour}
                      onChange={setField("pickupHour")}
                      disabled={!form.pickupDate}
                      isInvalid={!!errors.pickupHour}
                    >
                      <option value="">Choose a time</option>
                      {windows.map((w) => (
                        <option key={w.hour} value={w.hour}>
                          {w.label}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">{errors.pickupHour}</Form.Control.Feedback>
                  </Form.Group>
                  <Form.Text className="col-12 mt-1" muted>
                    Order by 6 PM for next-day pickup. Closed Mondays.
                  </Form.Text>
                </Row>
              )}
            </fieldset>

            <fieldset className="mb-4">
              <legend className="h5">Your details</legend>
              <Form.Group className="mb-3" controlId="customer-name">
                <Form.Label>Name</Form.Label>
                <Form.Control autoComplete="name" value={form.name} onChange={setField("name")} isInvalid={!!errors.name} maxLength={100} />
                <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
              </Form.Group>
              <Row className="g-3 mb-3">
                <Form.Group as={Col} sm={7} controlId="customer-email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={setField("email")}
                    isInvalid={!!errors.email}
                    aria-describedby="email-help"
                  />
                  <Form.Text id="email-help" muted>
                    We&apos;ll send your confirmation here.
                  </Form.Text>
                  <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
                </Form.Group>
                <Form.Group as={Col} sm={5} controlId="customer-phone">
                  <Form.Label>Phone</Form.Label>
                  <Form.Control type="tel" autoComplete="tel" value={form.phone} onChange={setField("phone")} isInvalid={!!errors.phone} />
                  <Form.Control.Feedback type="invalid">{errors.phone}</Form.Control.Feedback>
                </Form.Group>
              </Row>
              <Form.Group controlId="order-notes">
                <Form.Label>
                  Notes <span className="text-muted fw-normal">(optional)</span>
                </Form.Label>
                <Form.Control as="textarea" rows={2} value={form.notes} onChange={setField("notes")} maxLength={500} isInvalid={!!errors.notes} />
                <Form.Control.Feedback type="invalid">{errors.notes}</Form.Control.Feedback>
              </Form.Group>
            </fieldset>

            <fieldset className="mb-3">
              <legend className="h5">Payment</legend>
              {noPaymentPossible ? (
                <Alert variant="warning" className="mb-0">
                  Orders with cakes need to be paid online, which isn&apos;t available right now. Please call us to order a cake.
                </Alert>
              ) : (
                <>
                  {onlineAvailable && (
                    <div className={`payment-option ${paymentMethod === "online" ? "selected" : ""}`}>
                      <Form.Check
                        type="radio"
                        id="pay-online"
                        name="paymentMethod"
                        label="Pay online now (card, Apple Pay or Google Pay)"
                        checked={paymentMethod === "online"}
                        onChange={() => setChosenPayment("online")}
                      />
                    </div>
                  )}
                  <div className={`payment-option ${paymentMethod === "pickup" ? "selected" : ""}`}>
                    <Form.Check
                      type="radio"
                      id="pay-pickup"
                      name="paymentMethod"
                      label="Pay at pickup"
                      checked={paymentMethod === "pickup"}
                      disabled={!pickupAllowed}
                      onChange={() => setChosenPayment("pickup")}
                      aria-describedby={!pickupAllowed ? "pickup-disabled-reason" : undefined}
                    />
                    {!pickupAllowed && (
                      <div id="pickup-disabled-reason" className="small text-muted ms-4">
                        Orders with cakes need to be paid online.
                      </div>
                    )}
                  </div>
                  {errors.paymentMethod && <div className="text-danger small">{errors.paymentMethod}</div>}
                </>
              )}
            </fieldset>

            {config?.turnstileSiteKey && (
              <>
                <Turnstile siteKey={config.turnstileSiteKey} onToken={setTurnstileToken} resetSignal={turnstileReset} />
                {errors.turnstile && <div className="text-danger small">{errors.turnstile}</div>}
              </>
            )}

            <Button type="submit" variant="dark" size="lg" className="w-100" disabled={submitting || noPaymentPossible || loading}>
              {submitting && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              {paymentMethod === "online" ? `Continue to payment · ${formatPrice(subtotalCents)}` : `Place order · ${formatPrice(subtotalCents)}`}
            </Button>
            <p className="small text-muted mt-2 mb-0">
              No account needed. You can cancel until 6 PM the day before pickup using the link in your confirmation email.
            </p>
          </Form>
        </Col>
      </Row>
    </PageShell>
  );
}
