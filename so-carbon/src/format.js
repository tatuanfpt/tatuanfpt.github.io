const grouped = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const signed = (n, text) => (n < 0 ? `−${text}` : text);

/** Exact amount: `96.500.000 đ`. */
export const formatDong = (dong) => signed(dong, `${grouped(Math.abs(dong))} đ`);

/** Estimate in tonnes, always marked with ≈. */
export function formatTonnes(kg) {
  const abs = Math.abs(kg);
  if (abs >= 99_950) return `≈ ${signed(kg, grouped(Math.round(abs / 1000)))} tấn`;
  const tenths = Math.round(abs / 100);
  return `≈ ${signed(kg, `${Math.floor(tenths / 10)},${tenths % 10}`)} tấn`;
}

/** Tonnes per hectare with one decimal, for a plot reading. */
export function formatDensity(kgPerHa) {
  const tenths = Math.round(kgPerHa / 100);
  return `${grouped(Math.floor(tenths / 10))},${tenths % 10}`;
}

export const formatArea = (centiHa) =>
  `${grouped(Math.floor(centiHa / 100))},${String(centiHa % 100).padStart(2, '0')} ha`;

export const formatPercent = (share) => `${Math.round(share * 100)}%`;

/** Dates are plain `2026-03-12` or `2026-03-12T09:10` text, so no time zone can shift them. */
export function formatDate(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d}/${m}/${y}`;
}

export const formatTime = (iso) =>
  `${Number(iso.slice(11, 13))}:${iso.slice(14, 16)}, ${formatDate(iso)}`;

export const formatMeters = (cm) => `${Math.floor(cm / 100)},${Math.floor((cm % 100) / 10)} m`;

/** Reads `12500000` or `12.500.000`. Null when it is not an amount. */
export function parseDong(input) {
  const s = input.trim();
  return /^(\d{1,12}|\d{1,3}(\.\d{3}){1,3})$/.test(s) ? Number(s.replaceAll('.', '')) : null;
}
