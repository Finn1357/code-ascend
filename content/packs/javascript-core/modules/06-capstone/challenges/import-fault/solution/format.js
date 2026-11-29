// Prices are shown with two decimals and the currency.
export default function formatPrice(credits) {
  return `${credits.toFixed(2)} cr`;
}
