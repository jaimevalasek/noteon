import { describe, expect, it } from 'vitest';
import { checkStates, markedBelow, workBelow } from '../../shared/checkRollup';
import type { CheckNode } from '../../shared/checkTree';

/**
 * A agregação: a cascata desce e o resultado sobe. Aqui só se lê — a linha-mãe
 * nunca é escrita, e o valor guardado nela fica esperando ela voltar a ser
 * folha (RULE-check-01).
 *
 * `nível:título` monta a lista; `*` marca a linha; `1:` é a linha em branco.
 */
function tree(...spec: string[]): CheckNode[] {
  return spec.map((entry, index) => {
    const checked = entry.endsWith('*');
    const [depth, title] = (checked ? entry.slice(0, -1) : entry).split(':');
    return {
      id: `n${index}`,
      title,
      depth: Number(depth),
      description: '',
      mediaUrl: '',
      checked
    };
  });
}

describe('AC-check-12 — a linha com linhas abaixo mostra o que as folhas dizem', () => {
  it('todas as folhas marcadas: a linha-mãe mostra marcada', () => {
    const nodes = tree('0:Fundamentos', '1:Uma*', '1:Outra*');
    expect(checkStates(nodes)).toEqual(['checked', 'checked', 'checked']);
  });

  it('algumas marcadas: a linha-mãe mostra parcial', () => {
    const nodes = tree('0:Fundamentos', '1:Uma*', '1:Outra');
    expect(checkStates(nodes)).toEqual(['partial', 'checked', 'empty']);
  });

  it('nenhuma marcada: a linha-mãe mostra vazia', () => {
    const nodes = tree('0:Fundamentos', '1:Uma', '1:Outra');
    expect(checkStates(nodes)).toEqual(['empty', 'empty', 'empty']);
  });

  it('AC-check-13 — a última folha que faltava fecha o Item e o Módulo de uma vez', () => {
    const parcial = tree('0:Fundamentos', '1:O que é', '2:Definição*', '2:Exemplo');
    expect(checkStates(parcial)).toEqual(['partial', 'partial', 'checked', 'empty']);

    const completo = tree('0:Fundamentos', '1:O que é', '2:Definição*', '2:Exemplo*');
    expect(checkStates(completo)).toEqual(['checked', 'checked', 'checked', 'checked']);
  });

  it('cada Módulo agrega só o que está abaixo dele', () => {
    const nodes = tree('0:Fundamentos', '1:Uma*', '0:Avançado', '1:Outra');
    expect(checkStates(nodes)).toEqual(['checked', 'checked', 'empty', 'empty']);
  });
});

describe('RULE-check-01 — a derivação nunca reescreve o que a linha guardou', () => {
  it('BR-check-16 — a folha marcada que ganha uma filha passa a mostrar o que a filha diz', () => {
    // O Item guarda `checked`, mas agora tem trabalho aberto abaixo dele: ele
    // mostra vazia, e o valor guardado continua ali, intocado.
    const nodes = tree('0:Fundamentos', '1:O que é*', '2:Detalhe novo');
    expect(checkStates(nodes)).toEqual(['empty', 'empty', 'empty']);
    expect(nodes[1].checked).toBe(true);
  });

  it('BR-check-16 — com a filha marcada, a mãe mostra marcada pelo que está abaixo', () => {
    const nodes = tree('0:Fundamentos', '1:O que é*', '2:Detalhe novo*');
    expect(checkStates(nodes)).toEqual(['checked', 'checked', 'checked']);
  });

  it('BR-check-17 — some a última linha abaixo e ela volta a mostrar o que guardou', () => {
    const nodes = tree('0:Fundamentos', '1:O que é*');
    expect(checkStates(nodes)).toEqual(['checked', 'checked']);
  });
});

describe('RULE-check-14 — linha em branco fica fora da conta e da caixa', () => {
  it('a linha sem título, descrição e mídia não mostra caixa', () => {
    const nodes = tree('0:Fundamentos', '1:Aula escrita*', '1:');
    expect(checkStates(nodes)).toEqual(['checked', 'checked', null]);
  });

  it('o Módulo cujos filhos estão todos em branco também não mostra caixa', () => {
    const nodes = tree('0:Módulo recém-aberto', '1:', '1:');
    expect(checkStates(nodes)).toEqual([null, null, null]);
  });

  it('a linha em branco não impede a mãe de fechar', () => {
    const nodes = tree('0:Fundamentos', '1:Uma*', '1:');
    expect(checkStates(nodes)).toEqual(['checked', 'checked', null]);
  });
});

describe('RULE-check-07 — o que decide a confirmação de desmarcar', () => {
  it('conta só as marcações abaixo, nunca a da própria linha', () => {
    const nodes = tree('0:Fundamentos*', '1:Uma*', '1:Outra*', '1:Terceira');
    expect(markedBelow(nodes, 0)).toBe(2);
    expect(workBelow(nodes, 0)).toBe(3);
  });

  it('a folha não tem nada abaixo: desmarcar uma linha só nunca pergunta', () => {
    const nodes = tree('0:Fundamentos', '1:Uma*');
    expect(markedBelow(nodes, 1)).toBe(0);
  });

  it('uma marcação só abaixo escreve direto, sem modal (BR-check-08)', () => {
    const nodes = tree('0:Fundamentos', '1:Uma*', '1:Outra');
    expect(markedBelow(nodes, 0)).toBe(1);
  });

  it('a lista vazia não deriva nada', () => {
    expect(checkStates([])).toEqual([]);
  });
});
