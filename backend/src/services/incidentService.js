import { parseVector, serializeVector } from '../lib/vector.js';

function toIncidentResponse(incident) {
  return {
    id: incident.id,
    title: incident.title,
    description: incident.description,
    status: incident.status,
    category: incident.category,
    priority: incident.priority,
    summary: incident.summary,
    analysisStatus: incident.analysisStatus,
    analysisError: incident.analysisError,
    retrievalStatus: incident.retrievalStatus,
    retrievalError: incident.retrievalError,
    resolutionNotes: incident.resolutionNotes,
    resolutionCategory: incident.resolutionCategory,
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt
  };
}

function mergeSuggestedValues(existing, suggestion) {
  if (!existing && suggestion) {
    return suggestion;
  }
  return existing || null;
}

export class IncidentService {
  constructor({ prisma, aiProvider, embeddingProvider, retrievalService }) {
    this.prisma = prisma;
    this.aiProvider = aiProvider;
    this.embeddingProvider = embeddingProvider;
    this.retrievalService = retrievalService;
  }

  async createIncident({ title, description }) {
    const incident = await this.prisma.incident.create({
      data: {
        title,
        description,
        status: 'open',
        analysisStatus: 'pending',
        retrievalStatus: 'pending'
      }
    });

    void this.analyzeIncident(incident.id);

    return incident;
  }

  async listIncidents(filters = {}) {
    const where = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.category) {
      where.category = filters.category;
    }

    if (filters.priority) {
      where.priority = filters.priority;
    }

    const incidents = await this.prisma.incident.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    return incidents.map(toIncidentResponse);
  }

  async getIncident(id) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) {
      return null;
    }

    const similarResults = incident.embedding
      ? await this.retrievalService.findSimilarIncidentsAndArticles(parseVector(incident.embedding), 4)
      : { similarIncidents: [], kbArticles: [] };

    return {
      ...toIncidentResponse(incident),
      similarIncidents: similarResults.similarIncidents.map((item) => ({
        ...item,
        score: Number(item.score.toFixed(3)),
        resolutionSnippet: item.resolutionNotes ? item.resolutionNotes.slice(0, 180) : null
      })),
      kbArticles: similarResults.kbArticles.map((item) => ({
        ...item,
        score: Number(item.score.toFixed(3)),
        snippet: item.content.slice(0, 180)
      }))
    };
  }

  async updateIncident(id, updates) {
    const current = await this.prisma.incident.findUnique({ where: { id } });
    if (!current) {
      return null;
    }

    const titleChanged = typeof updates.title === 'string' && updates.title !== current.title;
    const descriptionChanged = typeof updates.description === 'string' && updates.description !== current.description;
    const needsAiRefresh = titleChanged || descriptionChanged;

    const updated = await this.prisma.incident.update({
      where: { id },
      data: {
        title: updates.title ?? undefined,
        description: updates.description ?? undefined,
        status: updates.status ?? undefined,
        category: needsAiRefresh ? (updates.category ?? null) : updates.category ?? undefined,
        priority: needsAiRefresh ? (updates.priority ?? null) : updates.priority ?? undefined,
        summary: needsAiRefresh ? (updates.summary ?? null) : updates.summary ?? undefined,
        resolutionNotes: updates.resolutionNotes ?? undefined,
        resolutionCategory: updates.resolutionCategory ?? undefined,
        analysisStatus: needsAiRefresh ? 'pending' : undefined,
        retrievalStatus: needsAiRefresh ? 'pending' : undefined,
        analysisError: needsAiRefresh ? null : undefined,
        retrievalError: needsAiRefresh ? null : undefined,
        aiRawResponse: needsAiRefresh ? null : undefined,
        embedding: needsAiRefresh ? null : undefined
      }
    });

    if (needsAiRefresh) {
      void this.analyzeIncident(id);
    }

    return updated;
  }

  async retryAnalysis(id) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) {
      return null;
    }

    void this.analyzeIncident(id);
    return incident;
  }

  async retryEmbedding(id) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) {
      return null;
    }

    void this.refreshEmbedding(id);
    return incident;
  }

  async analyzeIncident(id) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) {
      return null;
    }

    const [classificationResult, embeddingResult] = await Promise.allSettled([
      this.aiProvider.classifyIncident({ title: incident.title, description: incident.description }),
      this.embeddingProvider.embedText(`${incident.title}\n${incident.description}`)
    ]);

    const latest = await this.prisma.incident.findUnique({ where: { id } });
    if (!latest) {
      return null;
    }

    const classification = classificationResult.status === 'fulfilled' ? classificationResult.value : null;
    const embedding = embeddingResult.status === 'fulfilled' ? embeddingResult.value : null;

    const updateData = {
      analysisStatus: classification ? 'complete' : 'failed',
      analysisError: classification ? null : 'Groq classification unavailable',
      retrievalStatus: embedding ? 'complete' : 'failed',
      retrievalError: embedding ? null : 'Similarity search embeddings unavailable'
    };

    if (classification) {
      updateData.category = mergeSuggestedValues(latest.category, classification.category);
      updateData.priority = mergeSuggestedValues(latest.priority, classification.priority);
      updateData.summary = mergeSuggestedValues(latest.summary, classification.summary);
      updateData.aiRawResponse = classification.rawResponse ? JSON.stringify(classification.rawResponse) : latest.aiRawResponse;
    }

    if (embedding) {
      updateData.embedding = serializeVector(embedding);
    }

    await this.prisma.incident.update({
      where: { id },
      data: updateData
    });

    return true;
  }

  async refreshEmbedding(id) {
    const incident = await this.prisma.incident.findUnique({ where: { id } });
    if (!incident) {
      return null;
    }

    const embedding = await this.embeddingProvider.embedText(`${incident.title}\n${incident.description}`);
    await this.prisma.incident.update({
      where: { id },
      data: {
        retrievalStatus: embedding ? 'complete' : 'failed',
        retrievalError: embedding ? null : 'Similarity search embeddings unavailable',
        embedding: embedding ? serializeVector(embedding) : incident.embedding
      }
    });

    return true;
  }

  async listKbArticles() {
    const articles = await this.prisma.kBArticle.findMany({
      orderBy: { createdAt: 'desc' }
    });

    return articles.map((article) => ({
      id: article.id,
      title: article.title,
      content: article.content,
      source: article.source,
      createdAt: article.createdAt,
      updatedAt: article.updatedAt
    }));
  }

  async getAnalytics() {
    const [byStatus, byPriority, byCategory] = await Promise.all([
      this.prisma.incident.groupBy({ by: ['status'], _count: { status: true } }),
      this.prisma.incident.groupBy({ by: ['priority'], _count: { priority: true } }),
      this.prisma.incident.groupBy({ by: ['category'], _count: { category: true } })
    ]);

    return {
      byStatus,
      byPriority,
      byCategory
    };
  }

  async getKbArticleVectors() {
    const articles = await this.prisma.kBArticle.findMany({ where: { embedding: { not: null } } });
    return articles
      .map((article) => ({
        ...article,
        vector: parseVector(article.embedding)
      }))
      .filter((article) => article.vector);
  }
}
