import { Router } from 'express';
import { db } from '../db/database.js';
import * as noteonService from '../services/noteonService.js';
import * as outlineService from '../services/outlineService.js';

export const noteonRoutes = Router();

/**
 * O catálogo de um workspace. Sem `?workspace=` — ou com um que não existe — o
 * servidor resolve o primeiro e diz qual resolveu no `workspaceId` da resposta.
 */
noteonRoutes.get('/noteons', (request, response) => {
  const requested = request.query.workspace;
  response.json(noteonService.listAll(db(), typeof requested === 'string' ? requested : null));
});

noteonRoutes.post('/noteons', (request, response) => {
  const noteon = noteonService.create(db(), request.body);
  response.status(201).json({ noteon });
});

noteonRoutes.get('/noteons/:id', (request, response) => {
  response.json(noteonService.getNoteOnWithOutline(db(), request.params.id));
});

noteonRoutes.patch('/noteons/:id', (request, response) => {
  response.json({ noteon: noteonService.rename(db(), request.params.id, request.body) });
});

noteonRoutes.delete('/noteons/:id', (request, response) => {
  noteonService.remove(db(), request.params.id);
  response.status(204).end();
});

/**
 * Destaque do NoteOn no catálogo. Rota própria, e não o `PATCH` de renomear:
 * aquele exige `title`, então marcar por ele obrigaria o cliente a reenviar nome
 * e capa, e duas escritas cruzadas poderiam desfazer um rename.
 */
noteonRoutes.patch('/noteons/:id/highlight', (request, response) => {
  response.json(noteonService.setHighlight(db(), request.params.id, request.body));
});

/**
 * Modo de leitura do NoteOn. Rota própria pelo mesmo motivo do destaque: o
 * `PATCH` de renomear exige `title`, e trocar o modo por ele obrigaria o cliente
 * a reenviar nome e capa.
 */
noteonRoutes.patch('/noteons/:id/view-mode', (request, response) => {
  response.json(noteonService.setViewMode(db(), request.params.id, request.body));
});

/**
 * Workspace do NoteOn. Rota própria pelo mesmo motivo do destaque e do modo: o
 * `PATCH` de renomear exige `title`, e mover por ele obrigaria o cliente a
 * reenviar nome e capa.
 */
noteonRoutes.patch('/noteons/:id/workspace', (request, response) => {
  response.json(noteonService.moveToWorkspace(db(), request.params.id, request.body));
});

/**
 * Vocabulário dos níveis do NoteOn. Rota própria pelo mesmo motivo do destaque,
 * do modo e do workspace: o `PATCH` de renomear exige `title`, e escolher o
 * vocabulário por ele obrigaria o cliente a reenviar nome e capa.
 */
noteonRoutes.patch('/noteons/:id/level-scheme', (request, response) => {
  response.json(noteonService.setLevelScheme(db(), request.params.id, request.body));
});

/** Ações estruturais: criar, remover, avançar, recuar e mover uma linha. */
noteonRoutes.put('/noteons/:id/outline', (request, response) => {
  response.json(outlineService.replaceOutline(db(), request.params.id, request.body));
});

/** Conteúdo de uma linha: título, estilo, descrição e link de mídia. */
noteonRoutes.patch('/noteons/:id/nodes/:nodeId', (request, response) => {
  response.json(
    outlineService.patchNode(db(), request.params.id, request.params.nodeId, request.body)
  );
});
