import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import Spinner from "react-bootstrap/Spinner";

export default function ConfirmRemoveModal({ product, busy, onCancel, onConfirm }) {
  return (
    <Modal show onHide={busy ? undefined : onCancel} centered>
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Remove product?</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="mb-0">
          <strong>{product.name}</strong> will no longer appear on the website. You can restore
          it at any time from the <em>Removed</em> list.
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy && <Spinner size="sm" className="me-2" aria-hidden="true" />}
          Remove from site
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
