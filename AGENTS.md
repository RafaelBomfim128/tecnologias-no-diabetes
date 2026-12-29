# Tecnologias no Diabetes — guia para quem vai mexer no código

Leia este arquivo inteiro antes de mudar qualquer coisa. Ele vale para pessoas e para IAs (Claude, Codex, Copilot, Gemini…). O contexto completo está em [`docs/contexto/`](docs/contexto/).

## O que é

O **Tecnologias no Diabetes** (TnD) é um projeto voluntário e gratuito que ajuda famílias de pessoas com diabetes tipo 1 a usar a tecnologia a favor do tratamento: sensores de glicose (CGM), apps como xDrip+ e Juggluco, Nightscout, relógios, bombas de insulina e AndroidAPS.

- **Site:** https://tecnologiasnodiabetes.com.br (este repositório).
- **Comunidade:** grupos de WhatsApp por aparelho (Libre, Smart, Sibionics, AnyTime, Accu-Chek, xDrip/Zukka, bombas…), moderados por administradores voluntários.
- **Responsável técnico:** Rafael Assis (crédito no rodapé: "Site desenvolvido por Rafael Assis, da Equipe Milton Leão").

## Para quem é (decide quase tudo)

Mais de 90% de quem usa o site são **"mães pâncreas"**: mães e pais que cuidam da glicemia dos filhos, **leigos em tecnologia**, quase sempre **pelo celular**, às vezes com pressa e preocupados. Por isso:

- tudo é pensado primeiro para celular (375 px de largura); downloads e tutoriais em 2 colunas; títulos nunca cortados com "…";
- linguagem simples, frases curtas, passo a passo numerado, sem jargão (ou com o jargão explicado);
- quem **edita o conteúdo** também é leigo: administradores voluntários que mexem só na planilha do Google, muitas vezes pelo celular.

## Regras que não mudam

**Conteúdo (o site é neutro e seguro):**
- Não falar de onde comprar, preço, venda, nem de como conseguir sensor pelo SUS ou pelo plano.
- Não dar orientação de dose ou tratamento. O FAQ avisa que não substitui a equipe de saúde.
- Seguir a duração oficial de cada sensor. Não publicar nada sobre usar o sensor além do prazo e **não usar as palavras "extensão" e "reset"** no site.
- Não ensinar a desligar proteções de segurança de apps de saúde (ex.: avisos de fonte não confiável no AndroidAPS).
- Durante o prazo oficial do sensor, a orientação é usar o app oficial (garantia). Redação neutra.
- **Privacidade:** nada de nome, telefone ou dado de saúde de ninguém em textos, prints, logs, commits, testes ou documentos. Conversas dos grupos nunca entram no repositório.

**Técnico:**
- **O conteúdo vem da planilha do Google, não do código.** Não "corrija" um título ou link no HTML: corrija na planilha (ou avise quem cuida dela).
- **Endereços não mudam.** `downloads.html`, `item-tutorial-*.html`, `duvida-*.html` e os links curtos (`/xdrip`, `/grupo-smart`…) já foram divulgados em grupos e vídeos. Páginas ficam na raiz do site.
- **Colunas da planilha não podem ser inseridas nem movidas** nas abas Downloads e Tutoriais enquanto houver código antigo lendo por posição. Coluna nova só no fim ou em aba nova.
- Os arquivos em `.github/workflows/` são editados à mão pelo Rafael (secrets, deploy). Proponha a mudança; não presuma que você consegue gravar.
- Nunca coloque tokens, chaves ou credenciais em arquivos. Secrets ficam no GitHub, no Netlify, no Northflank e nas Propriedades do Apps Script.
- Rode os testes de unidade (`npm run test:jest`) antes de entregar.

## Como funciona (resumo)

```
Planilha do Google  ──(Sheets API, conta de serviço)──▶  npm run build (Node)  ──▶  dist/  ──▶  Netlify
   ▲   abas: Downloads, Tutoriais, FAQ, Categorias,            │ Handlebars + Tailwind
   │   Grupos, Avisos, Quiz, Publicar, Como usar               │ grava de volta colunas automáticas
   │                                                            ▼
 Apps Script (caixa "Publicar") ──▶ GitHub Actions (deploy.yml) ──▶ netlify deploy --prod --dir=dist

Navegador ──▶ backend próprio (Express + Supabase, no Northflank): contadores, quiz, votos do FAQ, proxy do Nightscout
```

- **Site:** estático, gerado por `src/main.js`. Node 24, Handlebars, Tailwind 3, JS puro no navegador (`public/js/app.js`).
- **Pastas:** `src/` (código do build e modelos), `public/` (arquivos mantidos à mão: css, js, img, pdfs, fonts), `dist/` (site gerado, fora do git), `.cache/` (cópias locais da planilha e de imagens).
- **Backend:** repositório separado `tecnologias-no-diabetes-back` (Express 5 + Supabase).
- Detalhes: [`docs/contexto/arquitetura.md`](docs/contexto/arquitetura.md) e [`docs/contexto/planilha.md`](docs/contexto/planilha.md).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run build` | Build de produção: lê a planilha, gera `dist/` e grava as colunas automáticas na planilha |
| `npm run dev` | Igual ao build, com `NODE_ENV=development` (também grava na planilha) |
| `npm run read_only` | Build completo sem gravar nada na planilha |
| `npm run sheets:cache` | Lê a planilha e guarda uma cópia em `.cache/sheets/` |
| `npm run dev:offline` | Build sem internet, a partir de `.cache/` (não grava nada) |
| `npm run serve` | Serve `dist/` em http://localhost:8080 |
| `npm run test:jest` | Testes de unidade (Jest) |
| `npm run test:build-e2e` | Build só de leitura (não grava na planilha) + Cypress na máquina |
| `npm run links:check` | Confere os links externos e reescreve a aba "Links com problema" |

Variáveis (`.env`, ver `.env.example`): `GOOGLE_SHEET_ID`, `GOOGLE_CREDENTIALS_BASE64`, `API_BASE_URL`, `API_KEY`, `FAQ_FEEDBACK_TOKEN` (opcional), `SHEETS_SOURCE=cache` (modo offline).

## Antes de mudar algo, pergunte-se

1. Uma mãe leiga, no celular, entende e consegue usar?
2. Um admin leigo consegue manter isso só pela planilha?
3. Algum endereço público muda? (Se sim, precisa de redirecionamento.)
4. Funciona sem o backend no ar? (O site deve continuar útil se a API cair.)
5. Os testes passam e a mudança está coberta por teste?

## Mapa da documentação

| Arquivo | Assunto |
| --- | --- |
| [`docs/contexto/projeto-e-comunidade.md`](docs/contexto/projeto-e-comunidade.md) | Missão, público, comunidade, tom de voz e regras editoriais |
| [`docs/contexto/arquitetura.md`](docs/contexto/arquitetura.md) | Build, pastas, páginas, JS do navegador, backend, Supabase, Apps Script, workflows, testes |
| [`docs/contexto/planilha.md`](docs/contexto/planilha.md) | Cada aba e coluna da planilha, colunas automáticas, proteções, publicação |
| [`docs/contexto/conhecimento-tecnico.md`](docs/contexto/conhecimento-tecnico.md) | Sensores, apps, celular mestre e seguidor, Nightscout, AndroidAPS, bombas, glossário |
| [`docs/contexto/duvidas-da-comunidade.md`](docs/contexto/duvidas-da-comunidade.md) | As dúvidas mais comuns dos grupos e como o FAQ foi montado |
| [`docs/contexto/decisoes.md`](docs/contexto/decisoes.md) | Decisões tomadas e o porquê, em ordem de data |
| [`docs/contexto/assistente-ia.md`](docs/contexto/assistente-ia.md) | Assistente com IA "Pergunte ao TnD" (no ar desde 12/2026): modelos grátis, respostas fixas, arquitetura e decisões |
| [`docs/cowork/faq-a-partir-de-transcricoes.md`](docs/cowork/faq-a-partir-de-transcricoes.md) | Guia para o Cowork limpar as transcrições dos vídeos e os PDFs e escrever perguntas novas do FAQ (como Rascunho) a partir deles |
| [`docs/apps-script/Codigo.gs`](docs/apps-script/Codigo.gs) | Cópia versionada do Apps Script da planilha |
