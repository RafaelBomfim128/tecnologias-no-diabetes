/**
 * @OnlyCurrentDoc
 * Pede acesso só a esta planilha, e não a todas as planilhas do Drive.
 */

/**
 * Tecnologias no Diabetes – automações da planilha
 *
 * O que este projeto faz:
 *  1. Publica o site quando alguém marca a caixa da aba "Publicar"
 *     (funciona no app do celular e no computador).
 *  2. Mostra o menu "Site > Publicar agora" no computador.
 *  3. Preenche sozinho a data e o ID nas abas Avisos, FAQ e Quiz.
 *
 * Segurança:
 *  - O token do GitHub fica só em Configurações do projeto > Propriedades do script,
 *    com o nome GITHUB_TOKEN. Nenhuma função devolve o token.
 *  - Este projeto não tem mais "app da Web". Não crie uma nova implantação:
 *    qualquer pessoa com o link de um app da Web consegue chamar as funções daqui.
 *
 * Configuração (uma vez só, feita pelo Rafael):
 *  1. No GitHub, crie um token "fine-grained" só para o repositório do site,
 *     com a permissão "Actions: Read and write".
 *  2. Cole o token na propriedade GITHUB_TOKEN (substitua o valor antigo).
 *  3. No topo do editor, escolha a função configurarPublicacao e clique em Executar.
 *     Na tela de permissões do Google, marque "Selecionar tudo".
 *     A função cria as abas "Publicar" e "Como usar" (se não existirem), liga a caixa
 *     e testa o token sem mostrar o valor.
 */

const REPO_ = 'RafaelBomfim128/tecnologias-no-diabetes';
const WORKFLOW_ = 'deploy.yml';
const BRANCH_ = 'main';
const SITE_URL_ = 'https://tecnologiasnodiabetes.com.br/';

const ABA_PUBLICAR_ = 'Publicar';
const ABA_COMO_USAR_ = 'Como usar';
const CAIXA_ = 'B4';
const SITUACAO_ = 'B5';
const QUANDO_ = 'B6';
const DETALHES_ = 'B7';

const PROP_ATIVA_ = 'PUBLICACAO_ATIVA';
const LIMITE_MINUTOS_ = 30;                  // depois disso, para de acompanhar
const ESPERA_MAXIMA_MS_ = 4.5 * 60 * 1000;   // margem para o limite de 6 min do Apps Script
const INTERVALO_MS_ = 15 * 1000;

const CORES_ = {
  pronto: '#FFFFFF',
  andamento: '#FEF7E0',
  ok: '#E6F4EA',
  erro: '#FCE8E6'
};

/* ------------------------------------------------------------------ */
/* Menu e gatilhos                                                     */
/* ------------------------------------------------------------------ */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Site')
    .addItem('Publicar agora', 'menuPublicar')
    .addToUi();
}

/** Menu "Site > Publicar agora" (roda com a conta de quem clicou). */
function menuPublicar() {
  // A tela de permissões do Google deixa desmarcar itens: pede de novo o que faltar
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  SpreadsheetApp.getActive().toast('Pedido enviado. Acompanhe na aba Publicar.', 'Site', 5);
  publicar_();
}

/** Gatilho instalável "Ao editar", criado por configurarPublicacao. Roda com a conta do Rafael. */
function aoMarcarPublicar(e) {
  if (!e || !e.range) return;
  const aba = e.range.getSheet();
  if (aba.getName() !== ABA_PUBLICAR_ || e.range.getA1Notation() !== CAIXA_) return;
  if (!e.range.isChecked()) return;
  publicar_();
}

/** Gatilho de tempo criado sozinho quando a publicação demora mais de 4 minutos. */
function continuarAcompanhamento() {
  apagarGatilhos_('continuarAcompanhamento');
  const ativa = lerAtiva_();
  if (!ativa) return;
  if (Date.now() - ativa.inicio > LIMITE_MINUTOS_ * 60 * 1000) {
    limparAtiva_();
    mostrarSituacao_('❌ Demorou mais que o normal. Avise o Rafael.', 'erro', ativa.url);
    return;
  }
  acompanhar_(ativa);
}

/** Rodar uma vez pelo editor (Rafael): monta as abas, liga a caixa e testa o token. */
function configurarPublicacao() {
  // A tela de permissões do Google deixa desmarcar itens: pede de novo o que faltar
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  montarAbaPublicar_();
  montarAbaComoUsar_();
  configurarAbaFAQ();
  protegerPlanilha(true);

  apagarGatilhos_('aoMarcarPublicar');
  ScriptApp.newTrigger('aoMarcarPublicar')
    .forSpreadsheet(SpreadsheetApp.getActive())
    .onEdit()
    .create();

  let mensagem;
  let tudoCerto = false;
  try {
    const r = github_('get', `/repos/${REPO_}/actions/workflows/${WORKFLOW_}`);
    if (r.codigo === 200) {
      tudoCerto = true;
      mensagem = 'Tudo certo: o token funciona e a caixa da aba Publicar está ligada.';
    } else if (r.codigo === 401) {
      mensagem = 'O token não vale (código 401). Gere outro e cole em GITHUB_TOKEN.';
    } else if (r.codigo === 403 || r.codigo === 404) {
      mensagem = `O token não enxerga o workflow (código ${r.codigo}). Confira se ele tem acesso a este repositório com "Actions: Read and write".`;
    } else {
      mensagem = `Resposta inesperada do GitHub (código ${r.codigo}).`;
    }
  } catch (erro) {
    mensagem = erro.message;
  }

  mostrarSituacao_(tudoCerto ? 'Pronto para publicar' : 'Configuração com problema: ' + mensagem, tudoCerto ? 'pronto' : 'erro');
  Logger.log(mensagem);
  return mensagem;
}

/** Prepara as colunas novas da aba FAQ (pode rodar de novo sem problema). */
function configurarAbaFAQ() {
  const planilha = SpreadsheetApp.getActive();
  const aba = planilha.getSheetByName('FAQ');
  if (!aba) throw new Error('Aba FAQ não encontrada.');

  const cabecalhos = ['Para quem quer entender mais (opcional)', 'Categorias', 'Assunto', 'Ver também (opcional)',
    'Palavras para busca (opcional)', 'Destaque', 'Situação', 'Atualizado em (automático)', 'Link da dúvida (automático)'];
  if (aba.getMaxColumns() < 12) aba.insertColumnsAfter(aba.getMaxColumns(), 12 - aba.getMaxColumns());
  aba.getRange(1, 4, 1, cabecalhos.length).setValues([cabecalhos]);
  aba.getRange('C1').copyTo(aba.getRange(1, 4, 1, cabecalhos.length), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);

  const linhas = aba.getMaxRows() - 1;
  const lista = valores => SpreadsheetApp.newDataValidation().requireValueInList(valores, true).setAllowInvalid(false).build();
  aba.getRange(2, 6, linhas, 1).setDataValidation(lista(ASSUNTOS_FAQ_));
  aba.getRange(2, 9, linhas, 1).insertCheckboxes();
  aba.getRange(2, 10, linhas, 1).setDataValidation(lista(['Rascunho', 'Publicada']));
  aba.getRange(2, 11, linhas, 1).setNumberFormat('dd/mm/yyyy');
  aba.getRange(2, 4, linhas, 9).setVerticalAlignment('top');
  aba.getRange(2, 4, linhas, 1).setWrap(true);

  [[4, 280], [5, 180], [6, 190], [7, 170], [8, 200], [9, 90], [10, 110], [11, 120], [12, 240]]
    .forEach(([coluna, largura]) => aba.setColumnWidth(coluna, largura));

  // Linha inteira em amarelo claro enquanto a pergunta for rascunho
  const regras = aba.getConditionalFormatRules();
  const jaTem = regras.some(r => {
    const c = r.getBooleanCondition();
    return c && c.getCriteriaValues().join('') === '=$J2="Rascunho"';
  });
  if (!jaTem) {
    regras.push(SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$J2="Rascunho"')
      .setBackground('#FEF7E0')
      .setRanges([aba.getRange(2, 1, linhas, 12)])
      .build());
    aba.setConditionalFormatRules(regras);
  }

  // Aviso (não bloqueia) na coluna K: o onEdit grava a data nela com a conta de quem edita.
  // As colunas L e M (gravadas só pelo site) ficam bloqueadas em protegerPlanilha().
  aba.getProtections(SpreadsheetApp.ProtectionType.RANGE)
    .filter(p => p.getDescription() === 'Colunas automáticas do FAQ')
    .forEach(p => p.remove());
  aba.getRange(2, 11, linhas, 1).protect().setDescription('Colunas automáticas do FAQ').setWarningOnly(true);

  atualizarComoUsarFAQ_();
  return 'Aba FAQ pronta.';
}

const ASSUNTOS_FAQ_ = ['Primeiros passos', 'Instalação e configuração', 'Mensagens de erro', 'Conexão e sinal', 'Alarmes',
  'Compartilhar e acompanhar', 'Celulares e relógios compatíveis', 'Calibração e leituras', 'Sobre o site'];

const LINHAS_COMO_USAR_FAQ_ = [
  ['secao', 'Dúvidas frequentes (aba FAQ)'],
  ['texto', 'Pergunta e Resposta: a resposta simples, que todo mundo entende. A primeira frase já deve responder.'],
  ['texto', 'Para organizar a resposta, comece a linha com "1." para um passo, com "- " para uma lista, com "Atenção:" para uma caixa amarela ou com "Dica:" para uma caixa verde. Linha em branco separa parágrafos. Escreva **assim** para negrito.'],
  ['texto', 'Print: numa linha separada, escreva Imagem: e o link da foto (do Drive, compartilhada como "Qualquer pessoa com o link"), seguido de uma legenda curta.'],
  ['texto', 'Para quem quer entender mais (opcional): a explicação técnica, que aparece fechada embaixo da resposta.'],
  ['texto', 'Categorias: o aparelho ou app (pode marcar mais de uma; a primeira define a cor da página e o grupo do WhatsApp sugerido). Assunto: escolha na lista.'],
  ['texto', 'Ver também (opcional): caminhos curtos de tutoriais ou downloads, separados por vírgula. Exemplo: inicio-xdrip, xdrip.'],
  ['texto', 'Palavras para busca (opcional): do jeito que as pessoas escrevem a dúvida. Exemplo: sem sinal, desconectou.'],
  ['texto', 'Destaque: as marcadas aparecem em "Mais procuradas".'],
  ['texto', 'Situação: "Rascunho" não aparece no site. Depois de revisar, mude para "Publicada". Uma dúvida nova pode entrar só com a pergunta, como Rascunho.'],
  ['texto', 'ID, Atualizado em e Link da dúvida são preenchidos sozinhos. Não mexa.'],
  ['nota', 'As respostas tratam só da tecnologia: nada de dose ou ajuste de insulina.'],
  ['secao', 'Avisos e Quiz'],
  ['texto', 'O ID (e a data, nos Avisos) é preenchido sozinho quando a linha fica completa. Não mexa nessas colunas.'],
  ['texto', 'As listas de Dificuldade e Categoria do Quiz ficam na aba Parametros.']
];

function formatarLinhaComoUsar_(celula, tipo) {
  celula.setWrap(true).setVerticalAlignment('middle').setFontSize(11).setFontWeight('normal').setFontColor(null).setBackground(null);
  if (tipo === 'titulo') celula.setFontSize(16).setFontWeight('bold');
  if (tipo === 'secao') celula.setFontWeight('bold').setFontSize(12).setBackground('#E8F0FE');
  if (tipo === 'nota') celula.setFontColor('#5F6368');
}

// Troca a seção antiga "FAQ, Avisos e Quiz" da aba Como usar pelas instruções novas do FAQ.
function atualizarComoUsarFAQ_() {
  const aba = SpreadsheetApp.getActive().getSheetByName(ABA_COMO_USAR_);
  if (!aba) return;
  const textos = aba.getRange(1, 1, aba.getLastRow(), 1).getValues().map(l => String(l[0]));
  if (textos.indexOf(LINHAS_COMO_USAR_FAQ_[0][1]) !== -1) return; // já atualizada
  const inicio = textos.indexOf('FAQ, Avisos e Quiz');
  if (inicio === -1) return;
  // a seção antiga tem 3 linhas (título + 2 textos)
  const antigas = 3;
  aba.insertRowsAfter(inicio + antigas, LINHAS_COMO_USAR_FAQ_.length - antigas);
  LINHAS_COMO_USAR_FAQ_.forEach((linha, i) => {
    const celula = aba.getRange(inicio + 1 + i, 1);
    celula.setValue(linha[1]);
    formatarLinhaComoUsar_(celula, linha[0]);
  });
}

/* ------------------------------------------------------------------ */
/* Publicação                                                          */
/* ------------------------------------------------------------------ */

function publicar_() {
  const aba = abaPublicar_();
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) {
    aba.getRange(CAIXA_).uncheck();
    return;
  }

  let ativa;
  try {
    aba.getRange(CAIXA_).uncheck();

    const anterior = lerAtiva_();
    if (anterior) {
      const exec = lerExecucao_(anterior.runId);
      if (exec.status !== 'completed') {
        mostrarSituacao_('⏳ Já tem uma publicação em andamento. Espere ela terminar.', 'andamento', anterior.url);
        return;
      }
      limparAtiva_();
    }

    mostrarSituacao_('⏳ Enviando o pedido…', 'andamento');
    aba.getRange(QUANDO_).setValue(new Date());
    SpreadsheetApp.flush();

    const run = dispararWorkflow_();
    if (!run) {
      mostrarSituacao_('Pedido enviado. Confira o site daqui a uns 5 minutos.', 'pronto', SITE_URL_, 'Abrir o site');
      return;
    }

    ativa = { runId: run.id, url: run.url, inicio: Date.now() };
    salvarAtiva_(ativa);
    mostrarSituacao_('⏳ Publicando… leva uns 3 minutos.', 'andamento', ativa.url);
    SpreadsheetApp.flush();
  } catch (erro) {
    limparAtiva_();
    mostrarSituacao_('❌ Não publicou: ' + erro.message, 'erro');
    return;
  } finally {
    trava.releaseLock();
  }

  acompanhar_(ativa);
}

/** Confere a execução no GitHub até terminar ou até chegar perto do limite de tempo. */
function acompanhar_(ativa) {
  const comeco = Date.now();
  while (Date.now() - comeco < ESPERA_MAXIMA_MS_) {
    const exec = lerExecucao_(ativa.runId);
    if (exec.status === 'completed') {
      limparAtiva_();
      if (exec.conclusao === 'success') {
        const hora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'HH:mm');
        mostrarSituacao_(`✅ Site atualizado às ${hora}`, 'ok', SITE_URL_, 'Abrir o site');
      } else if (exec.conclusao === 'cancelled') {
        mostrarSituacao_('❌ A publicação foi cancelada. Marque a caixa de novo.', 'erro', exec.url || ativa.url);
      } else {
        mostrarSituacao_('❌ Não publicou. Confira se a última mudança está certa e avise o Rafael.', 'erro', exec.url || ativa.url);
      }
      return;
    }
    Utilities.sleep(INTERVALO_MS_);
  }

  apagarGatilhos_('continuarAcompanhamento');
  ScriptApp.newTrigger('continuarAcompanhamento').timeBased().after(60 * 1000).create();
}

/* ------------------------------------------------------------------ */
/* GitHub                                                              */
/* ------------------------------------------------------------------ */

function github_(metodo, caminho, corpo) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('falta o token do GitHub (GITHUB_TOKEN). Avise o Rafael.');

  const opcoes = {
    method: metodo,
    muteHttpExceptions: true,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }
  };
  if (corpo) {
    opcoes.contentType = 'application/json';
    opcoes.payload = JSON.stringify(corpo);
  }

  const resposta = UrlFetchApp.fetch('https://api.github.com' + caminho, opcoes);
  const texto = resposta.getContentText();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { dados = null; }
  return { codigo: resposta.getResponseCode(), dados: dados };
}

/** Pede a publicação e devolve { id, url } da execução criada (ou null se não achar). */
function dispararWorkflow_() {
  const antes = Date.now();
  const r = github_('post', `/repos/${REPO_}/actions/workflows/${WORKFLOW_}/dispatches`, { ref: BRANCH_ });

  if (r.codigo === 401) throw new Error('o token do GitHub não vale mais. Avise o Rafael.');
  if (r.codigo === 403 || r.codigo === 404) throw new Error('o token do GitHub não tem permissão para publicar. Avise o Rafael.');
  if (r.codigo !== 204 && r.codigo !== 200) throw new Error(`o GitHub recusou o pedido (código ${r.codigo}).`);

  if (r.dados && r.dados.workflow_run_id) {
    return { id: r.dados.workflow_run_id, url: r.dados.html_url || null };
  }

  for (let tentativa = 0; tentativa < 8; tentativa++) {
    Utilities.sleep(tentativa === 0 ? 4000 : 5000);
    const lista = github_('get', `/repos/${REPO_}/actions/workflows/${WORKFLOW_}/runs?event=workflow_dispatch&branch=${BRANCH_}&per_page=5`);
    const runs = (lista.dados && lista.dados.workflow_runs) || [];
    const nova = runs.find(run => new Date(run.created_at).getTime() >= antes - 15000);
    if (nova) return { id: nova.id, url: nova.html_url };
  }
  return null;
}

function lerExecucao_(runId) {
  try {
    const r = github_('get', `/repos/${REPO_}/actions/runs/${runId}`);
    if (r.codigo !== 200 || !r.dados) return { status: 'desconhecido' };
    return { status: r.dados.status, conclusao: r.dados.conclusion, url: r.dados.html_url };
  } catch (erro) {
    return { status: 'desconhecido' };
  }
}

/* ------------------------------------------------------------------ */
/* Estado e planilha                                                   */
/* ------------------------------------------------------------------ */

function lerAtiva_() {
  const texto = PropertiesService.getScriptProperties().getProperty(PROP_ATIVA_);
  if (!texto) return null;
  try { return JSON.parse(texto); } catch (e) { return null; }
}

function salvarAtiva_(ativa) {
  PropertiesService.getScriptProperties().setProperty(PROP_ATIVA_, JSON.stringify(ativa));
}

function limparAtiva_() {
  PropertiesService.getScriptProperties().deleteProperty(PROP_ATIVA_);
}

function apagarGatilhos_(nomeDaFuncao) {
  ScriptApp.getProjectTriggers()
    .filter(gatilho => gatilho.getHandlerFunction() === nomeDaFuncao)
    .forEach(gatilho => ScriptApp.deleteTrigger(gatilho));
}

function abaPublicar_() {
  return SpreadsheetApp.getActive().getSheetByName(ABA_PUBLICAR_) || montarAbaPublicar_();
}

function mostrarSituacao_(texto, tipo, link, textoDoLink) {
  const aba = abaPublicar_();
  aba.getRange(SITUACAO_).setValue(texto).setBackground(CORES_[tipo] || CORES_.pronto);
  const detalhes = aba.getRange(DETALHES_);
  if (link) {
    const rotulo = textoDoLink || 'Ver detalhes no GitHub';
    detalhes.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(rotulo).setLinkUrl(link).build());
  } else {
    detalhes.clearContent();
  }
}

function montarAbaPublicar_() {
  const planilha = SpreadsheetApp.getActive();
  let aba = planilha.getSheetByName(ABA_PUBLICAR_);
  if (!aba) aba = planilha.insertSheet(ABA_PUBLICAR_, 0);

  aba.getRange('A1').setValue('Publicar o site').setFontSize(16).setFontWeight('bold');
  aba.getRange('A2:B2').merge().setWrap(true).setVerticalAlignment('top');
  aba.getRange('A2').setValue('Quando terminar as mudanças nas outras abas, marque a caixa abaixo. O site se atualiza sozinho em poucos minutos.');
  aba.getRange('A4:A7').setValues([['Publicar agora'], ['Situação'], ['Último pedido'], ['Detalhes']])
    .setFontWeight('bold').setVerticalAlignment('middle');
  aba.getRange(CAIXA_).insertCheckboxes().setFontSize(20).setHorizontalAlignment('left');
  aba.getRange('B5:B7').setWrap(true).setVerticalAlignment('middle');
  aba.getRange(QUANDO_).setNumberFormat('dd/mm/yyyy hh:mm');
  if (!aba.getRange(SITUACAO_).getValue()) aba.getRange(SITUACAO_).setValue('Pronto para publicar');
  aba.getRange('A9:B9').merge().setWrap(true).setFontColor('#5F6368');
  aba.getRange('A9').setValue('A caixa desmarca sozinha. Se aparecer ❌, chame o Rafael.');

  aba.setColumnWidth(1, 130);
  aba.setColumnWidth(2, 230);
  aba.setRowHeight(2, 64);
  aba.setRowHeight(4, 40);
  aba.setRowHeight(5, 48);
  aba.setHiddenGridlines(true);
  if (aba.getMaxColumns() > 2) aba.deleteColumns(3, aba.getMaxColumns() - 2);
  // linhas 11 em diante: avisos da última publicação, escritos pelo build
  if (aba.getMaxRows() > 45) aba.deleteRows(46, aba.getMaxRows() - 45);

  // Aviso (não bloqueia) para quem tentar mudar os textos fixos
  aba.getProtections(SpreadsheetApp.ProtectionType.RANGE)
    .filter(p => p.getDescription() === 'Textos da aba Publicar')
    .forEach(p => p.remove());
  // Os textos fixos e os avisos ficam bloqueados em protegerPlanilha(); B5:B7 só avisa,
  // porque o menu "Publicar agora" grava ali com a conta de quem clica.
  aba.getRange('B5:B7').protect().setDescription('Textos da aba Publicar').setWarningOnly(true);

  return aba;
}

// Bloqueia o que os administradores não devem editar. Só o dono da planilha (e a conta de
// serviço do site, onde ela grava) continua podendo mudar. Pode rodar de novo quando quiser:
// apaga as proteções que criou e cria de novo.
const PROTECAO_ = 'Bloqueado: só o Rafael edita';

function protegerPlanilha(silencioso) {
  const planilha = SpreadsheetApp.getActive();
  const contaDoSite = planilha.getEditors().map(u => u.getEmail()).filter(e => /gserviceaccount\.com$/.test(e));

  planilha.getSheets().forEach(aba => {
    aba.getProtections(SpreadsheetApp.ProtectionType.RANGE)
      .concat(aba.getProtections(SpreadsheetApp.ProtectionType.SHEET))
      .filter(p => p.getDescription() === PROTECAO_)
      .forEach(p => p.remove());
  });

  const bloquear = (protecao, siteGrava) => {
    protecao.setDescription(PROTECAO_);
    // o dono da planilha (quem roda isto) não sai da lista: continua editando
    protecao.removeEditors(protecao.getEditors());
    if (protecao.canDomainEdit()) protecao.setDomainEdit(false);
    if (siteGrava && contaDoSite.length) protecao.addEditors(contaDoSite);
  };
  const faixa = (nomeDaAba, a1, siteGrava) => {
    const aba = planilha.getSheetByName(nomeDaAba);
    if (aba) bloquear(aba.getRange(a1).protect(), siteGrava);
  };

  // Aba inteira: Como usar
  const comoUsar = planilha.getSheetByName(ABA_COMO_USAR_);
  if (comoUsar) bloquear(comoUsar.protect(), false);

  // Publicar: textos fixos e avisos da última publicação (a caixa B4 e a situação B5:B7 ficam livres)
  const publicar = planilha.getSheetByName(ABA_PUBLICAR_);
  if (publicar && publicar.getMaxRows() < 45) publicar.insertRowsAfter(publicar.getMaxRows(), 45 - publicar.getMaxRows());
  faixa(ABA_PUBLICAR_, 'A1:B2', false);
  faixa(ABA_PUBLICAR_, 'A4:A9', false);
  faixa(ABA_PUBLICAR_, 'A11:B45', true);

  // Colunas que só o site preenche
  faixa('Downloads', 'E2:E', true);   // Novo link
  faixa('Tutoriais', 'F2:F', true);   // Novo link
  faixa('FAQ', 'L2:M', true);         // Link da dúvida e votos do "Isso ajudou?"

  if (!silencioso) {
    try {
      SpreadsheetApp.getUi().alert('Pronto: textos fixos e colunas automáticas bloqueados para os outros administradores. Você continua podendo editar tudo.');
    } catch (e) { /* rodou fora da planilha: sem janela */ }
  }
}

function montarAbaComoUsar_() {
  const planilha = SpreadsheetApp.getActive();
  if (planilha.getSheetByName(ABA_COMO_USAR_)) return; // já existe: não sobrescreve as edições
  const aba = planilha.insertSheet(ABA_COMO_USAR_, 1);

  const linhas = [
    ['titulo', 'Como usar esta planilha'],
    ['nota', 'Tudo o que está nesta planilha aparece no site tecnologiasnodiabetes.com.br depois que alguém publica.'],
    ['secao', 'Publicar as mudanças'],
    ['texto', '1. Faça as mudanças nas abas (Downloads, Tutoriais, Categorias, FAQ, Avisos, Quiz).'],
    ['texto', '2. Abra a aba Publicar e marque a caixa "Publicar agora".'],
    ['texto', '3. Espere uns 3 minutos. A aba mostra ✅ quando o site estiver atualizado.'],
    ['nota', 'Funciona no celular (pelo app Planilhas Google, veja abaixo) e no computador. Se aparecer ❌, chame o Rafael.'],
    ['secao', 'No celular'],
    ['texto', '1. Instale o app Planilhas Google (Play Store ou App Store) e entre com a conta Google que tem acesso a esta planilha.'],
    ['texto', '2. Abra o link da planilha pelo app. No navegador do celular, a planilha abre só para leitura: não dá para editar nem publicar.'],
    ['texto', '3. Android: se o link abrir no Chrome, abra as Configurações do celular › Apps › Planilhas › Abrir por padrão e ative "Abrir links compatíveis". Depois toque no link de novo.'],
    ['nota', 'Pediu login? Entre com a conta Google que tem acesso. Se não tiver acesso, peça ao Rafael.'],
    ['secao', 'Downloads (apps para baixar)'],
    ['texto', 'Título: o nome do app, como aparece no site.'],
    ['texto', 'Caminho curto: o final do link curto. Exemplo: xdrip vira tecnologiasnodiabetes.com.br/xdrip. Use só letras minúsculas, números e hífen. Não mude depois de divulgar o link.'],
    ['texto', 'Link completo: o link de download de verdade.'],
    ['texto', 'Descrição: um texto curto explicando o app.'],
    ['texto', 'Novo link: o site preenche sozinho. Não mexa.'],
    ['texto', 'Categorias (opcional): escolha na lista. Pode marcar mais de uma. Se ficar vazio, o site escolhe pelo nome do app.'],
    ['secao', 'Tutoriais (vídeos)'],
    ['texto', 'Título: o nome do vídeo no site.'],
    ['texto', 'Caminho curto: igual ao dos Downloads.'],
    ['texto', 'Link completo: o link do vídeo (YouTube).'],
    ['texto', 'Categoria: escolha na lista. Pode marcar mais de uma; o vídeo aparece em cada categoria marcada.'],
    ['texto', 'Descrição (opcional): um resumo do vídeo.'],
    ['texto', 'Novo link: o site preenche sozinho. Não mexa.'],
    ['secao', 'Categorias (as capas do site)'],
    ['texto', 'Cada linha é uma categoria do site. A ordem das linhas é a ordem em que elas aparecem.'],
    ['texto', 'Nome: é o que aparece nas listas de Tutoriais e Downloads. Se mudar um nome aqui, mude também nos tutoriais e downloads que usam essa categoria.'],
    ['texto', 'Título na página (opcional): como o nome aparece no site.'],
    ['texto', 'Grupo: em qual bloco do site a categoria fica. Escolha na lista.'],
    ['texto', 'Descrição: uma frase curta sobre a categoria.'],
    ['texto', 'Cor da capa: escreva uma destas cores: azul, azul escuro, azul marinho, azul claro, verde, verde água, verde limão, amarelo, laranja, vermelho, roxo, rosa, cinza ou cinza claro. Também vale um código como #1463D6.'],
    ['texto', 'Imagem (opcional): o link de uma foto. Se for do Google Drive, compartilhe a foto como "Qualquer pessoa com o link". Se ficar vazio, continua a imagem atual.'],
    ['texto', 'Palavras para busca (opcional): palavras separadas por vírgula que ajudam a achar a categoria na busca do site.'],
    ['texto', 'Categoria nova: escreva uma linha nova no fim. Ela já aparece nas listas de Tutoriais e Downloads.'],
    ...LINHAS_COMO_USAR_FAQ_,
    ['secao', 'Cuidados'],
    ['texto', 'Não apague, não mude a ordem e não insira colunas: o site lê cada coluna pela posição.'],
    ['texto', 'Não mude o nome das abas.'],
    ['nota', 'Na dúvida, chame o Rafael.']
  ];

  aba.getRange(1, 1, linhas.length, 1).setValues(linhas.map(l => [l[1]]))
    .setWrap(true).setVerticalAlignment('middle').setFontSize(11);
  linhas.forEach((linha, i) => {
    const celula = aba.getRange(i + 1, 1);
    if (linha[0] === 'titulo') celula.setFontSize(16).setFontWeight('bold');
    if (linha[0] === 'secao') celula.setFontWeight('bold').setFontSize(12).setBackground('#E8F0FE');
    if (linha[0] === 'nota') celula.setFontColor('#5F6368');
  });

  aba.setColumnWidth(1, 340);
  aba.setHiddenGridlines(true);
  if (aba.getMaxColumns() > 1) aba.deleteColumns(2, aba.getMaxColumns() - 1);
  if (aba.getMaxRows() > linhas.length + 2) aba.deleteRows(linhas.length + 3, aba.getMaxRows() - linhas.length - 2);
}

/* ------------------------------------------------------------------ */
/* Preenchimento automático (gatilho simples, igual ao de antes)       */
/* ------------------------------------------------------------------ */

function onEdit(e) {
  var sheet = e.source.getActiveSheet();
  var range = e.range;

  // Aba "Avisos": colunas A, B ou C
  if (sheet.getName() === "Avisos" && range.getRow() >= 1 && (range.getColumn() == 1 || range.getColumn() == 2 || range.getColumn() == 3)) {
    var row = range.getRow();
    var titleCell = sheet.getRange(row, 1);
    var contentCell = sheet.getRange(row, 2);
    var dateCell = sheet.getRange(row, 3); // Coluna C
    var idCell = sheet.getRange(row, 4); // Coluna D

    // Preenche a data atual na coluna C se as colunas A e B estiverem preenchidas
    if (titleCell.getValue() && contentCell.getValue() && !dateCell.getValue()) {
      dateCell.setValue(new Date());
    }

    // Se as colunas A, B e C estiverem preenchidas, adiciona um UUID na coluna D se estiver vazia
    if (titleCell.getValue() && contentCell.getValue() && dateCell.getValue() && !idCell.getValue()) {
      idCell.setValue(generateUUID());
    }

  // Aba "FAQ": cada linha editada (vale também para colar várias linhas)
  } else if (sheet.getName() === "FAQ" && range.getLastRow() >= 2) {
    atualizarLinhasFAQ_(sheet, range);

  // Aba "Quiz": colunas A a I
  } else if (sheet.getName() === "Quiz" && range.getRow() >= 1 && range.getColumn() >= 1 && range.getColumn() <= 9) {
    var row = range.getRow();
    var values = sheet.getRange(row, 1, 1, 10).getValues()[0];
    var idCell = sheet.getRange(row, 10); // Coluna J

    // Se as colunas A a I estiverem preenchidas, adiciona um UUID na coluna J se estiver vazia
    if (values.slice(0, 9).every(Boolean) && !values[9]) {
      idCell.setValue(generateUUID());
    }
  }
}

// FAQ: o ID só é criado fora de "Rascunho" (o site antigo publica qualquer linha com ID)
// e a coluna K guarda a data da última mudança na pergunta, na resposta ou na explicação.
function atualizarLinhasFAQ_(sheet, range) {
  var primeira = Math.max(range.getRow(), 2);
  var ultima = range.getLastRow();
  var colIni = range.getColumn();
  var colFim = range.getLastColumn();
  var mudouTexto = [1, 2, 4].some(function (c) { return c >= colIni && c <= colFim; });
  var valores = sheet.getRange(primeira, 1, ultima - primeira + 1, 10).getValues();
  valores.forEach(function (linha, i) {
    var row = primeira + i;
    var rascunho = String(linha[9] || '').trim().toLowerCase() === 'rascunho';
    if (linha[0] && linha[1] && !linha[2] && !rascunho) {
      sheet.getRange(row, 3).setValue(generateUUID());
    }
    if (mudouTexto && linha[0]) {
      sheet.getRange(row, 11).setValue(new Date());
    }
  });
}

function generateUUID() {
  const chars = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.split('');
  for (let i = 0, len = chars.length; i < len; i++) {
    switch (chars[i]) {
      case 'x':
        chars[i] = (Math.random() * 16 | 0).toString(16);
        break;
      case 'y':
        chars[i] = (Math.random() * 16 & 0x3 | 0x8).toString(16);
        break;
    }
  }
  return chars.join('');
}
