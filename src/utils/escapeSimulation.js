// Average speeds in km/h, adjusted for realistic urban conditions
// (accounts for traffic congestion, signals, intersections)
export const ESCAPE_SPEEDS_KMPH = {
  foot: 5,
  bike: 20,
  vehicle: 40,
};

export const ESCAPE_MODE_LABELS = {
  foot: "On Foot",
  bike: "Two-Wheeler",
  vehicle: "Vehicle",
};

// Preset dispatch scenarios in minutes for comparison
export const DISPATCH_SCENARIOS = {
  immediate: { label: "Immediate Dispatch", minutes: 3, color: "#22c55e" }, // Green
  delayed: { label: "Delayed Dispatch", minutes: 10, color: "#ef4444" },   // Red
};

/**
 * Returns the radius in meters a suspect could have traveled
 * given elapsed time in minutes and escape mode.
 */
export function getSearchRadiusMeters(minutesElapsed, mode = "vehicle") {
  const speedKmph = ESCAPE_SPEEDS_KMPH[mode] ?? ESCAPE_SPEEDS_KMPH.vehicle;
  const speedMetersPerMin = (speedKmph * 1000) / 60;
  return speedMetersPerMin * minutesElapsed;
}

/**
 * Returns search area in km² for a given radius in meters.
 */
export function getSearchAreaKm2(radiusMeters) {
  const areaM2 = Math.PI * Math.pow(radiusMeters, 2);
  return areaM2 / 1_000_000; // convert m² to km²
}

/**
 * Convenience: compute both radius and area together for a given
 * elapsed time + mode, used directly by UI components.
 */
export function computeSimulationPoint(minutesElapsed, mode) {
  const radiusMeters = getSearchRadiusMeters(minutesElapsed, mode);
  const areaKm2 = getSearchAreaKm2(radiusMeters);
  return { minutesElapsed, radiusMeters, areaKm2 };
}

/**
 * Precomputed radii/areas for common slider stops.
 */
export function getPresetTimeline(mode) {
  return [0, 5, 10, 15, 20, 25, 30].map((min) => computeSimulationPoint(min, mode));
}
