// The bakery's public details, used across the site. Edit them here.
// TODO before launch: the email and phone numbers below are placeholders.
// (The server has its own copy for emails: server/src/email/templates.js.)
export const BAKERY = {
  name: "My Bakery",
  street: "2740 Monroe Ave",
  cityLine: "Rochester, NY 14618",
  country: "United States",
  email: "mybakery@gmail.com",
  phone: { display: "+ 01 234 567 88", href: "tel:+0123456788" },
  fax: "+ 01 234 567 89",
};

export const BAKERY_ADDRESS = `${BAKERY.street}, ${BAKERY.cityLine}`;
