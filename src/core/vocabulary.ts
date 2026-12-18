/**
 * Vocabulário canônico do NoteOn. Toda string de interface sai daqui: NoteOn,
 * Módulo, Item, Subitem, Estilo, Descrição, Mídia.
 *
 * O vocabulário vincula texto de interface e substantivos do domínio na conversa;
 * identificadores, rotas e caminhos seguem `source-code-language-convention.md`
 * e por isso continuam em inglês.
 */

/**
 * Vocabulário de outro domínio que não pode voltar à interface (AC-noteon-27).
 * O teste de varredura procura por estes termos no texto de tela.
 */
export const FORBIDDEN_TERMS = [
  'clave',
  'pauta',
  'bloco',
  'ponto',
  'resgate',
  'palco',
  'bancada',
  'acervo',
  'ao ar'
] as const;

export const VOCABULARY = {
  appName: 'NoteOn',
  noteon: 'NoteOn',
  noteonPlural: 'NoteOns',
  outline: 'Estrutura',
  check: 'Check',
  workspace: 'workspace',
  workspacePlural: 'workspaces',
  /** O conjunto de nomes dos três níveis. "Esquema" não se lê em interface. */
  levelScheme: 'vocabulário',
  levelSchemePlural: 'vocabulários',
  module: 'Módulo',
  item: 'Item',
  subitem: 'Subitem',
  style: 'Estilo',
  description: 'Descrição',
  media: 'Mídia',
  cover: 'Capa'
} as const;

/**
 * Nome de cada nível, indexado pela profundidade da linha (0, 1, 2).
 *
 * É o **padrão** do produto, não mais a única resposta: cada NoteOn escolhe o
 * vocabulário dele, e o banco nasce com este como primeiro. Aqui ele continua
 * valendo para o estado em que a tela ainda não recebeu os vocabulários do
 * servidor — esqueleto de carregamento e primeiro render.
 */
export const LEVEL_NAMES = [VOCABULARY.module, VOCABULARY.item, VOCABULARY.subitem] as const;

export const COPY = {
  nav: {
    noteons: 'Seus NoteOns',
    back: '← Voltar',
    backToNoteons: '← Todos os NoteOns'
  },
  noteons: {
    eyebrow: 'Seus cursos',
    heading: 'NoteOns',
    create: 'Criar NoteOn',
    createFirst: 'Criar o primeiro NoteOn',
    open: 'Abrir',
    rename: 'Renomear',
    remove: 'Apagar',
    emptyTitle: 'Nenhum NoteOn ainda',
    emptyBody:
      'Um NoteOn guarda a estrutura de um curso: os módulos na ordem em que você ensina, os itens dentro de cada módulo e os subitens dentro de cada item. Crie o primeiro para começar a montar.',
    formTitleCreate: 'Criar NoteOn',
    formTitleRename: 'Renomear NoteOn',
    fieldTitle: 'Nome do NoteOn',
    fieldTitlePlaceholder: 'Ex.: Curso de React do zero',
    fieldCover: 'Capa (opcional)',
    fieldCoverPlaceholder: 'Arquivo da pasta de mídia ou URL https://',
    chooseCover: 'escolher capa',
    uploadingCover: 'copiando…',
    clearCover: 'tirar a capa',
    coverAlt: (title: string) => `Capa de ${title}`,
    noCover: 'sem capa',
    lineCount: (total: number) => `${total} linha${total === 1 ? '' : 's'}`,
    deleteTitle: (title: string) => `Apagar o NoteOn "${title}"?`,
    deleteConsequence: (total: number) =>
      total
        ? `A estrutura inteira vai junto: ${total} linha${total === 1 ? '' : 's'} com descrições e mídias. Esta ação não pode ser desfeita.`
        : 'Este NoteOn ainda não tem nenhuma linha. Esta ação não pode ser desfeita.',
    deleteConfirm: 'Apagar NoteOn',
    created: 'NoteOn criado. Comece pela primeira linha',
    renamed: 'NoteOn renomeado',
    deleted: 'NoteOn apagado',
    notFoundTitle: 'Este NoteOn não existe mais',
    notFoundBody:
      'O endereço aponta para um NoteOn que foi apagado ou que nunca existiu. Volte para a lista e abra outro.'
  },
  workspaces: {
    /** A barra é a divisão do catálogo; o rótulo do grupo diz isso ao leitor de tela. */
    barLabel: 'Workspaces do catálogo',
    tab: (title: string, total: number) =>
      `${title}, ${total} NoteOn${total === 1 ? '' : 's'}`,
    tabTitle: 'Ver os NoteOns deste workspace',

    create: '+ workspace',
    createTitle: 'Criar um workspace novo para separar seus cursos',
    formTitleCreate: 'Criar workspace',
    formTitleEdit: 'Editar workspace',
    fieldTitle: 'Nome do workspace',
    fieldTitlePlaceholder: 'Ex.: Cursos de IA',
    fieldDescription: 'O que este workspace guarda (opcional)',
    fieldDescriptionPlaceholder: 'Ex.: Tudo o que eu gravo sobre IA aplicada',
    formCreate: 'Criar workspace',
    formSave: 'Gravar workspace',

    edit: 'editar',
    editTitle: 'Trocar o nome e a descrição deste workspace',
    /** Sem descrição a linha não fica em branco: ela convida a escrever uma. */
    noDescription: 'Este workspace ainda não diz o que guarda. Edite-o para escrever.',

    remove: 'apagar',
    /** O `title` do botão discreto; o modal continua nomeando o workspace. */
    removeTitleShort: 'Apagar este workspace',
    /**
     * Só workspace vazio é apagável, então o botão desabilitado precisa dizer
     * o que falta — um botão morto sem motivo é o que faz o autor achar que o
     * app quebrou.
     */
    removeBlocked: (total: number) =>
      `Mova ou apague ${total === 1 ? 'o NoteOn' : `os ${total} NoteOns`} deste workspace antes de apagá-lo`,
    removeLastTitle: 'Este é o único workspace',
    removeTitle: (title: string) => `Apagar o workspace "${title}"?`,
    removeConsequence:
      'Ele está vazio, então nenhum NoteOn vai junto. Esta ação não pode ser desfeita.',
    removeConfirm: 'Apagar workspace',

    picker: (title: string) => `Workspace do NoteOn "${title}"`,
    pickerTitle: 'Mover este NoteOn para outro workspace',

    created: 'Workspace criado',
    saved: 'Workspace gravado',
    deleted: 'Workspace apagado',
    moved: (title: string) => `NoteOn movido para "${title}"`,

    emptyTitle: 'Nenhum NoteOn neste workspace',
    emptyBody:
      'Este workspace ainda está vazio. Crie um NoteOn aqui, ou mova um de outro workspace pelo seletor da linha.'
  },
  highlight: {
    /** Nome de cada nível na tela. O normal é a ausência de destaque. */
    levelNames: ['Sem destaque', 'Destaque', 'Super destaque'] as const,
    picker: (title: string) => `Destaque do NoteOn "${title}"`,
    pickerTitle: 'Destacar este NoteOn e levá-lo para o topo da lista',
    badge: (label: string) => `Destaque: ${label}`,

    configure: 'Níveis de destaque',
    configureTitle: 'Escolher o nome e a cor de cada nível de destaque',
    tiersFormTitle: 'Níveis de destaque',
    tiersFormBody:
      'O nome e a cor valem para todos os NoteOns daquele nível. Um NoteOn com rótulo próprio continua mostrando o dele.',
    tierLabelField: (level: string) => `Nome do nível ${level}`,
    tierLabelPlaceholder: 'Ex.: Lançando agora',
    tierColorField: (level: string) => `Cor do nível ${level}`,
    colorNames: {
      gold: 'Âmbar',
      green: 'Verde',
      sky: 'Azul',
      lilac: 'Lilás',
      smoke: 'Cinza'
    },
    save: 'Gravar níveis',

    ownLabel: 'rótulo próprio',
    ownLabelTitle: 'Dar a este NoteOn um rótulo diferente do padrão do nível',
    ownLabelFormTitle: (title: string) => `Rótulo de "${title}"`,
    ownLabelFormBody:
      'Este texto aparece só neste NoteOn e vence o padrão do nível. Deixe em branco para voltar ao padrão.',
    ownLabelField: 'Rótulo deste NoteOn',
    ownLabelPlaceholder: 'Ex.: Lança em março',
    ownLabelSave: 'Gravar rótulo',
    ownLabelDelete: 'apagar rótulo',
    ownLabelDeleteTitle: (title: string) => `Apagar o rótulo próprio de "${title}"?`,
    ownLabelDeleteConsequence:
      'O NoteOn volta a mostrar o rótulo padrão do nível. Tirar o destaque guarda o texto; apagar não. Esta ação não pode ser desfeita.',
    ownLabelDeleteConfirm: 'Apagar rótulo',
    tiersSaved: 'Níveis de destaque gravados',
    ownLabelSaved: 'Rótulo gravado'
  },
  outline: {
    emptyTitle: 'Estrutura em branco',
    /**
     * O texto fala o vocabulário **deste** NoteOn. Fixar `Módulo` aqui faria a
     * tela vazia de um livro explicar a estrutura com a palavra de um curso.
     */
    emptyBody: (levels: readonly string[]) =>
      `A estrutura é uma lista só, de cima para baixo: cada ${levels[0]} é uma parte do conteúdo, cada ${levels[1]} está dentro dele e cada ${levels[2]} é um detalhe do ${levels[1]}. Escreva o primeiro ${levels[0]} para começar.`,
    createFirst: (level: string) => `Escrever o primeiro ${level}`,
    addLine: 'nova linha',
    addBelow: (level: string, line: string) => `Escrever um ${level} abaixo do ${level} ${line}`,
    addBelowTitle: 'Escrever uma linha logo abaixo desta, no mesmo nível (Enter)',
    linePlaceholder: (level: string) => `O que este ${level} ensina`,
    /** Dica do campo de título: monta a estrutura sem tirar a mão do teclado. */
    lineKeys: 'Enter escreve a próxima linha · Alt+→ avança o nível · Alt+← recua · Esc sai do campo',
    indent: (level: string, line: string) => `Avançar um nível o ${level} ${line}`,
    indentTitle: 'Avançar um nível, levando o que está embaixo junto (Alt+→)',
    outdent: (level: string, line: string) => `Recuar um nível o ${level} ${line}`,
    outdentTitle: 'Recuar um nível, levando o que está embaixo junto (Alt+←)',
    moveUp: (level: string, line: string) => `Subir o ${level} ${line}`,
    moveDown: (level: string, line: string) => `Descer o ${level} ${line}`,
    remove: (level: string, line: string) => `Remover o ${level} ${line}`,
    removeTitle: (level: string, title: string) =>
      title ? `Remover o ${level} "${title}"?` : `Remover este ${level}?`,
    removeConsequence: (descendants: number) =>
      descendants
        ? `Vão junto ${descendants} linha${descendants === 1 ? '' : 's'} abaixo dela, com descrições e mídias. Esta ação não pode ser desfeita.`
        : 'Esta ação não pode ser desfeita.',
    removeConfirm: 'Remover',
    addDescription: (level: string, line: string) => `Escrever a descrição do ${level} ${line}`,
    addDescriptionTitle: 'Escrever a descrição desta linha',
    showDescription: 'mostrar descrição',
    hideDescription: 'esconder descrição',
    editDescriptionLabel: 'editar descrição',
    editDescription: (level: string, line: string) => `Editar a descrição do ${level} ${line}`,
    editDescriptionTitle: 'Abrir o campo para escrever (duplo clique no texto)',
    deleteDescriptionLabel: 'apagar descrição',
    deleteDescription: (level: string, line: string) => `Apagar a descrição do ${level} ${line}`,
    descriptionPlaceholder: (level: string) => `O que este ${level} explica em detalhe`,
    descriptionField: (level: string, line: string) => `Descrição do ${level} ${line}`,
    deleteDescriptionTitle: (level: string, line: string) =>
      `Apagar a descrição do ${level} ${line}?`,
    deleteDescriptionConsequence:
      'O texto da descrição é apagado. Esconder a descrição guarda o texto; apagar não. Esta ação não pode ser desfeita.',
    deleteDescriptionConfirm: 'Apagar descrição',
    addMedia: (level: string, line: string) => `Prender um link de mídia ao ${level} ${line}`,
    addMediaTitle: 'Prender um link de mídia a esta linha',
    openMedia: (level: string, line: string) => `Abrir a mídia do ${level} ${line}`,
    openMediaTitle: 'Assistir sem sair da estrutura',
    /** Fica na linha enquanto houver link: é ele que diz que a linha tem mídia. */
    watchMedia: 'assistir mídia',
    mediaField: (level: string, line: string) => `Link de mídia do ${level} ${line}`,
    mediaPlaceholder: 'Link do YouTube, URL https:// ou arquivo da pasta de mídia',
    openExternal: 'Abrir em nova janela',
    mediaUnknown: (line: string) => `A mídia de "${line}" não tem uma origem que dê para abrir.`,
    mediaBlocked: (line: string) =>
      `A mídia de "${line}" não abriu aqui dentro. Use "Abrir em nova janela" para assistir fora.`,
    stylePicker: (level: string, line: string) => `Estilo do ${level} ${line}`,
    styleNames: {
      h1: 'Título 1',
      h2: 'Título 2',
      h3: 'Título 3',
      text: 'Texto',
      bold: 'Texto em negrito'
    },
    saving: 'gravando…',
    saved: 'gravado',
    notSaved: 'não gravado',
    saveStructureAction: 'gravar a estrutura',
    /** Nomeia a linha: o aviso fica na tela, e o autor pode já estar longe dela. */
    saveLinesAction: (titles: string[]) => {
      if (titles.length !== 1) return `gravar ${titles.length} linhas`;
      const title = titles[0].trim();
      if (!title) return 'gravar uma linha sem título';
      return `gravar a linha “${title.length > 60 ? `${title.slice(0, 60)}…` : title}”`;
    },
    limitReached: (max: number) =>
      `Este NoteOn chegou às ${max} linhas. Quebre o curso em dois NoteOns.`
  },
  /**
   * Vocabulário dos níveis: como **este** NoteOn chama o nível 0, o 1 e o 2.
   *
   * A palavra do produto é **vocabulário**, e não "esquema" nem "conjunto": o
   * autor não está configurando um modelo de dados, está escolhendo como o
   * material dele se chama.
   */
  levels: {
    /** Nome acessível da etiqueta que abre o popover, na própria linha. */
    picker: (level: string) => `Vocabulário dos níveis: ${level}. Trocar`,
    pickerTitle: 'Trocar como este NoteOn chama os níveis da estrutura',
    /** A lista dentro do popover; o rótulo do grupo diz o que ela oferece. */
    listLabel: 'Vocabulários dos níveis',
    /** Como um vocabulário se lê numa linha do popover: os três nomes. */
    option: (levels: readonly string[]) => levels.join(' · '),
    current: 'em uso neste NoteOn',
    manage: 'Gerenciar nomes…',
    manageTitle: 'Criar, renomear e apagar vocabulários',

    formTitle: 'Vocabulários dos níveis',
    formBody:
      'Cada vocabulário nomeia os três níveis da estrutura de uma vez. Renomear alcança todo NoteOn que o usa — o NoteOn guarda o vocabulário, nunca uma cópia do texto.',
    /** O nível é contado de 1 na tela: "Nível 0" não se lê em interface. */
    nameField: (position: number, names: readonly string[]) =>
      `Nome do nível ${position} do vocabulário ${names.join(' · ')}`,
    namePlaceholder: (position: number) => `Nível ${position}`,
    /**
     * O rótulo visível é curto porque a ação é de **uma** linha e ela repete em
     * todas; o nome acessível é que diz qual vocabulário está sendo gravado, já
     * que "gravar" seis vezes seguidas não distingue nada no leitor de tela.
     */
    save: 'gravar',
    saveField: (names: readonly string[]) => `Gravar o vocabulário ${names.join(' · ')}`,
    removeField: (names: readonly string[]) => `Apagar o vocabulário ${names.join(' · ')}`,

    create: '+ vocabulário',
    createTitle: 'Criar um vocabulário novo para outro tipo de material',
    /** O que a linha nova propõe: nomes neutros, para o autor sobrescrever. */
    createNames: ['Parte', 'Seção', 'Nota'] as readonly string[],

    remove: 'apagar',
    removeTitleShort: 'Apagar este vocabulário',
    /**
     * Só vocabulário sem uso é apagável, então o botão desabilitado precisa
     * dizer o que falta — um botão morto sem motivo é o que faz o autor achar
     * que o app quebrou.
     */
    removeBlocked: (total: number) =>
      `${total === 1 ? 'Um NoteOn usa' : `${total} NoteOns usam`} este vocabulário. Troque o vocabulário ${total === 1 ? 'dele' : 'deles'} antes de apagá-lo`,
    removeLastTitle: 'Este é o único vocabulário',
    removeTitle: (names: readonly string[]) => `Apagar o vocabulário "${names.join(' · ')}"?`,
    removeConsequence:
      'Nenhum NoteOn o usa, então nenhuma estrutura muda. Esta ação não pode ser desfeita.',
    removeConfirm: 'Apagar vocabulário',

    /** Ações nomeadas na faixa de erro, no infinitivo, como as da estrutura. */
    pickAction: 'trocar o vocabulário deste NoteOn',
    saveAction: 'gravar os vocabulários',
    removeAction: 'apagar este vocabulário'
  },
  /**
   * Modo Check: a segunda leitura da mesma estrutura. **Check** é a palavra do
   * autor e entra como está; **Estrutura** é o modo de hoje, e os dois nomeiam
   * leituras da mesma lista, então precisam ler como par.
   */
  check: {
    modeGroup: 'Modo de leitura deste NoteOn',
    outlineMode: VOCABULARY.outline,
    checkMode: VOCABULARY.check,
    outlineModeTitle: 'Escrever e organizar a estrutura do curso',
    checkModeTitle: 'Acompanhar o que já foi feito, sem editar a estrutura',
    /** Nome acessível da caixa: nível, número e título da linha (AC-check-20). */
    box: (level: string, line: string, title: string) =>
      title ? `Marcar o ${level} ${line}: ${title}` : `Marcar o ${level} ${line}`,
    emptyTitle: 'Nada para acompanhar ainda',
    emptyBody: (level: string) =>
      `Este NoteOn não tem nenhuma linha, então não há o que marcar. Volte ao modo Estrutura e escreva o primeiro ${level}.`,
    emptyAction: 'Ir para o modo Estrutura',
    /** Ações nomeadas na faixa de erro, no infinitivo, como as da estrutura. */
    saveAction: 'gravar a marcação desta linha',
    modeAction: 'trocar o modo deste NoteOn',
    progress: (done: number, total: number) => `${done} de ${total} marcadas`,

    /**
     * Só a direção destrutiva confirma: desmarcar apaga qual linha estava
     * marcada, e marcar de novo não devolve esse recorte (RULE-check-07).
     */
    uncheckTitle: (level: string, title: string) =>
      title ? `Desmarcar o ${level} "${title}"?` : `Desmarcar este ${level}?`,
    uncheckConsequence: (marked: number, total: number) =>
      `Vão junto ${marked} linhas marcadas abaixo dele. Marcar de novo marca todas as ${total} linhas abaixo, não só estas ${marked}. Esta ação não pode ser desfeita.`,
    uncheckConfirm: 'Desmarcar'
  },
  common: {
    cancel: 'Cancelar',
    close: 'Fechar',
    loading: 'Carregando'
  },
  errors: {
    keepTyped: 'O que você digitou continua no formulário: corrija e envie de novo.',
    backendDown:
      'O NoteOn não conseguiu falar com o próprio servidor. Verifique se o app continua rodando no Play e tente de novo.'
  }
} as const;
