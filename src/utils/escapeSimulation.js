// Average speeds in km/h, adjusted for realistic urban conditions
// (accounts for traffic congestion, signals, intersections)
export const ESCAPE_SPEEDS_KMPH = {
  foot: 5,
  bike: 20,
  vehicle: 30, // reduced speed for urban traffic conditions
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
// Traffic congestion and urban obstacle factors for realistic search radii
export const TRAFFIC_FACTOR = {
  foot: 0.9,
  bike: 0.85,
  vehicle: 0.7,
};

// Further reduction after prolonged travel due to stops, traffic lights, etc.
export const OBSTACLE_FACTOR = (minutesElapsed) => {
  // Reduce radius by 30% after 15 minutes, 40% after 30 minutes
  if (minutesElapsed > 30) return 0.6;
  if (minutesElapsed > 15) return 0.7;
  return 1.0;
};

/**
 * Returns the radius in meters a suspect could have traveled
 * given elapsed time in minutes and escape mode, adjusted for traffic and obstacles.
 */
export function getSearchRadiusMeters(minutesElapsed, mode = "vehicle") {
  const baseSpeed = ESCAPE_SPEEDS_KMPH[mode] ?? ESCAPE_SPEEDS_KMPH.vehicle;
  const traffic = TRAFFIC_FACTOR[mode] ?? 1;
  const speedKmph = baseSpeed * traffic;
  const speedMetersPerMin = (speedKmph * 1000) / 60;
  const obstacle = OBSTACLE_FACTOR(minutesElapsed);
  return speedMetersPerMin * minutesElapsed * obstacle;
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
