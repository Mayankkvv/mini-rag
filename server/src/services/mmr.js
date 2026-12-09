function normalize(vector) {
  let sum = 0;
  for (const value of vector) {
    sum += value * value;
  }
  const length = Math.sqrt(sum) || 1;
  return vector.map((value) => value / length);
}

function dot(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) {
    total += a[i] * b[i];
  }
  return total;
}

export function mmrSelect(candidates, { k, lambda }) {
  const pool = candidates.map((candidate) => ({
    candidate,
    unit: normalize(candidate.vector),
  }));
  const selected = [];

  while (selected.length < k && pool.length > 0) {
    let bestIndex = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < pool.length; i += 1) {
      let maxSimilarity = 0;
      for (const chosen of selected) {
        const similarity = dot(pool[i].unit, chosen.unit);
        if (similarity > maxSimilarity) {
          maxSimilarity = similarity;
        }
      }
      const score =
        lambda * pool[i].candidate.score - (1 - lambda) * maxSimilarity;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    const [picked] = pool.splice(bestIndex, 1);
    selected.push({ ...picked, mmrScore: bestScore });
  }

  return selected.map((item, index) => ({
    ...item.candidate,
    mmrRank: index + 1,
    mmrScore: item.mmrScore,
  }));
}