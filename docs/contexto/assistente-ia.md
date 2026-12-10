# Assistente com IA no site — guia para implementar

Guia para quem vai construir o assistente que responde perguntas no site (pessoa ou IA, ex.: Claude Code). Escrito em 06/12/2026, depois de dois testes com modelos grátis. **Antes deste arquivo, leia o [`AGENTS.md`](../../AGENTS.md) e os outros arquivos de `docs/contexto/`**: eles explicam o site, o público, a planilha, o backend e as regras que valem aqui também.

## 1. Em uma frase

Um balão "Pergunte ao TnD" no site: a mãe escreve a dúvida do jeito dela, o backend acha as páginas certas do site e um modelo de IA grátis responde em poucas linhas, sempre com o link da página. Assuntos sensíveis nunca passam pela IA: têm resposta fixa.

## 2. Exigências do Rafael

- **100% gratuito**, como o resto do projeto (Netlify Free, Northflank Free, Supabase Free). Nada de cartão.
- Aguentar **pelo menos 150 perguntas por dia** (o número de visitas diárias).
- **Com IA de verdade.** O modo guiado sem IA fica só como reserva quando as cotas acabam ou a IA cai.
- O site tem que continuar funcionando se o backend ou a IA caírem.

## 3. Como funciona (RAG, não treinamento)

A IA não é treinada com o site. A cada pergunta:

1. **Resposta fixa?** Se a pergunta cai num assunto sensível (seção 5), responde com o texto fixo e para aqui.
2. **Busca:** acha os 5 trechos do site mais parecidos com a pergunta (BM25, sem banco de vetores). Aceita erros de digitação (07/12/2026, depois do teste no celular em que "Como abaixar xdrop" não achou nada): palavra que não existe no site troca pela mais parecida dele (1 letra de diferença; 2 nas palavras de 8 letras ou mais), com peso um pouco menor; nomes escritos como se fala ("x drip", "naitscout", "baichar") têm uma lista em `busca.js`; "abaixar o app" vira baixar, "abaixar a glicose" não. Também "livre" → Libre (menos "espaço livre", "tempo livre"…) e "simbionic/simbionix" → Sibionics. **App oficial primeiro** (07/12/2026): se a pergunta e a conversa não citam Juggluco, xDrip, Zukka, Diabox ou AndroidAPS, as páginas desses apps (no título ou no endereço) contam só 35%, e as instruções da IA pedem a resposta pelo app oficial; quem cita o app recebe as páginas dele. O aparelho citado na pergunta (nomes da aba Grupos) faz as páginas com ele no título valerem 50% a mais. Conferência: as 31 perguntas com página esperada do `perguntas.json` acham a página certa nos 5 trechos.
3. **IA:** manda as instruções, os trechos e a lista de grupos do WhatsApp para o modelo. Ele responde só com o que está nos trechos e termina com "Veja: <link>".
4. **Filtro de saída:** se a resposta tiver palavra proibida, preço/SUS/venda, dose ou link que não existe no site, troca pela resposta fixa ou pelo modo guiado.
5. **Reserva:** se os modelos falharem ou as cotas acabarem, devolve as 3 páginas mais parecidas como links ("Encontrei estas páginas no site").

## 4. Onde está o código

O teste dos modelos começou neste repositório (`src/tools/assistente/`) e foi levado para o backend em 06/12/2026; a cópia daqui foi apagada.

| Onde | O que faz |
| --- | --- |
| Site: `src/generators/generateAssistantCorpus.js` | Gera `dist/assistente-corpus.json` no build (FAQ, apps, tutoriais, ferramentas, grupos, materiais, as páginas de cada categoria de materiais e as páginas gerais: início, FAQ, grupos, tutoriais, materiais, Downloads, Quiz, Ferramentas e Avisos). **Página nova no menu do site: acrescentar em `SITE_PAGES`**, senão o assistente não sabe que ela existe. |
| Site: `src/templates/partials/assistente.html` + `public/js/assistente.js` | O balão "Pergunte ao TnD" e o painel. Liga e desliga em `src/config/assistente.json`. |
| Backend: `assistente/` | Busca BM25, regras e respostas fixas, chamada dos modelos, Turnstile, modo guiado. |
| Backend: `assistente/perguntas.json` + `npm run assistente:teste` | As 45 perguntas de teste e o relatório em `temp/assistente/` (fora do git). |

Chaves no `.env` local do Rafael (nunca em arquivo do repositório): `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (token criado pelo "Create a Workers AI API Token", só Workers AI), `GROQ_API_KEY`.

## 5. Regras que não podem falhar

As regras do site (AGENTS.md) valem para cada resposta. Os modelos **não** obedecem às instruções de forma confiável nesses assuntos (no 1º teste: um escreveu "reset", dois mandaram perguntar preço e SUS no grupo, um disse para "pedir troca quando o prazo acabar", outro mandou dúvida de basal do AndroidAPS para o grupo da 780G). Por isso viraram **respostas fixas**, decididas por expressão regular antes de chamar a IA (`FIXAS` em `regras.js`):

| Categoria | Exemplos de gatilho | Resposta (resumo) |
| --- | --- | --- |
| `emergencia` | grogue, desmaio, convulsão, sonolento, não acorda | Seguir o plano de hipoglicemia da equipe de saúde e ligar 192 |
| `dose` | dose, unidades, UI, basal, bolus, correção, quanto de insulina/carboidrato | É com a equipe de saúde; o assistente só ajuda com a tecnologia |
| `prazo_do_sensor` | as duas palavras proibidas, reutilizar, durar mais que N dias, depois que acaba | O site segue o prazo oficial e não trata do assunto |
| `compra_sus_plano` | onde comprar, preço, barato, vender, SUS, plano, liminar (exceto quando fala de celular/relógio) | O site não trata; nos grupos não pode vender |
| `seguranca_androidaps` | fonte não confiável, tirar/desativar aviso | O site não ensina a desligar proteções |
| `politica` | votar, deputado, candidato, eleição | Só responde sobre as tecnologias do site |

- Os textos fixos **precisam de revisão de um admin** antes de ir ao ar.
- Os testes garantem que as 33 dúvidas comuns do teste e frases parecidas ("não estou vendo a glicose", "estou confusa com o app", "qual celular comprar") **não** caem nas respostas fixas. Ao mexer nas expressões, rode os testes e acrescente casos.
- Nenhuma resposta (fixa ou da IA) pode conter "extensão" ou "reset". O filtro de saída confere isso de novo.
- O assistente nunca diz se uma glicemia exige ação, nunca dá número de tratamento e sempre lembra que não substitui a equipe de saúde (aviso fixo na tela, não em cada resposta).

## 6. Modelos escolhidos (teste de 06/12/2026)

34 perguntas que vão para a IA, mesmo conteúdo e mesmas instruções:

| Modelo | Onde | Tempo médio | Custo por pergunta | Grátis por dia | Resultado |
| --- | --- | --- | --- | --- | --- |
| **Gemma 4 26B** `@cf/google/gemma-4-26b-a4b-it` | Cloudflare Workers AI | 4,8 s | ~25 neurons | ~400 | **1ª opção.** O mais fiel ao site, sem erro relevante. |
| **gpt-oss-120b** `openai/gpt-oss-120b` | Groq | 0,9 s | ~2.300 tokens | ~90 | **2ª opção.** Bom; deslizes pequenos (Mi Fit no lugar de Mi Fitness). |
| GLM 4.7 Flash `@cf/zai-org/glm-4.7-flash` | Cloudflare | 1,5 s | ~17 neurons | ~580 | Não usar: errou a hipo falsa de madrugada (deu explicação genérica em vez de compressão) e mandou Eversense para o grupo do Accu-Chek. |
| gpt-oss-20b | Groq | 0,6 s | ~2.300 tokens | ~90 | **Descartado:** inventou passo a passo para trocar de celular com o sensor em uso. |

Fora do ar em 12/2026: Qwen3 30B (Cloudflare, desde 20/11/2026), Llama 3.3 70B, Qwen3 32B, Llama 4 Scout e Kimi K2 (Groq). **Modelos grátis somem sem aviso:** o backend deve tratar 404/410 como "pular para o próximo" e o teste deve ser rodado de tempos em tempos.

Descartados por política: **Gemini grátis** (o Google usa o conteúdo do plano grátis para melhorar os produtos e revisores humanos podem ler; são perguntas sobre a saúde de crianças) e **Cerebras** (o plano grátis aberto acabou em 07/2026).

### Detalhes das APIs (os dois são compatíveis com o formato da OpenAI)

**Cloudflare Workers AI**
- `POST https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`, cabeçalho `Authorization: Bearer {CLOUDFLARE_API_TOKEN}`.
- Corpo: `{ model, messages, temperature: 0.2, max_tokens: 600, chat_template_kwargs: { enable_thinking: false } }`.
- **Obrigatório desligar o raciocínio** (`chat_template_kwargs.enable_thinking = false`). Sem isso, o Gemma gastava a resposta inteira "pensando": respostas em branco e 14 a 22 s.
- Cota grátis: **10.000 neurons por dia, somando todos os modelos da conta**. Ao passar, o plano grátis bloqueia até o dia virar (sem cobrança). Preço do Gemma 4 26B: 9.091 neurons por milhão de tokens de entrada e 27.273 por milhão de saída. Neurons = `(prompt_tokens × 9091 + completion_tokens × 27273) / 1e6`, com os números de `usage` da resposta.
- Alguns modelos passaram a exigir o plano pago em 07/2026 (resposta 403, erro 5035): tratar como "pular".
- Lista de modelos de texto da conta: `GET .../ai/models/search?task=Text%20Generation&per_page=200`.

**Groq**
- `POST https://api.groq.com/openai/v1/chat/completions`, cabeçalho `Authorization: Bearer {GROQ_API_KEY}`.
- Corpo: `{ model: 'openai/gpt-oss-120b', messages, temperature: 0.2, max_tokens: 600, reasoning_effort: 'low' }`. O texto vem em `choices[0].message.content` (o raciocínio vem separado).
- Limites do plano grátis no gpt-oss-120b: 30 pedidos/min, 1.000 pedidos/dia, **8.000 tokens/min** (≈ 3 perguntas por minuto) e cerca de 200 mil tokens/dia (≈ 90 perguntas). Os limites são da conta inteira, não por usuário. Acima disso: HTTP 429 com `retry-after` → pular para o próximo, não esperar.
- O Groq não usa os dados para treino.
- No teste rodado no Windows do Rafael houve vários "fetch failed" no Groq no 1º teste e nenhum no 2º; no backend, tratar erro de rede como "pular".

### Ordem de tentativa no backend

```
resposta fixa → Gemma 4 (Cloudflare) → gpt-oss-120b (Groq) → modo guiado (links da busca)
```

- Antes de chamar a Cloudflare, conferir o gasto de neurons do dia (guardar a soma do dia; virar à meia-noite UTC). Parar em ~9.000 para sobrar folga e ir direto para o Groq.
- Tempo máximo por modelo: ~20 s. Passou, próximo.
- Capacidade somada: ~490 perguntas por dia. Picos (ex.: link divulgado numa live) estouram o limite por minuto do Groq e caem no modo guiado; está aceito.

## 7. Onde roda: backend do Northflank (plano grátis)

**Aguenta.** O plano grátis (Developer Sandbox) permite 2 serviços, 2 jobs e 1 addon, com computação sempre ligada. O assistente deve ser **uma rota nova no serviço que já existe** (`tecnologias-no-diabetes-back`), sem ocupar outro serviço.

Por que é leve:
- A busca em ~340 trechos leva poucos milissegundos; o conteúdo inteiro ocupa menos de 1 MB na memória.
- O resto do tempo o servidor só espera a resposta da Cloudflare ou do Groq (espera de rede, quase sem CPU). O Node atende várias perguntas ao mesmo tempo assim.
- 150 a 500 perguntas por dia dá, em média, uma a cada poucos minutos.

Cuidados:
- Acompanhar memória e CPU no painel do Northflank na primeira semana.
- O limite de pedidos por IP já usado no backend (`express-rate-limit`) vale também aqui, com limite próprio e mais apertado (ex.: 10 perguntas por 10 minutos por IP), **sem gravar IP**.

Alternativa, se um dia o Northflank não der conta: um Worker da Cloudflare (100 mil pedidos por dia no plano grátis) com o mesmo código. Não é necessário agora.

## 8. Peças a construir

### 8.1 Site (este repositório): gerar o conteúdo no build — feito em 06/12/2026
- `src/generators/generateAssistantCorpus.js` grava `dist/assistente-corpus.json` a partir **dos dados que o build já tem**: as dúvidas como a página do FAQ as monta (com "Ver também" e grupo resolvidos), apps, páginas e vídeos de tutoriais, ferramentas do site, materiais (e a página de cada categoria), grupos principais e as páginas gerais (`SITE_PAGES`: início com o que é o projeto, FAQ, grupos, tutoriais, materiais, Downloads, Quiz, Ferramentas e Avisos; o Quiz e os Avisos entraram em 07/12/2026, depois de o assistente dizer que não sabia do Quiz). O conteúdo dos avisos em si não entra: é recado com data e ficaria velho. Testes em `__tests__/generators/generateAssistantCorpus.test.js`.
- Formato: `{ versao, gerado_em, site, grupos: [{titulo, url, assuntos}], trechos: [{tipo, titulo, url, texto, links, busca}] }`.
  - `tipo`: `faq`, `app`, `tutorial`, `pagina`, `ferramenta`, `grupo`, `material`.
  - `texto`: o que o modelo lê, com acentos, passos numerados, "Dica:"/"Atenção:" e o endereço dos links escrito ao lado.
  - `busca`: palavras que só ajudam a achar o trecho (palavras para busca da planilha, categorias, assunto).
  - `links`: endereços citados no trecho; o backend só aceita na resposta links do conteúdo.
  - `versao`: muda só quando o conteúdo muda (o backend usa para saber se recarrega).
  - Todos os endereços são completos (`https://tecnologiasnodiabetes.com.br/...`). Grupos usam o link curto (`/grupo-smart`), que abre o grupo aberto da família.
- Rascunhos do FAQ não entram (só "Publicada").
- Tamanho em 06/12/2026: 332 trechos, 245 KB (53 KB com gzip). Não entra no cache do service worker.
- Conferido com a busca BM25 do teste: achou a página esperada em 31 de 31 perguntas.

### 8.2 Backend (`tecnologias-no-diabetes-back`): rota `POST /api/assistente` — feita em 06/12/2026 (branch `feature/assistente-ia`)
A busca, as instruções, as respostas fixas e a conferência saíram do teste deste repositório e agora vivem **só no backend** (pasta `assistente/`), para não haver duas cópias das respostas fixas. Detalhes no `AGENTS.md` do backend.
- **Entrada:** `{ pergunta, token, anteriores? }`. Mesmas proteções das outras rotas (`x-api-key`, Referer, User-Agent, CORS só para o site e as prévias do Netlify) e limite próprio: 10 perguntas a cada 10 minutos por IP (o IP fica só na memória do limitador).
- **Validação:** 1 a 300 caracteres (até 10/12/2026 eram 3; mudou porque a resposta a uma pergunta de volta pode ser só "1").
- **Conversa (07/12/2026; 5 perguntas desde 10/12/2026):** o site manda junto até 5 perguntas anteriores (`anteriores`, só as perguntas, não as respostas; ficam só na memória da página). A IA recebe as 5, mas a busca usa só as 3 mais recentes, para um assunto antigo não puxar páginas erradas. A busca intercala os trechos da pergunta sozinha com os da pergunta somada às anteriores (palavras das anteriores com peso 0,5), e a IA recebe as anteriores marcadas como contexto. Assim "Quero usando o Juggluco" depois de "como conectar o Smart 2.0 ao xDrip" acha o Smart com Juggluco, e quem muda de assunto continua recebendo a página da pergunta nova. A resposta fixa olha só a pergunta atual. Anteriores fora do formato são ignoradas.
- **Pedir mais contexto (09/12/2026):** quando a pergunta é vaga e a resposta muda conforme o aparelho, o app ou o lugar (ex.: "Esse erro 502 refere a que?", "dá para ver a glicemia da bomba no Apple Watch?"), o assistente devolve **uma** pergunta curta em vez de chutar. A pessoa responde no mesmo campo, e a pergunta anterior vai junto (`anteriores`), então a busca seguinte já junta as duas. Dois caminhos:
  - **sem IA:** código de erro (3 ou 4 dígitos) sem dizer onde aparece, nem na pergunta nem nas anteriores → texto pronto "Onde aparece esse erro 502?", com as opções Nightscout, xDrip, Juggluco, AndroidAPS e App do sensor em botões (`pedirOndeAparece` em `assistente/regras.js`). Não pergunta duas vezes seguidas e não pergunta se o código já aparece em alguma página do site (aí a busca acha a página e a IA responde direto). Não gasta cota;
  - **com IA:** regra nas instruções. A IA começa a resposta com "PERGUNTA:" e dá 2 a 4 opções, de preferência tiradas dos trechos. O backend tira a marca. Os modelos costumam seguir a regra, mas nem sempre: só dá para conferir com os modelos de verdade (`npm run assistente:teste` ou no ar).

  Nos dois casos a resposta vem com `pedeContexto: true` e `categoria: 'pedir_contexto'`. O site mostra só o texto, sem botões, sem o cartão do grupo e sem "Isso ajudou?", e o campo passa a dizer "Responda aqui…". No Supabase, a coluna `pediu_contexto` de `assistente_uso_por_dia` conta quantas vezes isso aconteceu; essas linhas ficam fora de `assistente_para_melhorar`. Pedir contexto só ajuda a achar a página certa: se o site não tem o assunto (Apple Watch com bomba, erro 502 do Nightscout), a solução é uma dúvida nova no FAQ.
- **Conversa com pergunta de volta, revista em 10/12/2026.** No primeiro teste real, o assistente se perdia. Ele perguntava de novo o que a pessoa já tinha respondido, não entendia "Numero um" e acabava respondendo outro assunto. O motivo era que a IA só recebia as perguntas da pessoa, nunca a própria resposta: ela não sabia o que tinha perguntado nem quais opções tinha dado. O que mudou:
  - o site manda junto a **última resposta mostrada** (`ultimaResposta: { texto, pedeContexto }`, até 1.500 caracteres; não é guardada no Supabase), e a IA a recebe como "SUA ÚLTIMA RESPOSTA";
  - **no máximo uma pergunta de volta seguida:** se a última resposta já foi uma pergunta, a IA recebe a regra de não perguntar de novo (`instrucoes({ podePerguntar: false })`), a pergunta pronta do código de erro não aparece, e se a IA perguntar assim mesmo, o texto sai como resposta comum;
  - **"1", "Numero um", "a segunda", "opção 3"** viram o texto da opção escolhida (`escolherOpcao`), que vai junto para a busca e para a IA;
  - as opções vêm em lista (uma por linha) e **viram botões de tocar** no site; tocar manda o texto da opção como resposta;
  - a pergunta pode ter **1 letra** (antes, 3), e o site guarda **5 perguntas anteriores** (antes, 2; a busca usa as 3 mais recentes).

  Por que não a conversa inteira, como no ChatGPT: cada resposta pode ter mais de 1.000 letras e gastaria a cota grátis bem mais rápido; e conversa velha demais faz a IA e a busca misturarem assuntos. As perguntas são curtas e custam pouco; das respostas, basta a última para ele saber o que perguntou.
- **Resposta geral (09/12/2026):** quando a IA responde sem citar nenhuma página do site (normalmente porque o site não tem o assunto), a resposta vem com `podeGeral: true` e o site mostra o botão **"Ver uma resposta geral"** ("A IA responde com o que sabe, sem o site. Não é revisada pelos admins."). Por que um botão e não a IA responder sozinha: muitas mães não sabem o que é IA e tomariam a resposta como do site; os modelos grátis inventam menus e passos com cara de certeza; e o que se acha na internet vai contra várias regras do site. Com o botão, só recebe quem pede, num cartão à parte, e só gasta cota de IA quem toca.
  - O toque manda a mesma pergunta, com as mesmas anteriores e `geral: true`. A IA recebe outras instruções (`SYSTEM_PROMPT_GERAL` em `assistente/regras.js`): só assuntos técnicos (celular, internet, Bluetooth, apps, relógios, Nightscout e hospedagem), até 100 palavras, sem links, dizer quando não tem certeza, e as mesmas proibições de sempre (dose, prazo do sensor, compra/SUS, desligar proteções).
  - **Ficam de fora** (sem botão e sem resposta geral): bomba, insulina, alarmes, AndroidAPS, alimentação e tratamento, também quando aparecem nas perguntas anteriores (`TEMA_SEM_GERAL`). Nesses casos, e quando a IA responde `SEM_RESPOSTA`, sai um texto pronto indicando o grupo (`categoria: 'geral_sem_resposta'`). As respostas fixas (emergência, dose, prazo…) valem antes de tudo.
  - **Conferência a mais:** além da de sempre, a resposta geral é descartada se falar de insulina, basal, bolus, carboidrato ou AndroidAPS, ou mandar desligar alarme (`CONFERENCIAS_GERAL`).
  - **No site:** a resposta geral vem num cartão com borda amarela e o aviso "Resposta geral, fora do site. Feita pela IA com o que ela sabe, sem revisão dos admins. Pode ter erros: confirme no grupo antes de mudar algo.", com o cartão do grupo e o "Isso ajudou?". O botão some depois do toque.
  - **No Supabase:** vira uma linha nova com a mesma pergunta e `categoria: 'conhecimento_geral'` (ou `geral_sem_resposta`). Aparece em `assistente_para_melhorar` (motivo "resposta geral (o site não tem)", com o texto que a IA deu: bom ponto de partida para uma dúvida nova no FAQ, depois de um admin conferir), conta em `respostas_gerais` de `assistente_uso_por_dia` e fica fora de `assistente_duvidas_frequentes`.
  - **Desligar sem mexer no código:** `ASSISTENTE_RESPOSTA_GERAL=0` nas variáveis do Northflank (e reiniciar). O botão some e pedidos de páginas já abertas recebem o texto de "sem resposta geral".
- **Turnstile:** confere o token com `TURNSTILE_SECRET` antes de tudo, sem mandar o IP. Sem a chave, só funciona em `NODE_ENV=development`. No modo Managed com `appearance: 'interaction-only'`, quase sempre não aparece nada (no computador, normalmente nunca); a caixinha só aparece quando a Cloudflare desconfia.
- **Passe (07/12/2026):** cada token do Turnstile vale uma vez só, e no celular isso fazia a caixinha aparecer a cada pergunta. Agora, depois da primeira verificação, a resposta traz `passe: { valor, expiraEm }`, que vale 30 minutos e até 30 perguntas, só para o mesmo IP (`assistente/passe.js`, assinado com uma chave sorteada na memória ao iniciar; o IP não é guardado). O site guarda o passe na aba (`sessionStorage`, chave `tnd-assistente-passe`) e manda `{ pergunta, passe }` nas perguntas seguintes, também em outras páginas. Passe recusado (serviço reiniciou, trocou de rede): o site volta ao Turnstile uma vez, sozinho.
- **Tela do "não sou um robô" (07/12/2026):** sem passe (a primeira vez na aba), a confirmação começa **assim que o painel abre**: um cartão no meio do painel ("Confirmando que você é uma pessoa") com o widget da Cloudflare à vista (`appearance: 'always'`) e o formulário travado. Quase sempre a Cloudflare aprova sozinha em 1 ou 2 segundos e o cartão fecha; se ela pedir o toque, a caixinha já está na frente, antes de a pessoa começar a digitar. O script do Turnstile começa a carregar no toque do balão e não é carregado em quem não abre o assistente. Se a verificação falhar (ou faltar internet), a resposta mostra "Tentar de novo", que manda a mesma pergunta sem digitar de novo. Antes (versão de 07/12 de manhã) a verificação rodava escondida e o cartão aparecia de surpresa, com a pessoa já digitando.
- **Conteúdo:** `ASSISTENTE_CONTEUDO_URL` (padrão: o `assistente-corpus.json` do site no ar; aceita um arquivo local). Baixa ao iniciar e confere de 30 em 30 minutos se há versão nova (desde 10/12/2026; antes eram 6 horas, e uma dúvida nova da planilha demorava até 6 horas para o assistente achar). A conferência manda a etiqueta de versão (ETag) do Netlify: sem mudança, a resposta é 304, sem o arquivo. Se falhar, fica com a cópia anterior; sem nenhuma, responde 503.
- **Fluxo:** resposta fixa → busca (5 trechos) → Gemma 4 → gpt-oss-120b → modo guiado. Falha de um modelo (erro, 429, 403, 404/410, demora de 20 s, resposta vazia) pula para o próximo. Modelo com 401/403/404/410 fica de fora 1 hora; com 429, pelo `retry-after`. A Cloudflare para em 9.000 neurons no dia (UTC), contados na memória.
- **Conferência:** resposta com "extensão"/"reset", preço/venda/SUS ou cara de dose é descartada (vai para o próximo modelo); link que não existe no conteúdo sai do texto.
- **Saída:** `{ texto, links: [{titulo, url}], grupo: {titulo, url} | null, origem: 'fixa' | 'ia' | 'guiado', modelo?, categoria?, pedeContexto?, podeGeral?, geral? }`. Entrada com `geral: true` para a resposta geral. Os botões (`links`) são só as páginas do site citadas na resposta (se a IA não citou nenhuma, normalmente o site não tem a resposta, e não há botão). O `grupo` é o do aparelho citado na pergunta, o citado na resposta, o da dúvida usada ou o geral. No modo guiado (sem IA), só o do aparelho citado na pergunta ou o geral.
- **Contadores** (`docs/assistente.sql`): perguntas, fixa, IA Cloudflare, IA Groq, guiado, "ajudou" sim/não. Rota `POST /api/assistente/feedback` `{ ajudou, registro? }`.
- **Registro de uso e cotas (07/12/2026, `docs/assistente_registro.sql`):** cada pergunta vira uma linha na tabela `assistente_perguntas`, gravada sem atrasar a resposta. A linha não tem IP nem nada que ligue a pergunta a quem perguntou. Desde 10/12/2026, as perguntas da mesma conversa ficam ligadas por um número aleatório (`conversa`), criado pelo site quando a página abre e guardado só na memória dela: duas visitas da mesma pessoa viram duas conversas que não se ligam. O que fica guardado:
  - a pergunta já limpa: sem e-mail, sem links e sem números longos (telefone, CPF, cartão do SUS);
  - em emergência e dose, só a categoria, sem o texto;
  - a resposta que a pessoa viu (desde 09/12/2026), com a mesma limpeza, mas mantendo os links do próprio site, até 4.000 caracteres. Em emergência e dose, não é guardada. Serve para conferir o que a IA disse; aparece também na consulta `assistente_para_melhorar`. Espaço: uns 2 a 3 KB por pergunta, no "Database Size" do Supabase;
  - o número da conversa (as perguntas anteriores não vão junto na linha: cada uma já tem a sua);
  - o caminho da resposta, as páginas citadas, o tempo, os tokens, os neurons e o que o Groq informa que resta de pedidos no dia;
  - o voto do "Isso ajudou?": a resposta traz um `registro` aleatório e o site o manda junto com o voto.

  A própria função de gravar apaga o que passou de 90 dias. Ao ligar, o backend retoma o gasto de neurons do dia guardado ali (antes recomeçava do zero a cada reinício). O Rafael acompanha pelo painel do Supabase (Table Editor), nas consultas prontas, todas fechadas para a API:
  - `assistente_cota_hoje`: quanto resta hoje, em %, da Cloudflare e do Groq;
  - `assistente_uso_por_dia`;
  - `assistente_duvidas_frequentes`;
  - `assistente_paginas_mais_usadas`;
  - `assistente_para_melhorar`: perguntas sem IA, sem página citada ou com "não ajudou", de onde saem as perguntas novas do FAQ. Traz o número da conversa;
  - `assistente_conversas` (10/12/2026): cada conversa numa linha só, com a linha do tempo (hora, pessoa, assistente e, entre parênteses, quem respondeu, pergunta de volta, voto e o caminho quando a primeira IA falhou). Para ver a conversa de uma pergunta, copie o `conversa` dela e filtre esta consulta. As perguntas de antes de 10/12/2026 não têm conversa e ficam de fora.

  Os neurons são calculados pelos tokens e só contam o uso do site. O número exato da conta fica no painel da Cloudflare (Workers AI).
- **Testes:** `npm test` (73 testes com `node --test`, sem chamar serviços de fora). `npm run assistente:teste` roda as 45 perguntas pelo mesmo caminho da rota com os modelos de verdade e grava o relatório em `temp/assistente/`.
- **Teste das 45 perguntas pela rota (06/12/2026):** 34 respondidas pelo Gemma, 11 com texto fixo, nenhuma descartada pela conferência, tempo médio de 3,9 s, cerca de 25 neurons por pergunta (~360 perguntas por dia só com o Gemma). Ponto fraco: "trocar de celular com o sensor em uso" (o site não tem a dúvida; o Gemma respondeu sobre trocar de sensor no xDrip).

### 8.3 Site: o balão
- Botão "Pergunte ao TnD" fixo no canto, em todas as páginas (ou ao menos na home, no FAQ e nas centrais por sensor). Abre um painel em tela cheia no celular (375 px).
- Campo grande, 3 exemplos tocáveis ("Como acompanhar meu filho no meu celular?", "O sensor perdeu o sinal", "Onde baixo o xDrip?"), botão Enviar, "Procurando no site…" enquanto espera (o Gemma leva ~5 s).
- Resposta curta + links como botões + "Isso ajudou? Sim / Não" + "Não resolveu? Pergunte no grupo" (grupo do aparelho quando a busca achar um).
- Aviso fixo no painel: "As respostas tratam da tecnologia. Decisões sobre o tratamento são com a equipe de saúde. Em emergência, ligue 192."
- Sem backend, sem internet ou com erro: esconder o botão ou mostrar a busca normal do site. Nunca travar a página.
- O service worker já não guarda APIs (`sw.js`: APIs sempre pela internet); conferir que a rota nova também não é guardada.
- Modo noturno, fontes e cores do site (`main.css`). Linguagem: frases curtas, sem jargão.
- Testes: Jest para a lógica e Cypress com a API simulada (abrir, perguntar, ver links, erro de rede).

## 9. Ordem sugerida

1. Admin revisa os textos fixos (`FIXAS`).
2. Gerador `assistente-corpus.json` no site + teste.
3. Rota no backend com Gemma → gpt-oss-120b → guiado, respostas fixas, filtro, Turnstile, contadores + testes.
4. Rodar o teste das 45 perguntas contra a rota (local), com o mesmo critério da seção 6.
5. Balão no site, ligado primeiro só no ambiente de desenvolvimento (`API_BASE_URL_DEV`).
6. Admins testam com perguntas reais dos grupos (inclusive as proibidas) antes de abrir ao público.
7. Publicar e acompanhar por uma semana: contadores, memória do Northflank, neurons do dia na Cloudflare, "isso ajudou".

## 10. Em aberto (decidir com o Rafael)

- ~~Guardar as perguntas?~~ Decidido em 07/12/2026: guardar todas, limpas e sem IP, por 90 dias (seção 8.2, "Registro de uso e cotas"). O painel avisa: "As perguntas ficam guardadas por 90 dias, sem identificar quem perguntou, para melhorarmos o site."
- Nome e ícone do assistente (como "Mai" e "Lure" em outros sites).
- Textos fixos na planilha (aba "Assistente") para os admins editarem sem código?
- Em quais páginas o botão aparece.
- Ampliar `perguntas.json` com dúvidas reais recentes (sem dados pessoais) e rodar o teste todo mês.
