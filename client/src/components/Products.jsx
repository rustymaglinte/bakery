import { useState } from "react";
import Spinner from "react-bootstrap/Spinner";
import Button from "react-bootstrap/Button";
import ProductGrid from "./ProductGrid";
import useProducts from "../hooks/useProducts";
import useCategories from "../hooks/useCategories";
import "./Products.css";

const Products = () => {
  const { products, loading: productsLoading, error: productsError, reload: reloadProducts } = useProducts();
  const { categories, loading: categoriesLoading, error: categoriesError, reload: reloadCategories } =
    useCategories();
  const [selectedKey, setSelectedKey] = useState(null);

  const loading = productsLoading || categoriesLoading;

  // WAI-ARIA tabs: arrow keys move between tabs; only the selected tab is in the Tab order.
  const onTabKeyDown = (e, index) => {
    const targets = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: categories.length - 1 };
    if (!(e.key in targets)) return;
    e.preventDefault();
    const next = categories[(targets[e.key] + categories.length) % categories.length];
    setSelectedKey(next.key);
    document.getElementById(`tab-${next.key}`)?.focus();
  };
  const error = productsError || categoriesError;
  const activeCategory = categories.find((c) => c.key === selectedKey) ?? categories[0];
  const visibleProducts = activeCategory
    ? products.filter((p) => p.category === activeCategory.key)
    : [];

  let panel;
  if (loading) {
    panel = (
      <div className="product-status" role="status">
        <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
        Loading our menu…
      </div>
    );
  } else if (error) {
    panel = (
      <div className="product-status" role="alert">
        <p>Sorry, we couldn&apos;t load the menu right now.</p>
        <Button
          variant="dark"
          size="sm"
          onClick={() => {
            if (productsError) reloadProducts();
            if (categoriesError) reloadCategories();
          }}
        >
          Try again
        </Button>
      </div>
    );
  } else if (visibleProducts.length === 0) {
    panel = (
      <p className="product-status">
        Nothing in this category today. Check back soon!
      </p>
    );
  } else {
    // key forces a remount so the fade-in animation replays on tab change
    panel = (
      <ProductGrid
        key={activeCategory.key}
        title={activeCategory.heading}
        products={visibleProducts}
      />
    );
  }

  return (
    <section id="products">
      <h2 className="product-title">What we offer..</h2>

      {categories.length > 0 && (
        <div className="product-tabs" role="tablist" aria-label="Product categories">
          {categories.map((c, index) => {
            const selected = c.key === activeCategory?.key;
            return (
              <button
                key={c.key}
                id={`tab-${c.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onKeyDown={(e) => onTabKeyDown(e, index)}
                aria-controls="product-panel"
                className={`product-tab ${selected ? "active" : ""}`}
                onClick={() => setSelectedKey(c.key)}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}

      <div
        id="product-panel"
        role="tabpanel"
        aria-labelledby={activeCategory ? `tab-${activeCategory.key}` : undefined}
        aria-busy={loading}
        tabIndex={0}
        className="product-panel"
      >
        {panel}
      </div>
    </section>
  );
};

export default Products;
