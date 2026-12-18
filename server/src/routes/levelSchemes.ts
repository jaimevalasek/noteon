import { Router } from 'express';
import { db } from '../db/database.js';
import * as levelSchemeService from '../services/levelSchemeService.js';

export const levelSchemeRoutes = Router();

/**
 * Vocabulários dos níveis da estrutura. As três rotas devolvem a lista inteira
 * já recontada, como as de workspace devolvem o catálogo: a mudança alcança o
 * popover de toda linha de nível 0 ao mesmo tempo.
 *
 * Não há `GET` próprio: `GET /api/noteons/:id` já traz os vocabulários junto da
 * estrutura, e anunciar uma rota de leitura sem consumidor seria a entrada
 * inventada que AC-noteon-29 proíbe.
 */
levelSchemeRoutes.post('/level-schemes', (request, response) => {
  response.status(201).json(levelSchemeService.create(db(), request.body));
});

levelSchemeRoutes.patch('/level-schemes/:id', (request, response) => {
  response.json(levelSchemeService.rename(db(), request.params.id, request.body));
});

/** Só apaga vocabulário sem uso, e nunca o último — as duas recusas no serviço. */
levelSchemeRoutes.delete('/level-schemes/:id', (request, response) => {
  response.json(levelSchemeService.remove(db(), request.params.id));
});
