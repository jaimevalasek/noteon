import type { Database } from '../db/database.js';
import type { HighlightColor, HighlightTier, HighlightTierLevel } from '../../../shared/types.js';


interface TierRow {
  level: number;
  label: string;
  color: string;
}

function toTier(row: TierRow): HighlightTier {
  return {
    level: row.level as HighlightTierLevel,
    label: row.label,
    color: row.color as HighlightColor
  };
}

/** Do mais forte para o mais fraco, que é a ordem em que a tela os apresenta. */
export function listTiers(db: Database): HighlightTier[] {
  return db
    .all<TierRow>('SELECT * FROM highlight_tiers ORDER BY level DESC')
    .map(toTier);
}

export function findTier(db: Database, level: number): HighlightTier | null {
  const row = db.get<TierRow>('SELECT * FROM highlight_tiers WHERE level = ?', [level]);
  return row ? toTier(row) : null;
}

/**
 * Troca o rótulo e a cor do nível. Nenhuma linha de `noteons` é tocada aqui: o
 * rótulo do nível vale por referência, e copiá-lo para dentro do NoteOn faria
 * cada renomeação seguinte deixar de alcançar quem já tinha sido destacado
 * (RULE-highlight-03).
 */
export function updateTier(db: Database, level: number, input: { label: string; color: HighlightColor }): void {
  db.run('UPDATE highlight_tiers SET label = ?, color = ? WHERE level = ?', [
    input.label,
    input.color,
    level
  ]);
}
