const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

function withTimeout(promiseFactory, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  return promiseFactory(controller.signal)
    .finally(() => clearTimeout(timeoutId));
}

function extractJson(text) {
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    const first = text.indexOf('{');
    const last = text.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(text.slice(first, last + 1));
      } catch {
        return null;
      }
    }
  }

  return null;
}

function normalizePriority(value) {
  const priority = String(value || '').trim().toLowerCase();
  if (priority === 'critical' || priority === 'high' || priority === 'medium' || priority === 'low') {
    return priority;
  }
  return null;
}

function normalizeCategory(value) {
  const category = String(value || '').trim();
  return category || null;
}

export class AIProvider {
  constructor({ apiKey, model, timeoutMs = 10000 } = {}) {
    this.apiKey = apiKey;
    this.model = model;
    this.timeoutMs = timeoutMs;
  }

  async classifyIncident({ title, description }) {
    if (!this.apiKey) {
      return null;
    }

    try {
      const response = await withTimeout((signal) => fetch(GROQ_ENDPOINT, {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: 'You classify support incidents. Return strict JSON with keys category, priority, summary, and confidence. Use category names that are short and human-readable. Priority must be one of critical, high, medium, low.'
            },
            {
              role: 'user',
              content: `Title: ${title}\nDescription: ${description}`
            }
          ]
        })
      }), this.timeoutMs);

      if (!response.ok) {
        return null;
      }

      const payload = await response.json();
      const message = payload?.choices?.[0]?.message?.content || '';
      const parsed = extractJson(message);
      if (!parsed) {
        return null;
      }

      return {
        category: normalizeCategory(parsed.category),
        priority: normalizePriority(parsed.priority),
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim() || null : null,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : null,
        rawResponse: payload
      };
    } catch {
      return null;
    }
  }

  async summarize({ title, description }) {
    if (!this.apiKey) {
      return null;
    }

    try {
      const response = await withTimeout((signal) => fetch(GROQ_ENDPOINT, {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: 'Return strict JSON with a single key summary. Write one or two concise sentences.'
            },
            {
              role: 'user',
              content: `Title: ${title}\nDescription: ${description}`
            }
          ]
        })
      }), this.timeoutMs);

      if (!response.ok) {
        return null;
      }

      const payload = await response.json();
      const message = payload?.choices?.[0]?.message?.content || '';
      const parsed = extractJson(message);
      return typeof parsed?.summary === 'string' ? parsed.summary.trim() || null : null;
    } catch {
      return null;
    }
  }
}
