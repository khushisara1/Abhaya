export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function parseCoordinatePair(latInput: string, lngInput: string): [number, number] | null {
  if (!latInput.trim() || !lngInput.trim()) return null;
  const lat = Number(latInput);
  const lng = Number(lngInput);
  if (!isValidCoordinate(lat, lng)) return null;
  return [lat, lng];
}

export function formatModerationLabel(status: string): string {
  const upper = status.toUpperCase();
  if (upper === "VERIFIED") return "Verified";
  if (upper === "PENDING") return "Unverified (Pending review)";
  if (upper === "REJECTED") return "Rejected";
  return `Unverified (${status})`;
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildHotspotPopupElement(spot: {
  category: string;
  severity: number;
  moderation_status: string;
}): HTMLElement {
  const container = document.createElement("div");

  const title = document.createElement("strong");
  title.textContent = spot.category.replace(/_/g, " ");
  container.appendChild(title);

  container.appendChild(document.createElement("br"));

  const severityLine = document.createElement("span");
  severityLine.textContent = `Severity: ${spot.severity}/5`;
  container.appendChild(severityLine);

  container.appendChild(document.createElement("br"));

  const statusLine = document.createElement("span");
  statusLine.textContent = `Status: ${formatModerationLabel(spot.moderation_status)}`;
  container.appendChild(statusLine);

  return container;
}
