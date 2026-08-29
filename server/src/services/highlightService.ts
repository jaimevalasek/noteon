import type { Database } from '../db/database.js';
import { validationFailed } from '../http/errors.js';
import { validateHighlightTiers } from '../../../shared/validation/highlight.js';
import { listTiers, updateTier } from '../repositories/highlightRepository.js';
import { listAll } from './noteonService.js';
import type { NoteOnCatalog } from '../../../shared/types.js';

export { listTiers };

/**
 * Grava os níveis de destaque de uma vez.
 *
 * A lista inteira é validada antes de qualquer escrita, e as escritas acontecem
 * dentro de uma transação: gravar nível a nível deixava o primeiro no disco
 * quando o segundo era recusado, e a tela dizia que nada tinha gravado
 * (AC-highlight-14). Mesmo desenho de `replaceOutline`.
 *
 * Devolve o catálogo inteiro porque a mudança alcança todo NoteOn daquele
 * nível: mandar só os níveis de volta faria a tela adivinhar o que repintar.
 */
export function saveTiers(db: Database, payload: unknown): NoteOnCatalog {
  const body = (payload ?? {}) as Record<string, unknown>;
  const result = validateHighlightTiers(body.tiers);
  if (!result.ok) throw validationFailed(result.errors);

  return db.transaction(() => {
    for (const tier of result.value) {
      updateTier(db, tier.level, { label: tier.label, color: tier.color });
    }
    return listAll(db);
  })();
}
