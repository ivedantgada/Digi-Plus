import { Router } from 'express';

export function buildKbArticlesRouter({ incidentService }) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const items = await incidentService.listKbArticles();
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
