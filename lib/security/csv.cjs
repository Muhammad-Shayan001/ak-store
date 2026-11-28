const formulaPrefix = /^[\t\r\n ]*[=+\-@]/;

/** @param {unknown} value */
function escapeCsvCell(value) {
  const text = String(value ?? "");
  const safeText =
    typeof value === "string" && formulaPrefix.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

/** @param {Array<Array<unknown>>} rows */
function serializeCsv(rows) {
  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

module.exports = { escapeCsvCell, serializeCsv };
