import Button from "react-bootstrap/Button";

// − n + control with limits; `label` names the product for screen readers.
export default function QuantityStepper({ value, max, onChange, label, size = "sm" }) {
  return (
    <div className="quantity-stepper" role="group" aria-label={`Quantity of ${label}`}>
      <Button
        variant="outline-dark"
        size={size}
        onClick={() => onChange(value - 1)}
        aria-label={`Remove one ${label}`}
      >
        −
      </Button>
      <span className="quantity-value" aria-live="polite">
        {value}
      </span>
      <Button
        variant="outline-dark"
        size={size}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Add one ${label}`}
      >
        +
      </Button>
    </div>
  );
}
