export interface MatchInput {
  descriptor: number[];
  templates: Array<{ employeeId: string; descriptor: number[] }>;
}

export interface MatchOutput {
  employeeId: string | null;
  score: number;
  margin: number;
}

function cosine(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < length; index++) {
    const valueA = a[index] ?? 0;
    const valueB = b[index] ?? 0;
    dot += valueA * valueB;
    normA += valueA * valueA;
    normB += valueB * valueB;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

self.onmessage = (event: MessageEvent<MatchInput>) => {
  const { descriptor, templates } = event.data;
  let bestId: string | null = null;
  let best = -1;
  let second = -1;
  for (const template of templates) {
    const score = cosine(descriptor, template.descriptor);
    if (score > best) {
      second = best;
      best = score;
      bestId = template.employeeId;
    } else if (score > second) {
      second = score;
    }
  }
  const output: MatchOutput = {
    employeeId: bestId,
    score: best,
    margin: best - Math.max(0, second),
  };
  self.postMessage(output);
};
