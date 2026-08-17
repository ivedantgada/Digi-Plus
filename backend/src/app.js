import cors from 'cors';
import express from 'express';
import { AIProvider } from './services/aiProvider.js';
import { EmbeddingProvider } from './services/embeddingProvider.js';
import { RetrievalService } from './services/retrievalService.js';
import { IncidentService } from './services/incidentService.js';
import { prisma } from './lib/prisma.js';
import { env } from './config/env.js';
import { buildIncidentsRouter } from './routes/incidents.js';
import { buildKbArticlesRouter } from './routes/kbArticles.js';
import { buildHealthRouter } from './routes/health.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const aiProvider = new AIProvider({
    apiKey: env.groqApiKey,
    model: env.groqModel,
    timeoutMs: 9000
  });

  const embeddingProvider = new EmbeddingProvider({
    apiKey: env.hfApiKey,
    model: env.hfModel,
    timeoutMs: 12000
  });

  const retrievalService = new RetrievalService({ prisma });
  const incidentService = new IncidentService({ prisma, aiProvider, embeddingProvider, retrievalService });

  app.use('/health', buildHealthRouter());
  app.use('/api/incidents', buildIncidentsRouter({ incidentService }));
  app.use('/api/kb-articles', buildKbArticlesRouter({ incidentService }));

  app.get('/api/analytics', async (req, res, next) => {
    try {
      const data = await incidentService.getAnalytics();
      res.json({ item: data });
    } catch (error) {
      next(error);
    }
  });

  app.use((req, res) => {
    res.status(404).json({ message: 'Not found' });
  });

  app.use((error, req, res, next) => {
    const status = error.status || 500;
    const message = error.message || 'Unexpected server error';
    res.status(status).json({ message });
  });

  return app;
}
