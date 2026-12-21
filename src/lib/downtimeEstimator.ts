/**
 * Explainable Downtime Cost Intelligence Estimator.
 * Strictly marks every output as an ESTIMATE derived from user-editable assumptions,
 * never as measured or guaranteed financial savings.
 */

export interface DowntimeEstimatorInput {
  /** Production output rate in units per hour (e.g., 120 machined housings/hr) */
  productionOutputPerHour: number;
  /** Contribution margin or estimated loss per lost unit in INR */
  contributionLossPerUnitInr: number;
  /** Optional direct hourly downtime loss override (e.g., idle crew + penalty). If > 0, overrides output * lossPerUnit */
  directHourlyLossOverrideInr?: number;
  /** Expected baseline downtime duration in hours (e.g., standard courier ETA) */
  baselineDowntimeHours: number;
  /** Alternative sourcing delivery / pickup ETA in hours */
  alternativeDeliveryHours: number;
  /** Required spare-part total cost (unit price × qty) in INR */
  componentCostInr: number;
  /** Expedited local pickup / runner / freight cost in INR */
  expeditedLogisticsCostInr: number;
  /** Other operational costs (scrap, restart energy, overtime labor) in INR */
  otherOperationalCostsInr: number;
  /** Optional baseline component cost (if comparing against standard courier order) */
  baselineComponentCostInr?: number;
}

export interface DowntimeEstimatorOutput {
  isEstimate: true;
  disclaimer: string;
  effectiveHourlyLossInr: number;
  hourlyLossSource: 'direct_override' | 'output_times_margin';
  baselineDowntimeLossInr: number;
  alternativeDowntimeLossInr: number;
  totalBaselineExposureInr: number;
  totalAlternativeExposureInr: number;
  potentialAvoidedDowntimeHours: number;
  netEstimatedImpactInr: number; // positive = estimated avoided exposure, negative = alternative costs more
  formulaSteps: string[];
  assumptions: string[];
}

function clampNonNegative(val: number, fallback = 0): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(0, val);
}

export function calculateDowntimeExposure(input: DowntimeEstimatorInput): DowntimeEstimatorOutput {
  const outputPerHr = clampNonNegative(input.productionOutputPerHour);
  const lossPerUnit = clampNonNegative(input.contributionLossPerUnitInr);
  const directOverride = clampNonNegative(input.directHourlyLossOverrideInr ?? 0);
  const baselineHrs = clampNonNegative(input.baselineDowntimeHours);
  const altHrs = clampNonNegative(input.alternativeDeliveryHours);
  const altPartCost = clampNonNegative(input.componentCostInr);
  const baselinePartCost = clampNonNegative(input.baselineComponentCostInr ?? altPartCost);
  const logisticsCost = clampNonNegative(input.expeditedLogisticsCostInr);
  const otherOpsCost = clampNonNegative(input.otherOperationalCostsInr);

  const hourlyLossSource: DowntimeEstimatorOutput['hourlyLossSource'] =
    directOverride > 0 ? 'direct_override' : 'output_times_margin';
  const effectiveHourlyLossInr =
    directOverride > 0 ? Math.round(directOverride) : Math.round(outputPerHr * lossPerUnit);

  const baselineDowntimeLossInr = Math.round(effectiveHourlyLossInr * baselineHrs);
  const alternativeDowntimeLossInr = Math.round(effectiveHourlyLossInr * altHrs);

  const totalBaselineExposureInr = Math.round(
    baselineDowntimeLossInr + baselinePartCost + otherOpsCost
  );
  const totalAlternativeExposureInr = Math.round(
    alternativeDowntimeLossInr + altPartCost + logisticsCost + otherOpsCost
  );

  const potentialAvoidedDowntimeHours = Number((baselineHrs - altHrs).toFixed(2));
  const netEstimatedImpactInr = Math.round(totalBaselineExposureInr - totalAlternativeExposureInr);

  const formulaSteps = [
    hourlyLossSource === 'direct_override'
      ? `Hourly Loss = ₹${effectiveHourlyLossInr.toLocaleString('en-IN')}/hr (direct editable input)`
      : `Hourly Loss = ${outputPerHr} units/hr × ₹${lossPerUnit.toLocaleString('en-IN')}/unit = ₹${effectiveHourlyLossInr.toLocaleString('en-IN')}/hr`,
    `Baseline Exposure = (₹${effectiveHourlyLossInr.toLocaleString('en-IN')} × ${baselineHrs}h) + ₹${baselinePartCost.toLocaleString('en-IN')} part + ₹${otherOpsCost.toLocaleString('en-IN')} ops = ₹${totalBaselineExposureInr.toLocaleString('en-IN')}`,
    `Alternative Exposure = (₹${effectiveHourlyLossInr.toLocaleString('en-IN')} × ${altHrs}h) + ₹${altPartCost.toLocaleString('en-IN')} part + ₹${logisticsCost.toLocaleString('en-IN')} logistics + ₹${otherOpsCost.toLocaleString('en-IN')} ops = ₹${totalAlternativeExposureInr.toLocaleString('en-IN')}`,
    `Estimated Net Impact = Baseline Exposure − Alternative Exposure = ${netEstimatedImpactInr >= 0 ? '₹' + netEstimatedImpactInr.toLocaleString('en-IN') + ' avoided exposure' : '−₹' + Math.abs(netEstimatedImpactInr).toLocaleString('en-IN') + ' higher cost'}`,
  ];

  const assumptions = [
    'Assumes linear production loss across stopped hours (does not model shift buffers, inventory cover, or downstream SLA penalties).',
    'Excludes mechanical installation / commissioning labor duration after part arrives on site.',
    'Delivery ETAs are estimates based on supplier lead-time or road-distance heuristic — confirm directly with the supplier before dispatch.',
    'All figures are planning ESTIMATES for sourcing comparison, not audited or guaranteed financial savings.',
  ];

  return {
    isEstimate: true,
    disclaimer:
      'ESTIMATE ONLY — calculated from your editable assumptions. Not a measured or guaranteed financial outcome.',
    effectiveHourlyLossInr,
    hourlyLossSource,
    baselineDowntimeLossInr,
    alternativeDowntimeLossInr,
    totalBaselineExposureInr,
    totalAlternativeExposureInr,
    potentialAvoidedDowntimeHours,
    netEstimatedImpactInr,
    formulaSteps,
    assumptions,
  };
}

export interface SupplierEconomicComparison {
  supplierId: string;
  supplierName: string;
  deliveryHours: number;
  partTotalInr: number;
  logisticsInr: number;
  downtimeLossInr: number;
  totalExposureInr: number;
  avoidedVsBaselineInr: number;
}

export function rankOffersByTotalExposure(
  offers: Array<{
    supplierId: string;
    supplierName: string;
    unitPriceInr: number;
    quantity: number;
    deliveryHours: number;
    logisticsInr: number;
  }>,
  hourlyLossInr: number,
  baselineDowntimeHours: number,
  otherOperationalCostsInr = 0
): SupplierEconomicComparison[] {
  const baselineExposure = hourlyLossInr * baselineDowntimeHours + otherOperationalCostsInr;
  return offers
    .map((o) => {
      const partTotalInr = Math.round(o.unitPriceInr * o.quantity);
      const downtimeLossInr = Math.round(hourlyLossInr * o.deliveryHours);
      const totalExposureInr = Math.round(
        downtimeLossInr + partTotalInr + o.logisticsInr + otherOperationalCostsInr
      );
      return {
        supplierId: o.supplierId,
        supplierName: o.supplierName,
        deliveryHours: o.deliveryHours,
        partTotalInr,
        logisticsInr: Math.round(o.logisticsInr),
        downtimeLossInr,
        totalExposureInr,
        avoidedVsBaselineInr: Math.round(baselineExposure + partTotalInr - totalExposureInr),
      };
    })
    .sort((a, b) => a.totalExposureInr - b.totalExposureInr);
}
