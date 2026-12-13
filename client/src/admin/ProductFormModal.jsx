import { useEffect, useMemo, useState } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import InputGroup from "react-bootstrap/InputGroup";
import Modal from "react-bootstrap/Modal";
import Spinner from "react-bootstrap/Spinner";
import { api } from "../api/client";
import { IMAGE_TYPES, validateProduct } from "./productValidation";

const withoutKey = (obj, key) => {
  const next = { ...obj };
  delete next[key];
  return next;
};

// Add (product = null) or edit an existing product. Mounted fresh for each use.
export default function ProductFormModal({ product, categories, onClose, onSaved, onUnauthorized }) {
  const isNew = !product;
  const [values, setValues] = useState(() => ({
    name: product?.name ?? "",
    category: product?.category ?? categories[0]?.key ?? "",
    description: product?.description ?? "",
    price: product ? (product.priceCents / 100).toFixed(2) : "",
    maxPerOrder: product?.maxPerOrderOverride != null ? String(product.maxPerOrderOverride) : "",
  }));
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const setField = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => withoutKey(errs, field));
  };

  function handleFile(e) {
    setFile(e.target.files[0] ?? null);
    setErrors((errs) => withoutKey(errs, "image"));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    const found = validateProduct(values, file, { requireImage: isNew });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const body = new FormData();
    body.append("name", values.name.trim());
    body.append("category", values.category);
    body.append("description", values.description.trim());
    body.append("price", values.price.trim());
    body.append("maxPerOrder", values.maxPerOrder.trim());
    if (file) body.append("image", file);

    setSaving(true);
    try {
      const saved = await api(isNew ? "/products" : `/products/${product.id}`, {
        method: isNew ? "POST" : "PATCH",
        body,
      });
      onSaved(saved, isNew);
    } catch (err) {
      setSaving(false);
      if (err.status === 401) return onUnauthorized();
      if (err.fields && Object.keys(err.fields).length > 0) setErrors(err.fields);
      setFormError(err.message);
    }
  }

  const imageSrc = previewUrl ?? product?.imageUrl;
  const selectedCategory = categories.find((c) => c.key === values.category);

  return (
    <Modal show onHide={saving ? undefined : onClose} backdrop={saving ? "static" : true} centered size="lg">
      <Form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{isNew ? "Add product" : `Edit “${product.name}”`}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {formError && <Alert variant="danger">{formError}</Alert>}

          <div className="row g-3">
            <div className="col-md-7">
              <Form.Group className="mb-3" controlId="product-name">
                <Form.Label>Name</Form.Label>
                <Form.Control
                  value={values.name}
                  onChange={setField("name")}
                  maxLength={100}
                  isInvalid={!!errors.name}
                  autoFocus
                />
                <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
              </Form.Group>

              <div className="row g-3 mb-3">
                <Form.Group className="col-sm-7" controlId="product-category">
                  <Form.Label>Category</Form.Label>
                  <Form.Select
                    value={values.category}
                    onChange={setField("category")}
                    isInvalid={!!errors.category}
                  >
                    {categories.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">{errors.category}</Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="col-sm-5" controlId="product-price">
                  <Form.Label>Price</Form.Label>
                  <InputGroup hasValidation>
                    <InputGroup.Text>$</InputGroup.Text>
                    <Form.Control
                      inputMode="decimal"
                      placeholder="0.00"
                      value={values.price}
                      onChange={setField("price")}
                      isInvalid={!!errors.price}
                    />
                    <Form.Control.Feedback type="invalid">{errors.price}</Form.Control.Feedback>
                  </InputGroup>
                </Form.Group>
              </div>

              <Form.Group className="mb-3" controlId="product-max">
                <Form.Label>Max per order</Form.Label>
                <Form.Control
                  inputMode="numeric"
                  value={values.maxPerOrder}
                  onChange={setField("maxPerOrder")}
                  placeholder={
                    selectedCategory ? `${selectedCategory.defaultMaxPerOrder} (category default)` : ""
                  }
                  isInvalid={!!errors.maxPerOrder}
                  aria-describedby="product-max-help"
                  style={{ maxWidth: "16rem" }}
                />
                <Form.Text id="product-max-help" muted>
                  Leave blank to use the category default.
                  {selectedCategory?.requiresPrepayment && " This category must be paid online."}
                </Form.Text>
                <Form.Control.Feedback type="invalid">{errors.maxPerOrder}</Form.Control.Feedback>
              </Form.Group>

              <Form.Group controlId="product-description">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={values.description}
                  onChange={setField("description")}
                  isInvalid={!!errors.description}
                  aria-describedby="product-description-count"
                />
                <Form.Text id="product-description-count" muted>
                  {values.description.trim().length}/500
                </Form.Text>
                <Form.Control.Feedback type="invalid">{errors.description}</Form.Control.Feedback>
              </Form.Group>
            </div>

            <div className="col-md-5">
              <Form.Group controlId="product-image">
                <Form.Label>Photo</Form.Label>
                <div className="admin-image-preview mb-2">
                  {imageSrc ? (
                    <img src={imageSrc} alt="" />
                  ) : (
                    <span className="text-muted small">No photo selected</span>
                  )}
                </div>
                <Form.Control
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  onChange={handleFile}
                  isInvalid={!!errors.image}
                  aria-describedby="product-image-help"
                />
                <Form.Text id="product-image-help" muted>
                  JPEG, PNG or WebP, up to 5 MB.
                  {!isNew && " Leave empty to keep the current photo."}
                </Form.Text>
                <Form.Control.Feedback type="invalid">{errors.image}</Form.Control.Feedback>
              </Form.Group>
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="dark" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {isNew ? "Add product" : "Save changes"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
