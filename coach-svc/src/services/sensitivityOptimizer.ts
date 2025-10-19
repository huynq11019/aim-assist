export interface SensitivityCandidate {
  id: string;
  hipfireSens: number;
  adsSens?: number;
  score: number;
}

export interface DrillMetrics {
  reactionTimeMs: number[];
  microAdjustErrors: number[];
  flickErrors: number[];
}

export interface SensitivityRecommendation {
  profileId: string;
  recommendedHipfire: number;
  recommendedAds?: number;
  rationale: string[];
}

interface Weighting {
  micro: number;
  flick: number;
  reaction: number;
}

const DEFAULT_WEIGHTS: Weighting = {
  micro: 0.4,
  flick: 0.4,
  reaction: 0.2,
};

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function evaluateCandidate(metrics: DrillMetrics, candidate: SensitivityCandidate, weights = DEFAULT_WEIGHTS): number {
  const micro = mean(metrics.microAdjustErrors);
  const flick = mean(metrics.flickErrors);
  const reaction = mean(metrics.reactionTimeMs);

  return micro * weights.micro + flick * weights.flick + reaction * weights.reaction + candidate.score;
}

export function recommendSensitivity(
  profileId: string,
  metrics: DrillMetrics,
  candidates: SensitivityCandidate[],
  weights = DEFAULT_WEIGHTS
): SensitivityRecommendation | null {
  if (candidates.length === 0) {
    return null;
  }

  let best: SensitivityCandidate | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const score = evaluateCandidate(metrics, candidate, weights);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (!best) {
    return null;
  }

  return {
    profileId,
    recommendedHipfire: best.hipfireSens,
    recommendedAds: best.adsSens,
    rationale: [
      `Selected candidate ${best.id} with score ${bestScore.toFixed(2)}`,
      `Weights: micro=${weights.micro}, flick=${weights.flick}, reaction=${weights.reaction}`,
    ],
  };
}
