# My Bakery

A single-page website for a neighborhood bakery: a hero image slideshow, about section, customer testimonials, a product catalog organized by category, a location map and contact details.

Built with React 18, Vite and react-bootstrap.

## Getting started

```bash
npm install
npm run dev      # start the dev server at http://localhost:5173
npm run lint     # ESLint, must pass with zero warnings
npm run build    # production build to dist/
npm run preview  # serve the production build locally
```

## Project structure

```
src/
  assets/
    images/       optimized .webp images used by the site (imported, so Vite hashes them)
    originals/    full-size source photos, not bundled; kept for re-exporting
  components/     page sections (NavBar, Home, About, Testimonies, Products, Location, Footer)
                  plus ProductGrid and ProductCard
  data/
    categories.js product categories (key, tab label, heading)
    products.js   seed inventory: { id, category, name, description, price, image }
  hooks/
    useProducts.js  the single place the UI gets product data from
  utils/
    formatPrice.js  number -> "$12.50"
```

### Products

To add or change a product, edit `src/data/products.js`. Prices are numbers, and the UI formats them. The `category` field must match a `key` in `categories.js`.

All product data goes through the `useProducts()` hook. When the backend is added, that hook will fetch from the API instead of reading the local file, and the components won't need to change.

## Roadmap

- Backend API with persistent storage for products
- Admin login
- Admin tools to add and delete inventory

## Notes

- The testimonials in `Testimonies.jsx` are samples. Replace them with real customer reviews before launch.
- The address, email and phone numbers in the footer are placeholders and need to be replaced with real contact details.
