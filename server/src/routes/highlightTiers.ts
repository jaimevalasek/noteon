import { Router } from 'express';
import { db } from '../db/database.js';
import * as highlightService from '../services/highlightService.js';

export const highlightTierRoutes = Router();

/**
 * Os níveis de destaque, gravados de uma vez. Não é uma rota por nível: a
 * escrita nível a nível deixava metade da mudança no disco quando a outra
 * metade era recusada.
 *
 * Não há `GET` próprio: o catálogo já devolve os níveis junto da lista, e
 * anunciar uma rota de leitura sem consumidor seria a entrada inventada que
 * AC-noteon-29 proíbe.
 */
highlightTierRoutes.put('/highlight-tiers', (request, response) => {
  response.json(highlightService.saveTiers(db(), request.body));
});
