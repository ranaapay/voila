/**
 * Statistical significance testing for regression detection.
 * Uses Welch's t-test to distinguish real regressions from LLM output noise.
 */

/**
 * Approximate the t-distribution CDF using a rational approximation.
 * For large df, converges to the normal distribution.
 */
function tCDF(t: number, df: number): number {
  // Use the regularized incomplete beta function relationship:
  // P(T <= t) = 1 - 0.5 * I(df/(df+t^2), df/2, 1/2)
  // For simplicity, use a normal approximation adjusted for df
  if (df <= 0) return 0.5;

  // Cornish-Fisher approximation for small df
  const x = t * (1 - 1 / (4 * df));
  // Standard normal CDF approximation (Abramowitz & Stegun)
  return normalCDF(x);
}

/**
 * Standard normal CDF approximation.
 * Uses the Abramowitz & Stegun rational approximation (max error ~1.5e-7).
 */
function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y =
    1.0 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp(-absX * absX / 2);

  return 0.5 * (1.0 + sign * y);
}

/**
 * Welch's t-test for two independent samples with potentially unequal variances.
 */
export function welchTTest(
  sample1: number[],
  sample2: number[]
): { tStatistic: number; pValue: number; degreesOfFreedom: number } {
  const n1 = sample1.length;
  const n2 = sample2.length;

  if (n1 < 2 || n2 < 2) {
    return { tStatistic: 0, pValue: 1, degreesOfFreedom: 0 };
  }

  const mean1 = sample1.reduce((a, b) => a + b, 0) / n1;
  const mean2 = sample2.reduce((a, b) => a + b, 0) / n2;

  const var1 =
    sample1.reduce((sum, x) => sum + (x - mean1) ** 2, 0) / (n1 - 1);
  const var2 =
    sample2.reduce((sum, x) => sum + (x - mean2) ** 2, 0) / (n2 - 1);

  const se = Math.sqrt(var1 / n1 + var2 / n2);

  if (se === 0) {
    return { tStatistic: 0, pValue: 1, degreesOfFreedom: n1 + n2 - 2 };
  }

  const t = (mean1 - mean2) / se;

  // Welch-Satterthwaite degrees of freedom
  const df =
    Math.pow(var1 / n1 + var2 / n2, 2) /
    (Math.pow(var1 / n1, 2) / (n1 - 1) +
      Math.pow(var2 / n2, 2) / (n2 - 1));

  // Two-tailed p-value
  const pValue = 2 * (1 - tCDF(Math.abs(t), df));

  return {
    tStatistic: t,
    pValue: Math.max(0, Math.min(1, pValue)),
    degreesOfFreedom: df,
  };
}

export interface SignificanceResult {
  isRegression: boolean;
  pValue: number;
  delta: number;
  confidence: "high" | "moderate" | "low" | "insufficient data";
}

/**
 * Determine if there is a statistically significant regression between two sets of scores.
 * Requires at least 5 samples per group for meaningful results.
 */
export function isSignificantRegression(
  scores1: number[],
  scores2: number[],
  alpha = 0.05
): SignificanceResult {
  if (scores1.length < 5 || scores2.length < 5) {
    const mean1 =
      scores1.length > 0
        ? scores1.reduce((a, b) => a + b, 0) / scores1.length
        : 0;
    const mean2 =
      scores2.length > 0
        ? scores2.reduce((a, b) => a + b, 0) / scores2.length
        : 0;
    return {
      isRegression: false,
      pValue: 1,
      delta: mean2 - mean1,
      confidence: "insufficient data",
    };
  }

  const { pValue } = welchTTest(scores1, scores2);
  const mean1 = scores1.reduce((a, b) => a + b, 0) / scores1.length;
  const mean2 = scores2.reduce((a, b) => a + b, 0) / scores2.length;
  const delta = mean2 - mean1;

  return {
    isRegression: delta < -1.0 && pValue < alpha,
    pValue,
    delta,
    confidence:
      pValue < 0.01 ? "high" : pValue < 0.05 ? "moderate" : "low",
  };
}

/**
 * Calculate standard deviation of a number array.
 */
export function calculateStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map((v) => (v - mean) ** 2);
  const variance =
    squaredDiffs.reduce((a, b) => a + b, 0) / (values.length - 1);
  return Math.sqrt(variance);
}
