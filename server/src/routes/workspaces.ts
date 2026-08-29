import { Router } from 'express';
import { db } from '../db/database.js';
import * as workspaceService from '../services/workspaceService.js';

export const workspaceRoutes = Router();

/**
 * Workspaces do catálogo. As três rotas devolvem o catálogo inteiro já
 * repintado, como `PATCH /noteons/:id/highlight` faz: a mudança alcança a barra
 * e a lista ao mesmo tempo, e devolver só o workspace obrigaria a tela a
 * adivinhar o que recarregar.
 *
 * Não há `GET` próprio: `GET /api/noteons` já traz os workspaces junto da lista,
 * e anunciar uma rota de leitura sem consumidor seria a entrada inventada que
 * AC-noteon-29 proíbe.
 */
workspaceRoutes.post('/workspaces', (request, response) => {
  response.status(201).json(workspaceService.create(db(), request.body));
});

workspaceRoutes.patch('/workspaces/:id', (request, response) => {
  response.json(workspaceService.rename(db(), request.params.id, request.body));
});

/** Só apaga workspace vazio, e nunca o último — as duas recusas no serviço. */
workspaceRoutes.delete('/workspaces/:id', (request, response) => {
  response.json(workspaceService.remove(db(), request.params.id));
});
