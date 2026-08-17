import { cosineSimilarity, parseVector } from '../lib/vector.js';

function toSearchableText(incident) {
  return [incident.title, incident.description, incident.summary, incident.resolutionNotes]
    .filter(Boolean)
    .join(' ');
}

export class RetrievalService {
  constructor({ prisma }) {
    this.prisma = prisma;
  }

  async findSimilarIncidentsAndArticles(incidentEmbedding, topK = 3) {
    const queryVector = typeof incidentEmbedding === 'string' ? parseVector(incidentEmbedding) : incidentEmbedding;
    if (!queryVector) {
      return { similarIncidents: [], kbArticles: [] };
    }

    const [incidents, kbArticles] = await Promise.all([
      this.prisma.incident.findMany({
        where: { embedding: { not: null }, status: { in: ['resolved', 'closed'] } },
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.kBArticle.findMany({
        where: { embedding: { not: null } },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    const similarIncidents = incidents
      .map((incident) => {
        const vector = parseVector(incident.embedding);
        return {
          id: incident.id,
          title: incident.title,
          summary: incident.summary,
          resolutionNotes: incident.resolutionNotes,
          status: incident.status,
          score: vector ? cosineSimilarity(queryVector, vector) : 0,
          reason: vector ? `Similarity ${Math.round(cosineSimilarity(queryVector, vector) * 100)}%` : 'No embedding'
        };
      })
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, topK);

    const kbResults = kbArticles
      .map((article) => {
        const vector = parseVector(article.embedding);
        return {
          id: article.id,
          title: article.title,
          content: article.content,
          source: article.source,
          score: vector ? cosineSimilarity(queryVector, vector) : 0,
          reason: vector ? `Similarity ${Math.round(cosineSimilarity(queryVector, vector) * 100)}%` : 'No embedding'
        };
      })
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, topK);

    return {
      similarIncidents,
      kbArticles: kbResults
    };
  }

  buildIncidentSearchText(incident) {
    return toSearchableText(incident);
  }
}
