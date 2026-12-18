import manifest from '../../../manifest.json' with { type: 'json' };

export interface ApiParam {
  name: string;
  in: 'path' | 'query' | 'body';
  required: boolean;
  description: string;
}

export interface ApiEndpoint {
  path: string;
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  description: string;
  params: ApiParam[];
  auth: boolean;
}

const pathParam = (name: string, description: string): ApiParam => ({
  name,
  in: 'path',
  required: true,
  description
});

const bodyParam = (name: string, required: boolean, description: string): ApiParam => ({
  name,
  in: 'body',
  required,
  description
});

/**
 * Catálogo único das rotas do NoteOn. `GET /api/aioson-play` é gerado daqui, e
 * `tests/api/platform.test.ts` compara esta lista com as rotas realmente
 * registradas no Express: nenhuma entrada inventada, nenhuma rota escondida.
 *
 * Rota nova entra aqui na mesma mudança que a registra no Express — anunciar
 * antes é exatamente a entrada inventada que AC-noteon-29 proíbe.
 */
export const API_ENDPOINTS: ApiEndpoint[] = [
  {
    path: '/api/health',
    method: 'GET',
    description: 'Probe leve do processo: não toca o banco.',
    params: [],
    auth: false
  },
  {
    path: '/api/aioson-play',
    method: 'GET',
    description: 'Schema de capabilities do app para o AIOSON Play.',
    params: [],
    auth: false
  },
  {
    path: '/api/workspaces',
    method: 'POST',
    description:
      'Cria um workspace e devolve o catálogo já aberto nele. Um workspace agrupa NoteOns e carrega a descrição do que guarda.',
    params: [
      bodyParam('title', true, 'Nome do workspace, de 1 a 60 caracteres.'),
      bodyParam('description', false, 'O que este workspace guarda, até 280 caracteres.')
    ],
    auth: false
  },
  {
    path: '/api/workspaces/:id',
    method: 'PATCH',
    description: 'Renomeia o workspace e reescreve a descrição dele.',
    params: [
      pathParam('id', 'Id do workspace.'),
      bodyParam('title', true, 'Novo nome, de 1 a 60 caracteres.'),
      bodyParam('description', false, 'O que este workspace guarda, até 280 caracteres.')
    ],
    auth: false
  },
  {
    path: '/api/workspaces/:id',
    method: 'DELETE',
    description:
      'Apaga o workspace e devolve o catálogo. Recusa com 409 quando ele ainda guarda NoteOns (workspace_not_empty) ou quando é o último (workspace_last_one): nenhum NoteOn é apagado por tabela.',
    params: [pathParam('id', 'Id do workspace.')],
    auth: false
  },
  {
    path: '/api/noteons',
    method: 'GET',
    description:
      'Catálogo de um workspace numa resposta: todos os workspaces com a contagem de cada um, o workspace resolvido, os NoteOns dele com a contagem de linhas e o progresso do modo Check, ordenados por destaque e, dentro de cada faixa, pela atualização mais recente, mais o rótulo e a cor de cada nível de destaque.',
    params: [
      {
        name: 'workspace',
        in: 'query',
        required: false,
        description: 'Id do workspace a listar. Ausente ou desconhecido cai no primeiro.'
      }
    ],
    auth: false
  },
  {
    path: '/api/noteons',
    method: 'POST',
    description: 'Cria um NoteOn dentro de um workspace.',
    params: [
      bodyParam('title', true, 'Nome do NoteOn, de 1 a 120 caracteres.'),
      bodyParam('coverPath', false, 'Capa opcional: caminho na pasta de mídia do app ou URL http(s).'),
      bodyParam(
        'workspaceId',
        false,
        'Workspace que recebe o NoteOn. Ausente ou desconhecido cai no primeiro.'
      )
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id',
    method: 'GET',
    description:
      'Devolve o NoteOn com a estrutura dele, na ordem de leitura, e todos os vocabulários de nível com a contagem de uso de cada um.',
    params: [pathParam('id', 'Id do NoteOn.')],
    auth: false
  },
  {
    path: '/api/noteons/:id',
    method: 'PATCH',
    description: 'Renomeia o NoteOn e troca a capa.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      bodyParam('title', true, 'Novo nome, de 1 a 120 caracteres.'),
      bodyParam('coverPath', false, 'Capa opcional: caminho na pasta de mídia do app ou URL http(s).')
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id',
    method: 'DELETE',
    description: 'Apaga o NoteOn e todas as linhas da estrutura dele.',
    params: [pathParam('id', 'Id do NoteOn.')],
    auth: false
  },
  {
    path: '/api/noteons/:id/highlight',
    method: 'PATCH',
    description:
      'Marca ou desmarca o destaque do NoteOn e devolve o catálogo já reordenado. Não altera a data de atualização: destacar organiza o catálogo, não edita o curso.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      bodyParam('highlight', true, 'Nível: 0 normal, 1 destaque, 2 super destaque.'),
      bodyParam(
        'highlightLabel',
        false,
        'Rótulo próprio deste NoteOn, até 24 caracteres. Ausente mantém o rótulo gravado; vazio volta ao rótulo do nível.'
      )
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id/view-mode',
    method: 'PATCH',
    description:
      'Troca o modo de leitura do NoteOn e devolve o NoteOn com a estrutura dele. Não altera a data de atualização: trocar entre escrever e acompanhar é leitura do mesmo curso, não edição dele.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      bodyParam('viewMode', true, 'Modo de leitura: outline (Estrutura) ou check (Check).')
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id/workspace',
    method: 'PATCH',
    description:
      'Move o NoteOn para outro workspace e devolve o catálogo do workspace de origem. Não altera a data de atualização: mudar de gaveta organiza o catálogo, não edita o curso.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      bodyParam('workspaceId', true, 'Id do workspace de destino.')
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id/level-scheme',
    method: 'PATCH',
    description:
      'Troca o vocabulário dos níveis do NoteOn e devolve o NoteOn com a estrutura dele. Não altera a data de atualização: escolher como esta estrutura chama os níveis dela é decidir como ela se lê, não editar o curso.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      bodyParam('levelSchemeId', true, 'Id do vocabulário de níveis.')
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id/outline',
    method: 'PUT',
    description:
      'Reescreve a estrutura inteira do NoteOn numa transação, preservando o id das linhas que ficaram.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      bodyParam('nodes', true, 'Lista completa e ordenada das linhas, cada uma com o nível.')
    ],
    auth: false
  },
  {
    path: '/api/noteons/:id/nodes/:nodeId',
    method: 'PATCH',
    description:
      'Grava uma linha só: o conteúdo dela (título, estilo, descrição e link de mídia) e a marcação do modo Check.',
    params: [
      pathParam('id', 'Id do NoteOn.'),
      pathParam('nodeId', 'Id da linha.'),
      bodyParam('title', false, 'Título da linha, até 200 caracteres.'),
      bodyParam('style', false, 'Estilo da linha: h1, h2, h3, text ou bold.'),
      bodyParam('styleLocked', false, 'Marca o estilo como escolha manual do autor.'),
      bodyParam('description', false, 'Descrição da linha, até 2000 caracteres.'),
      bodyParam('mediaUrl', false, 'Link de mídia da linha: arquivo da pasta de mídia ou URL http(s).'),
      bodyParam(
        'checked',
        false,
        'Marcação do modo Check. O valor vale para a subárvore com raiz nesta linha, numa gravação só, e não altera a data de atualização do NoteOn.'
      )
    ],
    auth: false
  },
  {
    path: '/api/highlight-tiers',
    method: 'PUT',
    description:
      'Grava os dois níveis de destaque de uma vez, numa transação, e devolve o catálogo já repintado. O rótulo do nível vale para todo NoteOn dele que não tenha rótulo próprio.',
    params: [
      bodyParam(
        'tiers',
        true,
        'Os dois níveis, cada um com `level` (1 ou 2), `label` de 1 a 24 caracteres e `color` entre gold, green, sky, lilac e smoke.'
      )
    ],
    auth: false
  },
  {
    path: '/api/level-schemes',
    method: 'POST',
    description:
      'Cria um vocabulário de níveis e devolve a lista inteira já recontada. Um vocabulário nomeia os três níveis da estrutura de uma vez: Módulo/Item/Subitem para curso, Capítulo/Seção/Tópico para livro, e assim por diante.',
    params: [
      bodyParam('names', true, 'Os três nomes, do nível 0 ao 2, de 1 a 10 caracteres cada e diferentes entre si.')
    ],
    auth: false
  },
  {
    path: '/api/level-schemes/:id',
    method: 'PATCH',
    description:
      'Renomeia os três níveis do vocabulário e devolve a lista. A mudança alcança todo NoteOn que o usa: o NoteOn guarda o id, nunca o texto.',
    params: [
      pathParam('id', 'Id do vocabulário.'),
      bodyParam('names', true, 'Os três nomes, do nível 0 ao 2, de 1 a 10 caracteres cada e diferentes entre si.')
    ],
    auth: false
  },
  {
    path: '/api/level-schemes/:id',
    method: 'DELETE',
    description:
      'Apaga o vocabulário e devolve a lista. Recusa com 409 quando algum NoteOn ainda o usa (level_scheme_in_use) ou quando é o último (level_scheme_last_one): nenhum NoteOn fica sem nome de nível.',
    params: [pathParam('id', 'Id do vocabulário.')],
    auth: false
  },
  {
    path: '/api/media',
    method: 'POST',
    description:
      'Copia o arquivo escolhido para a pasta de mídia do app e devolve o caminho relativo do registro.',
    params: [
      {
        name: 'x-noteon-filename',
        in: 'query',
        required: true,
        description: 'Cabeçalho com o nome original do arquivo; a extensão é conferida contra a assinatura.'
      }
    ],
    auth: false
  },
  {
    path: '/api/media/{*relativePath}',
    method: 'GET',
    description:
      'Serve um arquivo da pasta de mídia do app, com suporte a Range para vídeo. Caminho fora da pasta é recusado.',
    params: [pathParam('relativePath', 'Caminho relativo dentro da pasta de mídia.')],
    auth: false
  }
];

export interface ApiCatalog {
  name: string;
  slug: string;
  version: string;
  api_base_url: string;
  endpoints: ApiEndpoint[];
  events: string[];
}

export const APP_SLUG = manifest.slug;
export const APP_NAME = manifest.name;
export const APP_VERSION = manifest.version;

export function apiCatalog(apiBaseUrl: string): ApiCatalog {
  return {
    name: APP_NAME,
    slug: APP_SLUG,
    version: APP_VERSION,
    api_base_url: apiBaseUrl,
    endpoints: API_ENDPOINTS,
    events: []
  };
}
