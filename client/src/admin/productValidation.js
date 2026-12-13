// Mirrors the server's rules so most mistakes are caught before upload.
// The server still validates everything; its field errors are shown too.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PRICE_PATTERN = /^\d{1,5}(\.\d{1,2})?$/;

export function validateProduct(values, file, { requireImage }) {
  const errors = {};
  const name = values.name.trim();
  if (!name) errors.name = "Name is required";
  else if (name.length > 100) errors.name = "Name must be 100 characters or fewer";

  if (!values.category) errors.category = "Category is required";

  if (values.description.trim().length > 500) {
    errors.description = "Description must be 500 characters or fewer";
  }

  const price = values.price.trim();
  if (!price) errors.price = "Price is required";
  else if (!PRICE_PATTERN.test(price)) errors.price = "Enter a price like 4.50 (up to 99999.99)";
  else if (Number(price) <= 0) errors.price = "Price must be greater than zero";

  const max = (values.maxPerOrder ?? "").trim();
  if (max && !(/^\d{1,2}$/.test(max) && Number(max) >= 1)) {
    errors.maxPerOrder = "Enter a whole number from 1 to 99, or leave blank";
  }

  if (file) {
    if (!IMAGE_TYPES.includes(file.type)) errors.image = "Image must be a JPEG, PNG or WebP file";
    else if (file.size > MAX_IMAGE_BYTES) errors.image = "Image must be 5 MB or smaller";
  } else if (requireImage) {
    errors.image = "An image is required";
  }
  return errors;
}
