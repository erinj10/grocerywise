export default function generateOrderNumber() {
  const now = new Date();
  const yyyy = now.getFullYear().toString();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePart = `${yyyy}${mm}${dd}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `GW-${datePart}-${rand}`;
}
