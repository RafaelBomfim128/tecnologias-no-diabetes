# Arquitetura

O site é estático: um script Node lê a planilha do Google, monta as páginas com Handlebars e Tailwind em `dist/`, e o GitHub Actions publica `dist/` no Netlify. O navegador fala com um backend próprio só para contadores, quiz, votos do FAQ e o proxy do Nightscout.

## Peças e onde ficam

| Peça | Onde | Tecnologia |
| --- | --- | --- |
| Gerador do site | este repositório (`src/`) | Node 24, Handlebars, Tailwind 3, googleapis, sharp, pdf-to-png-converter, crypto-js |
| JS do navegador | `public/js/` | JavaScript puro (sem framework) |
| Hospedagem | Netlify (plano Free antigo: 100 GB de banda por mês, limite rígido) | `netlify deploy --prod --dir=dist` |
| Conteúdo | Planilha do Google "Tecnologias no Diabetes - Links" | Sheets API com conta de serviço |
| Automação da planilha | Apps Script "Implantar Site" (vinculado à planilha); cópia em `docs/apps-script/Codigo.gs` | Apps Script V8 |
| Backend | repositório `tecnologias-no-diabetes-back`, publicado no Northflank | Express 5, express-rate-limit, CORS, Supabase JS |
| Banco | Supabase (projetos de desenvolvimento e produção) | Postgres com RLS; acesso só por funções `SECURITY DEFINER` |
| CI | `.github/workflows/` | GitHub Actions |

## Pastas deste repositório

| Pasta | O que tem |
| --- | --- |
| `src/main.js` | O build, do começo ao fim (ordem abaixo) |
| `src/config/` | `constants.js` (caminhos e variáveis), `pages.js` (lista de páginas e os dados de cada uma), `categories.json` (categorias padrão), `tools.json` (ferramentas), `labels.json`, `group-images.json` |
| `src/formatters/` | Transformam as linhas da planilha em objetos (Downloads, Tutoriais, FAQ, Grupos, Avisos, Quiz, redirecionamentos) |
| `src/services/` | `catalog.js` (junta apps, tutoriais, dúvidas e ferramentas por categoria; índice de busca), `sheetCategories.js` (aplica a aba Categorias), `sheetUpdater.js` (grava na planilha), `faqFeedback.js` (lê os votos do FAQ no backend) |
| `src/generators/` | Arquivos gerados: imagens, miniaturas de PDF, `_redirects`, quiz criptografado, `search-index.json`, `assistente-corpus.json` (conteúdo do assistente com IA), `sitemap.xml`, `robots.txt`, `sw.js`, cópia de `public/` |
| `src/templates/` | Modelos Handlebars (`template-*.html`) e partes (`partials/`), `htmlCompiler.js` (renderiza e põe `?v=` nos arquivos) |
| `src/styles/main.css` | Tailwind + estilos do site (variáveis de cor, tema escuro) |
| `src/utils/` | Texto rico do FAQ (`richText.js`), links clicáveis (`linkify.js`: endereços, e-mails, 0800 e telefones com DDD; link do WhatsApp mostra o número), caminho curto, leitura da planilha, avisos do build, limpeza de `dist` |
| `src/tools/checkLinks.js` | Conferência semanal dos links externos |
| `public/` | Arquivos mantidos à mão: `js/`, `img/` (com `sprite.svg` de ícones Lucide, `cat/` capas, `thumbnails/` miniaturas dos PDFs), `pdfs/`, `fonts/` |
| `dist/` | Site gerado (fora do git). É a pasta publicada |
| `.cache/` | Cópia da planilha (`sheets/*.json`), imagens baixadas e último quiz (fora do git) |
| `cypress/`, `__tests__/` | Testes de ponta a ponta e de unidade |
| `docs/` | Esta documentação e a cópia do Apps Script |

## O build passo a passo (`npm run build`)

1. `npm run clean` apaga `dist/`; o Tailwind gera `dist/css/tailwind.css` (lê os modelos, `public/js` e `src/config`).
2. `main.js` lê as abas: Downloads `A:F`, Tutoriais `A:E`, FAQ `A:L`, Avisos `A:D`, Quiz `A:J`, Categorias `A:G`, Grupos `A:F`, Atendimento `A:H`. As abas opcionais (Categorias, Grupos, Atendimento) podem faltar; sem Atendimento, valem os contatos do código.
3. **Tutoriais sem caminho curto:** `fillShortPaths` cria o caminho a partir do título (até 50 letras, sem repetir) e grava na coluna B.
4. **Avisos para os admins:** linhas de Downloads e Tutoriais pela metade viram avisos (`buildWarnings.js`).
5. Formatação: apps (com categoria descoberta pelo título ou pela coluna F), tutoriais por categoria, dúvidas (só as "Publicada" com ID), grupos, contatos do SAC (`supportFormatter.js`), avisos e quiz.
6. Gera `_redirects` (links curtos com 302; além de apps, tutoriais e grupos, `/garantia` leva ao assistente de garantia, e o endereço antigo de cada PDF que virou link leva ao PDF no site oficial) e o quiz criptografado (`encrypted-questions.json`, AES com chave fixa no código: é só para não mostrar a resposta em texto puro).
7. **Grava na planilha** (exceto em `read_only` e offline): Downloads E e Tutoriais F ("Novo link"), FAQ L (endereço da dúvida) e FAQ M (votos do "Isso ajudou?", se houver `FAQ_FEEDBACK_TOKEN`).
8. Baixa as imagens das categorias e dos prints do FAQ (Google Drive → WebP), com cópia em `.cache/img`.
9. Gera as miniaturas dos PDFs (ficam em `public/img/thumbnails`, no git), junta os arquivos com os créditos e os links de `src/config/materials.json` (`src/services/materials.js`) e copia `public/` para `dist/`.
10. Renderiza as páginas de `pages.js`, o `search-index.json`, o `sitemap.xml`, o `robots.txt`, o `assistente-corpus.json` e o `sw.js`.
11. Grava os "Avisos da última publicação" na aba Publicar (A11 em diante).

Modos: `NODE_ENV=read_only` (não grava na planilha), `SHEETS_SOURCE=cache` (lê `.cache/sheets`, sem internet), `SHEETS_CACHE_WRITE=true` (guarda a cópia).

## Páginas geradas

Todas na raiz de `dist/`, com o mesmo nome do endereço público: `index.html`, `downloads.html`, `tutoriais.html`, `tutoriais-sensores.html`, `tutoriais-juggluco.html`, `item-tutorial-<categoria>.html` (e apelidos de categorias antigas), `item-tutorial-total.html`, `faq.html`, `duvida-<endereço>.html`, `grupos.html`, `notificacoes.html`, `detalhes-aviso-<id>.html`, `quiz.html`, `conteudos-uteis-categorias.html`, `conteudos-uteis-total.html`, uma página por categoria de PDF, `ferramentas.html`, `gerador-qr-code-juggluco-sibionics.html`, `gerador-qr-code-juggluco-smart2.html`, `assistente-garantia.html`, `testador-nightscout.html`, `visualizador-glicemias-nightscout.html`, `offline.html`.

- O título das páginas de dúvida tira " | Tecnologias no Diabetes" quando passaria de 65 caracteres.
- Cada dúvida tem dados estruturados (FAQPage) para o Google.
- Os modelos usam caminhos relativos (`./css/...`, `item-tutorial-x.html`): páginas em subpastas exigiriam mudar todos.
- `faq.html?id=<ID>` (endereço antigo) continua abrindo a dúvida certa.
- O "Ver também" das dúvidas (coluna G do FAQ) aceita tutorial, app, ferramenta do site (pelo endereço, com ou sem `.html` e com ou sem o domínio) ou link externo, nessa ordem de busca. Itens repetidos saem uma vez só (`resolveRelated` em `pages.js`).

## No navegador (`public/js/`)

- `app.js`: menu, busca geral (lê `search-index.json`; aceita sem acento, com erro de digitação e sinônimos), filtros por página, folha de detalhes de item, avisos não lidos (sino), modo noturno, instalar na tela inicial, contador de acessos (uma vez por visita), votos "Isso ajudou?" (guardados em `localStorage` na chave `tnd-faq-votos`, enviados só fora de localhost) e registro do service worker.
- `sw.js` (gerado): páginas pela internet primeiro e cópia guardada para quando não houver conexão (`offline.html`); PDFs e API sempre pela internet; arquivos com `?v=` do hash do conteúdo.
- `qr-payload.js` e `qr-tool.js`: QR Code do Sibionics e do Smart 2.0 para o Juggluco, desenhado no próprio aparelho (`vendor/qrcode.min.js`). O conteúdo é idêntico ao do gerador antigo (tem teste).
- `warranty-message.js` e `warranty-tool.js`: assistente de troca em garantia (`assistente-garantia.html`, link curto `/garantia`). A pessoa escolhe o sensor, o problema e preenche lote, série, datas e onde comprou; o site monta a mensagem e abre o WhatsApp (`wa.me/55...?text=`), a ligação (`tel:`) ou o e-mail (`mailto:` com assunto) do fabricante, conforme o canal principal da aba Atendimento. Nada é enviado ao backend: o rascunho fica só no aparelho (`localStorage`, chave `garantiaRascunho`) até "Apagar tudo". A mensagem pode ser editada e os botões passam a usar o texto editado. `?sensor=<nome>` já marca o sensor. `warranty-message.js` também é usado no build (números de WhatsApp e telefone) e tem teste.
- `nightscout-common.js`, `ns-ui.js`, `ns-tester.js`, `ns-viewer.js`: testador de Nightscout e glicemias em tabela. Guardam endereço e API Secret no aparelho (`nightscout_url`, `nightscout_secret`). Quando o Nightscout bloqueia o navegador (CORS), o pedido passa pelo proxy do backend, com a API Secret em SHA-1.
- `quiz.js`: dois quizzes, Diabetes e Tecnologias no diabetes (campo `quiz` gerado pela coluna I da aba Quiz). A pessoa escolhe o quiz; cada rodada tem 10 perguntas só dele (3 fáceis, 3 médias, 3 difíceis, 1 muito difícil), priorizando as que ainda não respondeu. Sessão e ranking ficam no backend; o ranking é separado por quiz (`/api/quiz/ranking?categorias=1`) e, se o backend responder no formato antigo, a página mostra o ranking único. O arquivo de perguntas é descriptografado com `vendor/crypto-js-aes.min.js`.
- `assistente.js`: o balão "Pergunte ao TnD". Detalhes em [`assistente-ia.md`](assistente-ia.md).
- **Endereços sem `.html`:** o Netlify também serve `/notificacoes`, `/faq` etc. e troca os links das páginas para essa forma. Código que olha o endereço da página precisa aceitar as duas.
- Variáveis do backend (`API_BASE_URL`, `API_KEY`) são escritas nas páginas no build. A chave é pública (identifica o site), não é segredo.

## Backend (`tecnologias-no-diabetes-back`)

| Rota | Para quê |
| --- | --- |
| `GET /`, `/healthcheck` | Saúde do serviço |
| `POST /api/incrementViews`; `GET /api/dailyViews`, `/api/monthlyViews`, `/api/totalViews` | Contador de acessos do rodapé |
| `POST /api/incrementNightscoutTesterUses`, `GET /api/nightscoutTesterUses` | Uso do testador de Nightscout |
| `POST /api/incrementNightscoutViewerUses`, `GET /api/nightscoutViewerUses` | Uso do visualizador |
| `POST /api/quiz/start-quiz` (recebe `category`), `POST /api/quiz/submit`, `GET /api/quiz/ranking` (com `?categorias=1`, um ranking por quiz), `GET /api/quiz/view-sessions` | Quiz |
| `GET /api/proxy` | Proxy para Nightscout que bloqueia o navegador. Só abre endereços públicos (http ou https), por até 55 segundos |
| `POST /api/faq/feedback` | Voto "Isso ajudou?" (`{id, helpful}`; ID do FAQ, sem IP) |
| `GET /api/faq/feedback` | Totais de votos para o build (cabeçalho `Authorization` com token da tabela `authenticator`) |
| `POST /api/assistente` | Pergunta ao assistente com IA |
| `POST /api/assistente/feedback` | "Isso ajudou?" do assistente |

- Proteções: `x-api-key`, Referer e User-Agent conferidos; limites por IP (`express-rate-limit`); CORS só para o site.
- **Nada de IP é gravado** (decisão de 11/2026).
- `preventIdleScript.js` mantém o serviço e o Supabase acordados (o Supabase grátis pausa por inatividade).

## Supabase

- Tabelas com RLS ligado; o site e o backend usam a chave anônima e só chamam funções `SECURITY DEFINER` liberadas para `anon`.
- `contadores` (nome, total, hoje, mês…): contadores de acessos e de uso das ferramentas, com virada de dia e de mês no horário de São Paulo; funções `contador_incrementar` e `contador_ler`.
- `assistente_perguntas`: perguntas ao assistente, já limpas e sem IP, por 90 dias, com consultas prontas para o painel (`docs/assistente_registro.sql`, no repositório do backend).
- `faq_feedback`: votos por ID de dúvida; funções `vote_faq` e `get_faq_feedback`.
- Tabelas do quiz (`quiz_sessions` e `quiz_ranking`, com a coluna `categoria`: `diabetes` ou `tecnologias`), a função `quiz_ranking_por_categoria()` (10 melhores de hoje e do mês, horário de Brasília) e `authenticator` (nome + token, para rotas internas). SQL em `docs/quiz_categorias.sql`, no repositório do backend.
- Scripts em `docs/` do backend: `contadores.sql`, `faq_feedback.sql`, `limpeza.sql`. SQL destrutivo é sempre rodado pelo Rafael.

## Apps Script da planilha ("Implantar Site")

- `aoMarcarPublicar` (gatilho instalável, roda com a conta do Rafael): a caixa B4 da aba Publicar dispara o `deploy.yml` pela API do GitHub e acompanha a execução (`continuarAcompanhamento`), mostrando ⏳, ✅ ou ❌ em B5:B7.
- Menu **Site › Publicar agora** (`menuPublicar`), para quem estiver no computador.
- `onEdit` (gatilho simples, roda com a conta de quem edita): data e ID nas abas Avisos, FAQ e Quiz. No FAQ, o ID só é criado fora de "Rascunho".
- `configurarPublicacao` (rodar uma vez, pelo editor): monta as abas Publicar e Como usar, a aba FAQ, o gatilho e as proteções; testa o token do GitHub (`GITHUB_TOKEN` nas Propriedades do script, fine-grained, só "Actions: Read and write" neste repositório).
- `protegerPlanilha`: bloqueia para os outros admins a aba Como usar, os textos fixos e os avisos da aba Publicar, Downloads E, Tutoriais F e FAQ L:M. A caixa B4, a situação B5:B7 e a coluna K do FAQ ficam livres, porque o menu e o `onEdit` gravam ali com a conta de quem usa.
- Não existe mais app da Web publicado (até 27/11/2026 um app da Web expunha o token do GitHub; foi arquivado e o token trocado).

## GitHub Actions

Além do `deploy.yml`, o Netlify está ligado ao repositório: **um push na `main` também publica o site**, com o comando do `netlify.toml`.

| Workflow | Quando | O que faz |
| --- | --- | --- |
| `deploy.yml` | Manual (caixa Publicar ou botão no GitHub) | Build de produção e `netlify deploy --prod --dir=dist` |
| `unit-tests.yml` | Push e PR para `main` | `npm ci` e Jest |
| `e2e-tests.yml` | Push e PR para `main` | Build com `NODE_ENV=read_only` e Cypress, num job só |
| `check-links.yml` | Segunda-feira, 10h17 de Brasília, e manual | `npm run links:check` (aba "Links com problema") |

Secrets usados: `GOOGLE_SHEET_ID`, `GOOGLE_CREDENTIALS_BASE64`, `API_BASE_URL` (produção), `API_BASE_URL_DEV` (testes), `API_KEY`, `FAQ_FEEDBACK_TOKEN`, `NETLIFY_ACCESS_TOKEN`, `NETLIFY_SITE_ID`.

## Testes

- **Jest** (`__tests__/`): formatadores, texto rico, caminho curto, leitura da planilha, páginas, gerador de QR Code, service worker, sitemap, avisos, conferência de links, pastas `public`/`dist`.
- **Cypress** (`cypress/e2e/`): uma passada por página, com amostras em vez de conferir item por item (o tempo não cresce com o conteúdo). Usa a planilha de verdade em modo leitura (`getDownloadsDataSheet`, `getTutorialsDataSheet`, `getFaqDataSheet`).
- Antes do redesign, o CI dividia o Cypress em 4 máquinas e conferia cada link; isso foi abandonado (lento e crescia a cada tutorial novo).

## Cuidados conhecidos

- No Windows, os arquivos do backend usam CRLF; o site usa LF.
- O build de `dev` também grava na planilha. Para testar sem mexer nela, use `read_only` ou `dev:offline`.
- As imagens dos prints e das categorias precisam estar compartilhadas como "Qualquer pessoa com o link"; senão o build avisa e segue sem elas.
- Os PDFs ficam no próprio site e contam na banda do Netlify (o maior tem cerca de 22 MB). Há plano de servi-los pelo Cloudflare Pages no futuro.
- **Materiais e direitos autorais.** Só fica em `public/pdfs` o que tem licença aberta (Creative Commons), autorização escrita de reprodução ou autorização do autor particular. A fonte e a licença de cada arquivo ficam em `src/config/materials.json` (`credits`) e aparecem no card. Material de autor que reserva todos os direitos (SBD, IDF, ICD, empresas) entra como link (`links`): o card mostra a capa, abre o PDF no site oficial e não tem botão de baixar. Os PDFs retirados foram apagados da pasta em 30/11/2026; se precisar de algum, ele continua no histórico do git (commits anteriores à retirada).
- Antes de hospedar um PDF novo, compacte (ex.: iLovePDF, ou `gs -sDEVICE=pdfwrite -dPDFSETTINGS=/ebook -dNOPAUSE -dBATCH -sOutputFile=saida.pdf entrada.pdf`). Mudar só o formato do arquivo é permitido até nas licenças "sem derivações" (ND). Use no nome do arquivo o título e a fonte ("Título - Fonte.pdf"); para título com ? ou :, que não podem ir no nome, use `title` no crédito.
