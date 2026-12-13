// Queue an email. Pass the transaction client so the email is only sent if
// the change that caused it is committed.
export async function enqueueEmail(db, { to, subject, text, html }) {
  await db.query(
    "INSERT INTO email_outbox (to_address, subject, text_body, html_body) VALUES ($1, $2, $3, $4)",
    [to, subject, text, html],
  );
}
