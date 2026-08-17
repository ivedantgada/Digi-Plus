import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AIProvider } from '../src/services/aiProvider.js';
import { EmbeddingProvider } from '../src/services/embeddingProvider.js';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';
import { serializeVector } from '../src/lib/vector.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, '..', 'data', 'help-desk-tickets.json');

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

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadSourceTickets() {
  const raw = await fs.readFile(dataPath, 'utf8');
  return JSON.parse(raw);
}

async function seed() {
  const tickets = await loadSourceTickets();

  await prisma.kBArticle.deleteMany();
  await prisma.incident.deleteMany();

  for (const [index, ticket] of tickets.entries()) {
    const analysis = await aiProvider.classifyIncident({
      title: ticket.title,
      description: ticket.description
    });

    const summary = analysis?.summary || `${ticket.title}. ${ticket.description}`;
    const category = analysis?.category || ticket.category || 'General';
    const priority = analysis?.priority || ticket.priority || 'medium';
    const resolvedAt = new Date(Date.now() - (tickets.length - index) * 86400000);

    const incidentText = `${ticket.title}\n${ticket.description}\n${ticket.resolution}`;
    const articleText = `How to resolve: ${ticket.title}\n${ticket.resolution}`;

    const [incidentEmbedding, articleEmbedding] = await Promise.all([
      embeddingProvider.embedText(incidentText),
      embeddingProvider.embedText(articleText)
    ]);

    const incident = await prisma.incident.create({
      data: {
        title: ticket.title,
        description: ticket.description,
        status: 'resolved',
        category,
        priority,
        summary,
        analysisStatus: analysis ? 'complete' : 'failed',
        analysisError: analysis ? null : 'Groq unavailable during seed',
        aiRawResponse: analysis?.rawResponse ? JSON.stringify(analysis.rawResponse) : null,
        retrievalStatus: incidentEmbedding ? 'complete' : 'failed',
        retrievalError: incidentEmbedding ? null : 'HF embeddings unavailable during seed',
        embedding: incidentEmbedding ? serializeVector(incidentEmbedding) : null,
        resolutionNotes: ticket.resolution,
        resolutionCategory: ticket.category,
        createdAt: resolvedAt,
        updatedAt: resolvedAt
      }
    });

    await prisma.kBArticle.create({
      data: {
        title: `How to resolve: ${ticket.title}`,
        content: ticket.resolution,
        source: 'seed:hf-dataset-cache',
        embedding: articleEmbedding ? serializeVector(articleEmbedding) : null,
        createdAt: resolvedAt,
        updatedAt: resolvedAt
      }
    });

    if (index % 2 === 0) {
      await delay(300);
    } else {
      await delay(600);
    }

    console.log(`Seeded incident ${incident.title}`);
  }
}

seed()
  .then(async () => {
    await prisma.$disconnect();
    console.log('Seed complete');
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
