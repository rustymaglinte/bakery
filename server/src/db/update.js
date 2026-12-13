// Builds "col = $1, col2 = $2" for the provided (non-undefined) fields.
// `columns` maps field names to trusted column names; values are parameters.
export function buildSetClause(columns, changes) {
  const sets = [];
  const values = [];
  for (const [field, column] of Object.entries(columns)) {
    if (changes[field] !== undefined) {
      values.push(changes[field]);
      sets.push(`${column} = $${values.length}`);
    }
  }
  return { sets, values };
}
