import { Router } from 'express';
import { z } from 'zod';

const incidentCreateSchema = z.object({
  title: z.string().trim().min(3),
  description: z.string().trim().min(10)
});

const incidentUpdateSchema = z.object({
  title: z.string().trim().min(3).optional(),
  description: z.string().trim().min(10).optional(),
  status: z.string().trim().optional(),
  category: z.string().trim().nullable().optional(),
  priority: z.string().trim().nullable().optional(),
  summary: z.string().trim().nullable().optional(),
  resolutionNotes: z.string().trim().nullable().optional(),
  resolutionCategory: z.string().trim().nullable().optional()
});

export function buildIncidentsRouter({ incidentService }) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const incidents = await incidentService.listIncidents({
        status: req.query.status,
        category: req.query.category,
        priority: req.query.priority
      });
      res.json({ items: incidents });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const incident = await incidentService.getIncident(req.params.id);
      if (!incident) {
        return res.status(404).json({ message: 'Incident not found' });
      }
      return res.json({ item: incident });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const parsed = incidentCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: parsed.error.flatten().fieldErrors
        });
      }

      const incident = await incidentService.createIncident(parsed.data);
      const response = await incidentService.getIncident(incident.id);
      return res.status(201).json({ item: response });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      const parsed = incidentUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: parsed.error.flatten().fieldErrors
        });
      }

      const incident = await incidentService.updateIncident(req.params.id, parsed.data);
      if (!incident) {
        return res.status(404).json({ message: 'Incident not found' });
      }

      const response = await incidentService.getIncident(req.params.id);
      return res.json({ item: response });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/retry-analysis', async (req, res, next) => {
    try {
      const incident = await incidentService.retryAnalysis(req.params.id);
      if (!incident) {
        return res.status(404).json({ message: 'Incident not found' });
      }

      const response = await incidentService.getIncident(req.params.id);
      return res.json({ item: response });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/retry-embedding', async (req, res, next) => {
    try {
      const incident = await incidentService.retryEmbedding(req.params.id);
      if (!incident) {
        return res.status(404).json({ message: 'Incident not found' });
      }

      const response = await incidentService.getIncident(req.params.id);
      return res.json({ item: response });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
