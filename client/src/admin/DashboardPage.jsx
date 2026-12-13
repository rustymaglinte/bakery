import { useEffect, useMemo, useState } from "react";
import Alert from "react-bootstrap/Alert";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import Table from "react-bootstrap/Table";
import { api } from "../api/client";
import { useAdminProducts, useRefreshProducts } from "../hooks/queries";
import useCategories from "../hooks/useCategories";
import { formatPrice } from "../utils/formatPrice";
import { useAuth } from "./auth/authContext";
import ConfirmDialog from "../components/ConfirmDialog";
import ProductFormModal from "./ProductFormModal";

const STATUS_FILTERS = [
  { key: "active", label: "On sale" },
  { key: "removed", label: "Removed" },
  { key: "all", label: "All" },
];

export default function DashboardPage() {
  const { expire } = useAuth();
  const { data, loading, error, reload } = useAdminProducts();
  const refreshProducts = useRefreshProducts();
  const { categories } = useCategories();
  const products = useMemo(() => data ?? [], [data]);

  const [status, setStatus] = useState("active");
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState(null); // null | "new" | product
  const [removing, setRemoving] = useState(null); // product awaiting confirmation
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null); // { variant, text, undoId? }

  // Session ended while the page was open.
  useEffect(() => {
    if (error?.status === 401) expire();
  }, [error, expire]);

  const categoryLabel = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.key, c.label])),
    [categories],
  );

  const counts = useMemo(() => {
    const removed = products.filter((p) => p.removedAt).length;
    return { active: products.length - removed, removed, all: products.length };
  }, [products]);

  const visible = products.filter(
    (p) =>
      (status === "all" || (status === "removed") === Boolean(p.removedAt)) &&
      (category === "all" || p.category === category),
  );

  function handleApiError(err, action) {
    if (err.status === 401) return expire();
    setNotice({ variant: "danger", text: `Couldn't ${action}: ${err.message}` });
  }

  function handleSaved(product, isNew) {
    setEditing(null);
    setNotice({
      variant: "success",
      text: isNew ? `“${product.name}” was added to the website.` : `“${product.name}” was updated.`,
    });
    refreshProducts();
  }

  async function confirmRemove() {
    const product = removing;
    setBusyId(product.id);
    try {
      await api(`/products/${product.id}`, { method: "DELETE" });
      setNotice({
        variant: "success",
        text: `“${product.name}” was removed from the website.`,
        undoId: product.id,
      });
      refreshProducts();
    } catch (err) {
      handleApiError(err, "remove the product");
    } finally {
      setBusyId(null);
      setRemoving(null);
    }
  }

  async function restore(product) {
    setBusyId(product.id);
    try {
      await api(`/products/${product.id}/restore`, { method: "POST" });
      setNotice({ variant: "success", text: `“${product.name}” is back on the website.` });
      refreshProducts();
    } catch (err) {
      handleApiError(err, "restore the product");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 mb-0">Inventory</h1>
        <Button variant="dark" onClick={() => setEditing("new")} disabled={categories.length === 0}>
          + Add product
        </Button>
      </div>

      {notice && (
        <Alert variant={notice.variant} dismissible onClose={() => setNotice(null)}>
          {notice.text}
          {notice.undoId && (
            <Button
              variant="link"
              className="p-0 ms-2 align-baseline"
              onClick={() => restore(products.find((p) => p.id === notice.undoId))}
            >
              Undo
            </Button>
          )}
        </Alert>
      )}

      <div className="admin-filters d-flex flex-wrap gap-3 align-items-end mb-3">
        <div role="group" aria-label="Filter by status" className="btn-group">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.key}
              variant={status === f.key ? "dark" : "outline-dark"}
              size="sm"
              aria-pressed={status === f.key}
              onClick={() => setStatus(f.key)}
            >
              {f.label} <Badge bg={status === f.key ? "light" : "secondary"} text={status === f.key ? "dark" : undefined}>{counts[f.key]}</Badge>
            </Button>
          ))}
        </div>
        <Form.Group controlId="filter-category">
          <Form.Label className="small mb-1">Category</Form.Label>
          <Form.Select size="sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
      </div>

      {loading && !data ? (
        <div className="py-5 text-center" role="status">
          <Spinner animation="border" />
          <span className="visually-hidden">Loading products…</span>
        </div>
      ) : error && error.status !== 401 ? (
        <Alert variant="danger">
          Couldn&apos;t load products: {error.message}{" "}
          <Button variant="link" className="p-0 align-baseline" onClick={reload}>
            Try again
          </Button>
        </Alert>
      ) : visible.length === 0 ? (
        <p className="text-muted py-4 text-center">No products match these filters.</p>
      ) : (
        <Table responsive hover className="admin-table align-middle bg-white">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Category</th>
              <th scope="col" className="text-end">Price</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-end">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id} className={p.removedAt ? "admin-row-removed" : undefined}>
                <td>
                  <div className="d-flex align-items-center gap-3">
                    <img src={p.imageUrl} alt="" className="admin-thumb" loading="lazy" />
                    <div>
                      <div className="fw-semibold">{p.name}</div>
                      <div className="small text-muted admin-description">{p.description}</div>
                    </div>
                  </div>
                </td>
                <td>{categoryLabel[p.category] ?? p.category}</td>
                <td className="text-end">{formatPrice(p.priceCents)}</td>
                <td>
                  {p.removedAt ? (
                    <Badge bg="secondary">Removed</Badge>
                  ) : (
                    <Badge bg="success">On sale</Badge>
                  )}
                </td>
                <td className="text-end text-nowrap">
                  <Button
                    variant="outline-dark"
                    size="sm"
                    className="me-2"
                    onClick={() => setEditing(p)}
                    aria-label={`Edit ${p.name}`}
                  >
                    Edit
                  </Button>
                  {p.removedAt ? (
                    <Button
                      variant="outline-success"
                      size="sm"
                      onClick={() => restore(p)}
                      disabled={busyId === p.id}
                      aria-label={`Restore ${p.name}`}
                    >
                      Restore
                    </Button>
                  ) : (
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => setRemoving(p)}
                      disabled={busyId === p.id}
                      aria-label={`Remove ${p.name}`}
                    >
                      Remove
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {editing && (
        <ProductFormModal
          product={editing === "new" ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
          onUnauthorized={expire}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove product?"
          confirmLabel="Remove from site"
          busy={busyId === removing.id}
          onConfirm={confirmRemove}
          onCancel={() => setRemoving(null)}
        >
          <p className="mb-0">
            <strong>{removing.name}</strong> will no longer appear on the website. You can restore it
            at any time from the <em>Removed</em> list.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
