import express from 'express';
import type { Express, Router } from 'express';
import { errorHandler, notFound } from './http/errors.js';
import { highlightTierRoutes } from './routes/highlightTiers.js';
import { levelSchemeRoutes } from './routes/levelSchemes.js';
import { mediaRoutes } from './routes/media.js';
import { noteonRoutes } from './routes/noteons.js';
import { platformRoutes } from './routes/platform.js';
import { workspaceRoutes } from './routes/workspaces.js';

const API_PREFIX = '/api';

/** Única lista de routers montados: o catálogo é conferido contra ela. */
const API_ROUTERS: Router[] = [
  platformRoutes,
  workspaceRoutes,
  noteonRoutes,
  highlightTierRoutes,
  levelSchemeRoutes,
  mediaRoutes
];

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  for (const router of API_ROUTERS) {
    app.use(API_PREFIX, router);
  }

  app.use(API_PREFIX, (_request, _response, next) => {
    next(notFound('Rota não encontrada.'));
  });

  app.use(errorHandler);
  return app;
}

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/**
 * Rotas `/api` realmente registradas. `tests/api/platform.test.ts` compara esta
 * lista com `API_ENDPOINTS`: nenhuma rota anunciada sem existir, nenhuma rota
 * existente fora do catálogo.
 */
export function registeredApiRoutes(): { method: string; path: string }[] {
  const found: { method: string; path: string }[] = [];
  for (const router of API_ROUTERS) {
    const stack = (router as unknown as { stack: RouteLayer[] }).stack ?? [];
    for (const layer of stack) {
      if (!layer.route) continue;
      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        if (enabled) found.push({ method: method.toUpperCase(), path: `${API_PREFIX}${layer.route.path}` });
      }
    }
  }
  return found;
}
