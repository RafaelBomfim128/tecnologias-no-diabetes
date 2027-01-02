# A planilha

Todo o conteúdo do site vem da planilha do Google "Tecnologias no Diabetes - Links". Os admins editam ali e publicam pela aba Publicar; o código só lê, organiza e grava algumas colunas automáticas.

## Acesso

- Acesso geral **"Restrito"** (desde 28/11/2026): só quem foi convidado. Editores: o Rafael (dono), os admins e a conta de serviço do build.
- No celular, só pelo app **Planilhas Google**. No navegador do celular a planilha abre só para leitura.
- A consulta `gviz` sem login não funciona (a planilha não é pública). O código usa a Sheets API com a conta de serviço.
- O build lê cada aba **pelo nome** e as colunas **pela posição**. Renomear uma aba ou mudar a ordem das colunas quebra o site.

## Abas

### Publicar

| Célula | Conteúdo |
| --- | --- |
| A1, A2 | Título e explicação |
| B4 | Caixa "Publicar agora": marcar dispara o `deploy.yml` (gatilho instalável `aoMarcarPublicar`); desmarca sozinha |
| B5 | Situação: ⏳ publicando, ✅ publicado, ❌ erro |
| B6 | Data e hora do último pedido |
| B7 | Link para a execução no GitHub |
| A9 | Nota ("A caixa desmarca sozinha. Se aparecer ❌, chame o Rafael.") |
| A11 em diante | "Avisos da última publicação": escritos pelo build (até 30 linhas; A e B juntas em cada linha) |

A publicação usa o código do `main` no GitHub, não a cópia local de ninguém.

### Como usar

Guia curto para admins leigos: publicar, o que vai em cada aba, cuidados e o passo a passo do celular. Criada pelo `configurarPublicacao` e nunca sobrescrita depois (só a parte do FAQ é atualizada pelo script). Bloqueada para os outros admins.

### Downloads (apps para baixar)

| Coluna | Conteúdo |
| --- | --- |
| A | Título do app, como aparece no site (ex.: "Smart 2.0 (Android)") |
| B | Caminho curto: vira o link `tecnologiasnodiabetes.com.br/<caminho>` (letras minúsculas, números e hífen). O site tira parênteses, espaços e acentos: "Glucy (juggluco-ng)" vira `/glucy-juggluco-ng`. Se um caminho já divulgado mudar, acrescente o antigo em `src/config/old-paths.json`, para o link continuar abrindo |
| C | Link completo de download (Play Store, App Store, GitHub…) |
| D | Descrição curta |
| E | Novo link (**automático**, gravado pelo build) |
| F | Categorias (opcional, várias): lista vinda de `Categorias!A2:A`. Vazia: o site descobre pela palavra-chave do título |

Linha sem título, caminho curto ou link não aparece no site (e vira aviso na aba Publicar).

### Tutoriais

| Coluna | Conteúdo |
| --- | --- |
| A | Título do vídeo |
| B | Caminho curto (opcional depois do site novo): vazio, o build cria a partir do título e grava aqui |
| C | Link completo (normalmente YouTube) |
| D | Categoria (várias, separadas por vírgula; lista de `Categorias!A2:A`) |
| E | Descrição |
| F | Novo link (**automático**) |

Formatação condicional: vermelho em B para caminho repetido ou igual a um de Downloads; amarelo em A, C ou D faltando numa linha preenchida.

### Categorias

| Coluna | Conteúdo |
| --- | --- |
| A | Nome (o mesmo usado em Tutoriais D e Downloads F) |
| B | Título na página |
| C | Grupo do WhatsApp da categoria (lista) |
| D | Descrição |
| E | Cor da capa (nome como "azul", "verde água", ou `#RRGGBB`) |
| F | Imagem (link, inclusive do Drive; vira WebP 480×480) |
| G | Palavras para busca |

O que estiver vazio continua vindo de `src/config/categories.json`. A ordem das linhas é a ordem no site; linha nova cria categoria nova. Categorias atuais: Ponto de partida, Libre, Sibionics, Smart, Anytime (Yuwell), Accu-Chek SmartGuide, xDrip, JugglucoNG, Juggluco (tradicional), Android APS, iOS, Nightscout, Relógios, Bombas, Outros.

### Grupos

| Coluna | Conteúdo |
| --- | --- |
| A | Nome do grupo |
| B | Categoria (uma ou mais; ou "Geral" / "Vale tudo") |
| C | Link de convite do WhatsApp |
| D | Situação: Aberto ou Lotado (manual; o WhatsApp não informa quantas pessoas há) |
| E | Descrição (opcional) |
| F | Link curto (opcional) |

Linhas com o mesmo link curto formam uma "família" (ex.: Sibionics 1 e 2). `/grupo-<nome>` leva sempre ao **primeiro grupo "Aberto"** de cima para baixo.

### FAQ

| Coluna | Conteúdo |
| --- | --- |
| A | Pergunta (como as famílias perguntam) |
| B | Resposta curta, no formato simples (abaixo) |
| C | ID (**automático** pelo `onEdit`, só fora de "Rascunho") |
| D | "Para quem quer entender mais" (opcional) |
| E | Aparelhos (lista) |
| F | Assunto (lista): Primeiros passos, Instalação e configuração, Mensagens de erro, Conexão e sinal, Alarmes, Compartilhar e acompanhar, Celulares e relógios compatíveis, Calibração e leituras, Sobre o site |
| G | Ver também: caminhos curtos de tutoriais ou downloads, endereço de uma ferramenta do site (ex.: `assistente-garantia`) ou links, separados por vírgula. Itens repetidos aparecem uma vez só |
| H | Palavras para busca |
| I | Destaque (entra em "Mais procuradas") |
| J | Situação: Rascunho ou Publicada |
| K | Atualizado em (**automático** pelo `onEdit` quando A, B ou D mudam). Cuidado com "Localizar e substituir" em várias linhas de uma vez: o `onEdit` marca a data em todas as linhas entre a primeira e a última trocadas, também nas que não mudaram |
| L | Link da dúvida (**automático** pelo build; o endereço fica fixo mesmo se a pergunta mudar) |
| M | Ajudou? (**automático**: "12 sim · 3 não (80% ajudou)") |

Formato simples da resposta (`src/utils/richText.js`):

```
1. Abra o app            → passo numerado
- Opção                  → lista
Atenção: texto           → caixa amarela (também "Importante:" e "Cuidado:")
Dica: texto              → caixa verde
Imagem: <link> legenda   → print (baixado no build)
**Configurações**        → negrito
linha em branco          → novo parágrafo
https://...              → link clicável
```

Os passos mantêm o número escrito: depois de uma lista, um aviso ou um print no meio, continue do número seguinte ("5. …"). Para começar outra contagem, escreva "1." de novo.

HTML escrito à mão (respostas antigas) continua funcionando.

### Avisos

A Título · B Conteúdo · C Data (automática) · D ID. O mais recente aparece primeiro; o sino mostra quantos a pessoa ainda não abriu.

### Quiz

A Pergunta · B–E Alternativas A a D · F Alternativa(s) correta(s) · G Explicação · H Dificuldade · I Categoria · J ID. O build gera o arquivo criptografado; a pontuação e o ranking ficam no backend.

- **Categoria (I)** decide o quiz: "Tecnologias utilizadas no diabetes" vai para o quiz de tecnologias (o código procura "tecnolog" no texto); qualquer outra, como "Diabetes (condição médica)", vai para o quiz de diabetes. A lista fica na aba Parametros, coluna E.
- **Correta (F):** letras separadas por vírgula ("A" ou "A, C"). Pergunta com mais de uma certa diz no texto "(Marque todas que se apliquem)".
- **Quantidade mínima:** cada quiz precisa de pelo menos 3 perguntas Fáceis, 3 Médias, 3 Difíceis e 1 Muito difícil; o ideal é muito mais, para as rodadas não repetirem.
- **ID (J):** o `onEdit` só cria o ID da primeira linha de uma colagem e só com A a I preenchidas. Ao colar várias perguntas de uma vez, cole já com os IDs.
- **Em 29/11/2026:** 400 perguntas. Diabetes: 200 (55 fáceis, 64 médias, 53 difíceis, 28 muito difíceis). Tecnologias: 200 (55, 60, 55 e 30), escritas a partir do FAQ e da documentação técnica.

### Atendimento

Contatos do SAC de cada sensor, lidos pelo **assistente de troca em garantia** (`/garantia`). Fica logo depois de Publicar.

| Coluna | Conteúdo |
| --- | --- |
| A | Sensor: **o mesmo nome da aba Categorias** (é dali que vêm a foto e a cor do botão) |
| B | Empresa (aparece no texto: "O atendimento da Abbott é por telefone") |
| C | WhatsApp com DDD, como aparece para as pessoas: `(31) 2391-6280` ou `0800 022 6600` |
| D | Telefone para ligação |
| E | E-mail |
| F | Horário, em texto livre. O site acrescenta "Os horários não valem nos feriados." |
| G | Formulário do fabricante (link `https://`, opcional): vira um botão a mais |
| H | Canal principal: WhatsApp, Telefone ou E-mail. É o botão azul; os outros canais ficam abaixo |

- Basta um canal (C, D ou E) por linha. Sem nenhum, a linha não entra no site e o aviso aparece em Publicar.
- WhatsApp, telefone ou e-mail em formato estranho também viram aviso com a linha, e aquele canal some do site até ser corrigido.
- Se o canal principal estiver vazio, o site usa o primeiro que existir (WhatsApp, telefone, e-mail).
- Aba vazia, apagada ou build offline sem cópia: o site usa os contatos guardados no código (`DEFAULT_ROWS` em `src/formatters/supportFormatter.js`). Ao mudar um contato aqui, vale atualizar lá também.
- Os mesmos contatos estão no texto da dúvida "Como falar com o SAC (atendimento) do fabricante do meu sensor?" (FAQ). Mudou um, mude os dois.

### Links com problema

Criada e reescrita toda segunda-feira pelo `check-links.yml`: data da conferência, depois Aba, Linha, Título, Link e Problema (vídeo removido ou privado, página que não existe, arquivo do Google não compartilhado, site fora do ar). Sites que bloqueiam robôs não entram.

### Parametros

O site não lê esta aba, mas **não a apague**: as listas suspensas do Quiz (Dificuldade, coluna C, e Categoria, coluna E) saem daqui. A coluna A é a lista antiga de categorias, sem uso.

## O que o build grava na planilha

| Onde | O quê | Quando |
| --- | --- | --- |
| Downloads E, Tutoriais F | Novo link | Todo build fora de `read_only` |
| Tutoriais B | Caminho curto criado | Quando estava vazio |
| FAQ L | Endereço da dúvida | Todo build |
| FAQ M | Votos | Quando há `FAQ_FEEDBACK_TOKEN` |
| Publicar A11:A41 | Avisos da última publicação | Todo build fora de `read_only` e do modo offline |

## Proteções

- **Bloqueado (só o Rafael e a conta de serviço):** aba Como usar; Publicar A1:B2, A4:A9, A11:B45; Downloads E; Tutoriais F; FAQ L:M. Feito por `protegerPlanilha()` (pode rodar de novo).
- **Só aviso:** Publicar B5:B7 (o menu "Publicar agora" grava ali com a conta de quem clica) e FAQ K (o `onEdit` grava a data com a conta de quem edita).
- Cabeçalhos antigos também estão protegidos.

## Cópias de segurança

Existem cópias da planilha (05/2025, 07/2026 e 11/2026), cada uma com seu projeto "Implantar Site" reduzido a `onEdit` e `generateUUID`, sem publicação.
