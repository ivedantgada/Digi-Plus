const HUGGING_FACE_ENDPOINT_BASE = 'https://api-inference.huggingface.co/pipeline/feature-extraction';

function withTimeout(promiseFactory, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  return promiseFactory(controller.signal)
    .finally(() => clearTimeout(timeoutId));
}

function meanPool(features) {
  if (!Array.isArray(features) || features.length === 0) {
    return null;
  }

  if (!Array.isArray(features[0])) {
    return features.map((value) => Number(value)).filter((value) => Number.isFinite(value));
  }

  const width = features[0].length;
  if (width === 0) {
    return null;
  }

  const pooled = new Array(width).fill(0);
  let count = 0;

  for (const tokenVector of features) {
    if (!Array.isArray(tokenVector) || tokenVector.length !== width) {
      continue;
    }

    for (let index = 0; index < width; index += 1) {
      pooled[index] += Number(tokenVector[index]) || 0;
    }
    count += 1;
  }

  if (count === 0) {
    return null;
  }

  return pooled.map((value) => value / count);
}

export class EmbeddingProvider {
  constructor({ apiKey, model, timeoutMs = 10000 } = {}) {
    this.apiKey = apiKey;
    this.model = model;
    this.timeoutMs = timeoutMs;
  }

  async embedText(text) {
    if (!this.apiKey) {
      return null;
    }

    try {
      const response = await withTimeout((signal) => fetch(`${HUGGING_FACE_ENDPOINT_BASE}/${this.model}`, {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          inputs: text,
          options: { wait_for_model: true }
        })
      }), this.timeoutMs);

      if (!response.ok) {
        return null;
      }

      const payload = await response.json();
      return meanPool(payload);
    } catch {
      return null;
    }
  }
}
