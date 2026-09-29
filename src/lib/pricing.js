export const PRICING_CONFIG = {
  FUEL_BENCHMARK_LITER: 1150, // NGN per Liter
  BASE_RATE: 800,             // Base pickup fee
  PER_KM_RATE: 250,           // NGN per KM
  PER_MINUTE_RATE: 40,        // NGN per Min
  MAINTENANCE_BUFFER: 0.15,   // 15% vehicle maintenance buffer
  COMMISSION_RATE: 0.10,      // 10% platform fee charged on completed rides
};

export function calculateFare(distanceKm, timeMinutes) {
  const baseCost = PRICING_CONFIG.BASE_RATE;
  const distanceCost = distanceKm * PRICING_CONFIG.PER_KM_RATE;
  const timeCost = timeMinutes * PRICING_CONFIG.PER_MINUTE_RATE;

  const rawFare = baseCost + distanceCost + timeCost;
  const maintenanceBuffer = rawFare * PRICING_CONFIG.MAINTENANCE_BUFFER;
  const totalFare = Math.round(rawFare + maintenanceBuffer);
  const platformCommission = Math.round(totalFare * PRICING_CONFIG.COMMISSION_RATE);
  const driverPayout = totalFare - platformCommission;

  return {
    totalFare,
    platformCommission,
    driverPayout,
    breakdown: {
      baseCost,
      distanceCost,
      timeCost,
      maintenanceBuffer,
    },
  };
}
