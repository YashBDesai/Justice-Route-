// Retention windows modeled on typical DVR loop-recording cycles reported by Indian law enforcement CCTV audits
const RETENTION_DAYS = {
  atm: 90,              // Banks / ATMs (90 days retention)
  bank: 90,             // Bank main branch DVRs
  traffic_signals: 30,  // Govt traffic control cameras
  traffic: 30,
  fuel: 15,              // Petrol pump local DVRs
  petrol: 15,
  mall: 45,             // Commercial mall security
  commercial: 45,
  shop: 7,               // Local shopkeeper CCTV (Shortest cycle!)
  store: 7,
  transit_hub: 20,      // Metro / Bus station surveillance
  public_transport: 20,
  surveillance: 15,
  police: 90,
  hospital: 30,
  default: 10
};

export function getRetentionDays(nodeType) {
  if (!nodeType) return RETENTION_DAYS.default;
  const key = String(nodeType).toLowerCase();
  for (const [k, v] of Object.entries(RETENTION_DAYS)) {
    if (key.includes(k)) return v;
  }
  return RETENTION_DAYS.default;
}

export function enrichWithExpiry(cctvNodes, firDateTime) {
  // Use FIR occurrence date or fall back to current time
  let firDate = firDateTime ? new Date(firDateTime) : new Date();
  if (isNaN(firDate.getTime())) firDate = new Date();

  return (cctvNodes || []).map(node => {
    const retentionDays = getRetentionDays(node.type || node.name);
    const expiresAtDate = new Date(firDate.getTime() + retentionDays * 86400000);
    const expiresAt = expiresAtDate.toISOString();
    const hoursLeft = (expiresAtDate.getTime() - Date.now()) / 3600000;

    let urgency;
    if (hoursLeft <= 0) urgency = "EXPIRED";
    else if (hoursLeft <= 24) urgency = "CRITICAL";   // Red pulsing
    else if (hoursLeft <= 72) urgency = "WARNING";     // Orange glowing
    else urgency = "SAFE";                             // Green / Blue

    return {
      ...node,
      retentionDays,
      expiresAt,
      hoursLeft,
      urgency
    };
  });
}

export function getTimeLeft(expiresAt) {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / (3600 * 24));
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalMs: diff, days, hours, minutes, seconds, isExpired: false };
}

export function formatCountdown(tl) {
  if (tl.isExpired) return "00d 00h 00m 00s (EXPIRED)";
  const d = String(tl.days).padStart(2, "0");
  const h = String(tl.hours).padStart(2, "0");
  const m = String(tl.minutes).padStart(2, "0");
  const s = String(tl.seconds).padStart(2, "0");
  return `${d}d ${h}h ${m}m ${s}s`;
}
