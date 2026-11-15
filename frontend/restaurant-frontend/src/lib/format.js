const pkr = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/**
 * Display formatting only. Prices arrive from the server as decimal strings
 * ("1650.00") and are shown as-is; nothing is ever calculated in the UI.
 */
export function formatPrice(amount) {
  return `Rs ${pkr.format(Number(amount))}`
}

const percent = new Intl.NumberFormat('en-PK', { style: 'percent', maximumFractionDigits: 2 })

/** A rate from the server ("0.1600") shown as a percentage ("16%"). Display only. */
export function formatPercent(rate) {
  return percent.format(Number(rate))
}

const dateTime = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' })

/** An ISO timestamp from the server, in the reader's local time. */
export function formatDateTime(iso) {
  return dateTime.format(new Date(iso))
}

const time = new Intl.DateTimeFormat('en-PK', { timeStyle: 'short' })

/** Just the clock time of an ISO timestamp, in the reader's local time. */
export function formatTime(iso) {
  return time.format(new Date(iso))
}

const TAG_LABELS = {
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  spicy: 'Spicy',
  contains_nuts: 'Nuts',
  contains_dairy: 'Dairy',
  gluten_free: 'Gluten free',
}

export function formatTag(tag) {
  return TAG_LABELS[tag] ?? tag.replaceAll('_', ' ')
}
