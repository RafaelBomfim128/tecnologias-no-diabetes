# Novas perguntas do FAQ a partir das transcrições dos vídeos

Guia para o Cowork (ou para quem for fazer o trabalho à mão). Decisão do Rafael em 07/12/2026: as transcrições dos tutoriais **não entram no assistente nem no repositório**. Elas servem de matéria-prima para escrever perguntas novas no FAQ, revisadas por um admin. O FAQ aparece no site, na busca e no assistente "Pergunte ao TnD", e é o conteúdo que o assistente mais valoriza.

## Antes de começar, leia

- [`docs/contexto/projeto-e-comunidade.md`](../contexto/projeto-e-comunidade.md): público, tom de voz e regras editoriais.
- [`docs/contexto/conhecimento-tecnico.md`](../contexto/conhecimento-tecnico.md): sensores, apps e glossário.
- [`docs/contexto/planilha.md`](../contexto/planilha.md): seção "FAQ" (colunas e formato da resposta).
- [`docs/contexto/duvidas-da-comunidade.md`](../contexto/duvidas-da-comunidade.md): o que já foi levantado e o que fica fora do FAQ.

## O que você recebe

A pasta do projeto de transcrições, **fora do repositório** (no computador do Rafael). Nada dela entra no git.

| Onde | O que tem |
| --- | --- |
| `saida/txt/` e `saida/markdown/` | Uma transcrição por vídeo, sem nenhuma revisão. O `.md` traz o link curto do site (linha "Vídeo"), o ID e se veio da legenda do YouTube ou do Whisper |
| `saida/pdf_texto/` | Texto dos PDFs dos links do site, com um `LEIA-ME.md` dizendo o que aproveitar e o que não usar em cada um |
| `saida/relatorio.csv` | Link curto → ID e título de cada vídeo |

Também recebe acesso à planilha do site: abas **FAQ**, **Tutoriais** e **Downloads**.

## O trabalho tem duas etapas

1. **Limpeza** das transcrições e dos PDFs (seção abaixo). O resultado vai para uma pasta nova, `saida/limpas/`. Os originais em `saida/txt/`, `saida/markdown/` e `saida/pdf_texto/` **não são alterados**.
2. **Perguntas do FAQ** escritas só a partir do material limpo.

## O que você entrega

1. **Os arquivos limpos** em `saida/limpas/`, um por vídeo ou PDF.
2. **Linhas novas no fim da aba FAQ, com a Situação (coluna J) = "Rascunho".** Rascunho não aparece no site, nem na busca, nem no assistente, até um admin revisar e trocar para "Publicada".
3. **Um relatório curto por lote** (formato no fim deste guia), para o admin saber o que revisar.

Trabalhe em **lotes de até 5 vídeos**. Um lote pequeno o admin consegue revisar no celular.

## Etapa 1: limpeza

O objetivo é que sobre só o que pode virar resposta do FAQ. Limpe com cuidado, mas sem inventar: o que não dá para confirmar fica marcado, não "corrigido".

Para cada transcrição ou PDF, crie `saida/limpas/<link-curto>.md` (ex.: `saida/limpas/xdrip-nightscout.md`). Se o vídeo não tiver link curto, use o ID entre colchetes do nome do arquivo.

### O que tirar ou marcar

| Tipo | O que fazer |
| --- | --- |
| **Proibido pelas regras do site** (seção "Regras de conteúdo") | **Corte o trecho inteiro.** Não resuma, não reescreva com outras palavras. Inclui: dose, correção, contagem de carboidrato aplicada a alguém, compra, preço, SUS, plano, uso do sensor além do prazo, as palavras "extensão" e "reset", burlar avisos de segurança dos apps |
| **Dado pessoal** | Corte nomes, apelidos e perfis de redes sociais (inclusive de quem apresenta o vídeo), telefones e valores de glicemia de alguém. O título de Reels do Instagram costuma trazer o perfil de quem postou: não copie |
| **Obsoleto** | Marque com `[OBSOLETO?]` e diga o motivo: versão antiga do app, tela que mudou, app ou recurso que saiu do site, endereço antigo do site (ex.: "seção Aplicativos" hoje é a página Downloads). Se tiver certeza de que não vale mais, corte |
| **Ambíguo** | Marque com `[AMBÍGUO]` quando o trecho pode ser entendido de dois jeitos, depende do modelo do celular ou da versão e o vídeo não diz qual, ou a fala está confusa. Não escolha um sentido |
| **Contradiz o FAQ** | Compare com as respostas que já estão publicadas no FAQ sobre o mesmo assunto. Se o vídeo diz uma coisa e o FAQ diz outra, marque com `[CONFLITO com: "<pergunta do FAQ>"]`. **Não decida quem está certo**: isso vai para o relatório e quem decide é o Rafael ou um admin |
| **Ruído de fala** | Tire "né", "tá", "aqui ó", "então", repetições, conversa que não ensina nada, propaganda, pedido de like ou inscrição. Arrume a pontuação. Não mude o sentido |
| **Erro de reconhecimento** | O Whisper e a legenda automática erram nomes. Corrija só quando for óbvio pelo contexto (ex.: "x dripe" → xDrip+, "jugluco" → Juggluco, "Care Link" → CareLink). Na dúvida, marque `[?]` |
| **Outro idioma** | Se o vídeo não for em português, resuma em português só os passos úteis e avise no topo do arquivo |

### Formato do arquivo limpo

```
# <título do vídeo ou do PDF>

- Link curto: <link-curto>
- Origem: <legenda do YouTube | Whisper | PDF>
- Limpeza: <data>
- Cortes: <quantos trechos, por tipo: regra, dado pessoal, ruído> (sem dizer o que era)
- Marcas: <quantos [OBSOLETO?], [AMBÍGUO], [CONFLITO], [?]>

## Assuntos
- <tópico 1>
- <tópico 2>

## Texto limpo
<texto em parágrafos curtos, um assunto por parágrafo, com as marcas no lugar>
```

Se depois da limpeza não sobrar nada útil (vídeo todo sobre algo proibido, por exemplo), crie o arquivo só com o cabeçalho e escreva "Nada aproveitável".

## O que você nunca faz na planilha

- Trocar a Situação para "Publicada". Isso é com o admin.
- Mexer em linhas que já existem. Sugestões para perguntas existentes vão no relatório.
- Preencher as colunas automáticas: C (ID), K (Atualizado em), L (Link da dúvida) e M (Ajudou?).
- Inserir, mover ou apagar colunas, em qualquer aba.
- Mexer nas abas Tutoriais e Downloads. Nelas você só lê.

## Etapa 2: perguntas do FAQ

Use só os arquivos de `saida/limpas/`. Trechos marcados com `[OBSOLETO?]`, `[AMBÍGUO]`, `[CONFLITO…]` ou `[?]` **não viram resposta** até o Rafael ou um admin decidir; eles vão para o relatório.

### 1. Veja o que já existe

- Na aba **FAQ**, leia as perguntas (A) e as palavras para busca (H), inclusive as que estão em Rascunho. O objetivo é não repetir pergunta.
- Na aba **Tutoriais**, anote o título (A), o caminho curto (B) e o link (C) de cada vídeo.
- Na aba **Downloads**, anote o título (A) e o caminho curto (B) de cada app.

### 2. Para cada arquivo limpo

1. **Confira o link curto na aba Tutoriais** (coluna B). Ele vai no "Ver também". Os PDFs também têm link curto (procure em Tutoriais e em Downloads). Se não estiver em nenhuma das abas, anote no relatório e siga em frente. Não invente caminho.
2. **Liste as dúvidas que o vídeo responde**, do jeito que uma mãe perguntaria no grupo. Exemplo: "O alarme não toca com o celular no silencioso", e não "Configuração de canais de notificação".
3. Para cada dúvida:
   - **Já existe uma pergunta igual ou bem parecida no FAQ?** Não crie outra. No relatório, sugira o que falta nela: palavras de busca, um passo, o vídeo no "Ver também".
   - **Não existe?** Escreva uma linha nova (próxima seção).
4. **Confira as regras de novo** (seção "Regras de conteúdo"). A limpeza já cortou o proibido, mas se ainda sobrar algo, pule. Não descreva esses passos, nem com outras palavras.

### 3. Assuntos que hoje faltam no FAQ (prioridade)

Se algum vídeo tratar destes assuntos, eles vêm primeiro:

- Trocar de celular com o sensor em uso.
- App da Medtrum: qual usar e como acompanhar.
- Nightscout no AndroidAPS (configuração).
- Glicemia no Android Auto (tela do carro).
- Backup das configurações do xDrip e do Juggluco antes de atualizar ou trocar de celular. Talvez baste sugerir a palavra "backup" na pergunta que já existe: "Como atualizar o xDrip ou o Juggluco sem perder as configurações?".

## Como preencher cada coluna da linha nova

| Coluna | O que escrever |
| --- | --- |
| A, Pergunta | Como a família pergunta. Curta, com o nome do aparelho ou app quando a resposta depende dele. Ex.: "Juggluco: como ver a glicemia no relógio?" |
| B, Resposta | A resposta curta, no formato simples (abaixo). De 3 a 8 passos. Tem que funcionar sozinha, sem "como vimos acima". |
| C | Vazia (automática). |
| D, Para quem quer entender mais | Opcional. O porquê, em 2 ou 3 frases. Deixe vazia se não houver nada útil. |
| E, Aparelhos | Escolha na lista suspensa. Deixe vazia se a pergunta vale para todos. |
| F, Assunto | Um da lista: Primeiros passos, Instalação e configuração, Mensagens de erro, Conexão e sinal, Alarmes, Compartilhar e acompanhar, Celulares e relógios compatíveis, Calibração e leituras, Sobre o site. |
| G, Ver também | **Caminho curto** do vídeo (coluna B de Tutoriais) e, se fizer sentido, o caminho curto do app (coluna B de Downloads), separados por vírgula. **Nunca o link do YouTube**: o caminho curto continua certo quando o vídeo é refeito ou o link muda. |
| H, Palavras para busca | Palavras que a pessoa digitaria e que não estão na pergunta: sinônimos, nome popular, nome com e sem espaço, erro de digitação comum, a mensagem de erro que aparece na tela. Ex.: "x drip, xdrip+, backup, copia de segurança, exportar". |
| I, Destaque | Vazia. Quem decide é o admin. |
| J, Situação | **Rascunho**. |
| K, L, M | Vazias (automáticas). |

### Formato simples da resposta (coluna B)

```
1. Abra o app            → passo numerado
- Opção                  → lista
Atenção: texto           → caixa amarela (também "Importante:" e "Cuidado:")
Dica: texto              → caixa verde
**Configurações**        → negrito
linha em branco          → novo parágrafo
```

Exemplo só de forma (troque o que está entre `< >`; não copie como conteúdo):

```
Isso acontece quando <causa, em palavras simples>.

1. Abra o **<nome do app>**.
2. Toque em **<menu › opção>**, com o nome igual ao da tela.
3. <próximo passo>.

Dica: <atalho ou cuidado útil>.
```

## Como escrever (tom de voz)

- Português do Brasil, simples e acolhedor. Trate a pessoa por "você".
- Frases curtas, um passo por linha. Nome dos botões e menus **exatamente** como aparecem no app, em negrito.
- Explique o termo técnico na primeira vez ("celular mestre: o que fica perto do sensor").
- Sem alarmismo e sem promessa. Quando depende do modelo do celular ou da versão do app, diga isso.
- **Reescreva, não copie.** Fala de vídeo tem "né", "aqui ó", "clica aqui". Escreva como texto, com suas palavras. Não cole trechos longos da transcrição.
- Se o vídeo parecer antigo (tela diferente, versão velha do app), escreva só o que vale de forma geral e avise no relatório.

## Regras de conteúdo (se o vídeo fala disso, pule)

- **Nada de compra:** onde comprar, preço, venda, cupom, nem como conseguir sensor pelo SUS ou pelo plano de saúde.
- **Nada de tratamento:** dose, correção, contagem de carboidrato aplicada a alguém, mudança de tratamento. Se a dúvida encosta nisso, a resposta manda conversar com a equipe de saúde.
- **Prazo oficial do sensor:** nada sobre usar o sensor além do prazo do fabricante, e **as palavras "extensão" e "reset" não aparecem** em nenhuma coluna.
- **Segurança dos apps de saúde:** não ensine a burlar avisos de segurança (ex.: fazer o AndroidAPS achar que o sensor é outro para não mostrar o aviso de fonte não confiável).
- **Garantia:** durante o prazo oficial do sensor, a orientação é usar o app oficial, porque a troca em garantia pode não ser aceita se o problema acontecer com outro app. Redação neutra, sem assustar.
- **Apps só de origem conhecida:** Play Store, App Store ou GitHub oficial. App que só aparece no vídeo e não está na aba Downloads vai para o relatório, não para a resposta.
- **Privacidade:** nenhum nome, telefone, foto ou dado de saúde de ninguém. Também não cite o nome de quem apresenta o vídeo. Se a transcrição mostrar a glicemia de uma pessoa, não use o número.

## Relatório do lote

Uma tabela por lote, para o admin revisar:

| Vídeo ou PDF (caminho curto) | Limpeza | Linhas novas no FAQ | Sugestões para perguntas que já existem | Para decidir |
| --- | --- | --- | --- | --- |
| `xdrip` | 3 cortes (ruído), 1 por regra | "Como fazer backup do xDrip?" | "Como atualizar o xDrip…": incluir "backup, exportar" em H | `[OBSOLETO?]` tela de 2024 no menu de configurações |
| `smart2-xdrip` | 2 cortes (ruído) | — | — | `[CONFLITO com: "Qual fonte de dados escolher no xDrip?"]`: o vídeo indica outra opção |
| (sem caminho) | — | — | — | Vídeo não está na aba Tutoriais |
| `juggluco` | Nada aproveitável | — | — | — |

Na coluna "Para decidir", copie cada marca com uma frase de contexto, para quem decide não precisar abrir a transcrição.

## Checklist do admin antes de trocar para "Publicada"

1. A pergunta está do jeito que as famílias perguntam?
2. Os passos batem com a tela do app hoje? (Se puder, confira no celular.)
3. Nenhuma regra de conteúdo foi quebrada, e as palavras "extensão" e "reset" não aparecem?
4. O "Ver também" usa caminho curto e o botão aparece na página da dúvida depois de publicar? Se o caminho estiver errado, a aba Publicar mostra um aviso.
5. Aparelhos e Assunto preenchidos?
6. Troque J para "Publicada" e publique pela aba Publicar. O assistente passa a usar a pergunta nova em até 30 minutos depois de o site ser publicado.
