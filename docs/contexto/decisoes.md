# Decisões tomadas

Registro do que foi decidido e por quê, para ninguém desfazer sem querer. Quem decide é o Rafael. Antes de mudar algo desta lista, pergunte a ele. Registre decisões novas no topo da seção do mês, sempre com a data.

O histórico completo do redesign está no documento "Plano de modernização do site" (projeto do Claude), e o do FAQ no "Plano do FAQ".

## Dezembro de 2026

### Assistente com IA (07/12)
- **As perguntas ao assistente são guardadas, sem identificar quem perguntou.** O Rafael quer ver as maiores dúvidas e quanto das cotas grátis é gasto por dia.
  - **Por que guardar todas:** só as sem resposta não mostrariam as dúvidas mais comuns.
  - **Proteções:**
    - sem IP e sem as perguntas anteriores da conversa;
    - e-mails, links e números longos são tirados antes de guardar;
    - em emergência e dose, só a categoria (o texto pode trazer dado de saúde);
    - cada linha é apagada depois de 90 dias;
    - a tabela e as consultas ficam fechadas para a API: só o painel do Supabase vê.
  - **Aviso:** o painel do assistente diz isso a quem pergunta.
  - **Espaço:** cabe no Supabase grátis, com cerca de 45 MB em 90 dias a 500 perguntas por dia.
- **Transcrições dos vídeos viram perguntas do FAQ, não conteúdo do assistente.** Na planilha não dá: links mudam e vídeos são refeitos, e manter uma coluna de transcrição ao lado daria muito trabalho. Uma pasta no repositório ficaria velha sem ninguém perceber, só o Rafael conseguiria manter, o texto falado é confuso e o filtro de palavras não pega tudo. Além disso, o `assistente-corpus.json` é público. O FAQ é revisado pelos admins, aparece também no site e na busca, e o "Ver também" usa o caminho curto, que continua certo quando o vídeo muda. O assistente continua igual: mesmo custo e mesma velocidade. As transcrições ficam fora do repositório. Guia: [`docs/cowork/faq-a-partir-de-transcricoes.md`](../cowork/faq-a-partir-de-transcricoes.md).

## Novembro de 2026

### Materiais e direitos autorais (30/11)
- **Só hospedamos o que pode ser copiado.** Licença aberta (Creative Commons, inclusive com NC, SA e ND), autorização escrita de reprodução no próprio PDF ou autorização do autor particular. Pedido do Rafael depois de conferir a lista de candidatos. O Rafael confirmou ter autorização de Marina Barros, Nanda, Mãe de 2, Gabi Feiden e Diabética Tipo Ruim.
- **O resto vira link para o site oficial, com a capa no card.** Os PDFs da SBD (incluindo o Manual de Contagem de Carboidratos), o consenso de diabetes gestacional de 2019 e os do ICD ("Todos os direitos reservados" no site do ICD) trazem direitos reservados. O endereço antigo de cada PDF redireciona para o link oficial.
- **KiDS (IDF): link para o PDF oficial em português no site da IDF**, um arquivo com as 4 partes (equipe da escola, familiares de alunos com diabetes, familiares e alunos). O próprio pacote diz que não deve ser distribuído sozinho, e a página da IDF pede um formulário de autorização para publicar os materiais em sites. Ficaram 2 cards: um em Conscientização nas Escolas e o dos alunos na Área Kids.
- **Cartão da Medtronic:** trocado pelo cartão oficial em português e inglês, no site da Medtronic.
- **Saíram sem link** (nenhum link oficial público encontrado): guia de bolso da Roche, gibi da Turma da Mônica (Novo Nordisk), manual da ADJ para influenciadores e e-book da Super Saudável. Voltam se o autor autorizar por escrito.
- **AADIRS saiu** (cartão de identificação DM1 e programa de educação em diabetes tipo 1): sem autorização confirmada e sem licença no PDF. Falta de aviso de direitos no arquivo não libera a cópia. Pedido do Rafael.
- **Mais 2 links do ICD**, a pedido do Rafael: Diário de registro de glicemia (em Diversos) e Diabetes na escola: manual para a educação física escolar (em Conscientização nas Escolas). As capas foram feitas a partir do PDF oficial, porque o arquivo não fica no site.
- **Cada card mostra a fonte e a licença**, com link para a página original e para o texto da licença, como as licenças CC pedem. Nos materiais de autores da comunidade, o nome do autor já está no título.
- **17 PDFs novos (eduCAPES, Ministério da Saúde, Zenodo, Atena)** comprimidos com Ghostscript `/ebook` antes de entrar (96 MB viraram 38 MB). Quando a compressão ganha menos de 10%, fica o arquivo original.

### Quiz, FAQ e garantia (29/11)
- **Dois quizzes, ranking separado.** A pessoa escolhe Diabetes ou Tecnologias no diabetes antes de começar. Cada quiz tem o próprio ranking, escolhido por abas acima de Hoje/Este mês, para a linha do ranking não ganhar mais uma informação (nada de rolar para o lado). O backend guarda a categoria na sessão e no ranking; o site antigo continua funcionando (sem categoria, conta como diabetes).
- **"Nova rodada" volta para a escolha do quiz**, já marcado com o último jogado.
- **Assistente de troca em garantia** (`/garantia`), a partir da dúvida mais comum nos grupos: o sensor falhou, e agora? Escolhas do Rafael: contatos numa aba nova da planilha (Atendimento), não no código, para os admins atualizarem sem programador. O que ficou decidido no desenho:
  - Nada sai do celular até a pessoa tocar em enviar: sem backend, sem guardar dados do paciente fora do aparelho. O nome de quem usa o sensor é opcional.
  - O canal principal de cada fabricante vira o botão azul; WhatsApp e e-mail levam o texto pronto, e a ligação usa a mensagem como roteiro.
  - O alerta sobre Juggluco e outros apps no lugar do oficial fica visível no formulário, porque o fabricante pode negar a troca.
  - O FAQ aponta para o assistente pelo "Ver também" (dúvidas "O sensor falhou antes do prazo" e "Como falar com o SAC"), que passou a aceitar ferramentas do site.
- **SAC dos sensores no FAQ**, numa pergunta só, com os contatos oficiais conferidos em 11/2026 (o do AnyTime foi passado pelo Rafael). Números, e-mails e links do WhatsApp viram links que ligam, abrem o e-mail ou a conversa.

### Publicação e infraestrutura
- **29/11 — Bloqueio de edição na planilha.** `protegerPlanilha` deixa só o dono e a conta de serviço editarem a aba Como usar, Publicar A1:B2, A4:A9, A11:B45, Downloads E, Tutoriais F e FAQ L:M. O Rafael continua podendo editar tudo. O build regrava as colunas automáticas a cada publicação, então algo apagado volta na próxima.
- **29/11 — Conferência semanal de links, com resultado na planilha.** Fica na aba "Links com problema", e não em issue do GitHub nem em e-mail, porque a planilha é onde os admins já trabalham. Roda segunda às 10h17 (horário de Brasília) e também à mão.
- **28/11 — Avisos do build na aba Publicar** (A11:A41). Os admins não abrem o GitHub, então o build escreve na planilha o que deu errado (linha pela metade, "Ver também" com caminho que não existe, imagem que não baixou). Não grava em `read_only` nem no modo offline.
- **28/11 — Sem prévia antes de publicar.** A ideia foi recusada pelo Rafael.
- **28/11 — `dist/` separado de `public/`.** `public/` guarda só os arquivos fixos feitos à mão. O build gera tudo em `dist/` (fora do git), que é a pasta publicada no Netlify. As páginas ficam na raiz de `dist/`, sem subpastas como `/duvidas/`, para manter os endereços.
- **28/11 — PDFs pelo Cloudflare Pages, mais tarde.** O plano do Netlify tem 100 GB de banda por mês, com corte. A troca só acontece depois que o site novo estiver no ar.
- **28/11 — Cypress enxuto.** Um job só, sem `cypress-split`, com `NODE_ENV: read_only` para os testes não gravarem na planilha de produção. Os testes conferem o funcionamento das páginas, não cada link da planilha.
- **28/11 — Planilha restrita.** Acesso geral "Restrito". O build lê com a conta de serviço. A consulta `gviz` pública deixou de funcionar, e é esperado. A aba Parametros, antiga, ficou oculta.
- **27/11 — Publicar por caixa de seleção.** O app da Web público "EXECUTAR" devolvia o token do GitHub para quem tivesse o link: foi arquivado e o token, revogado. No lugar entrou a aba Publicar com um gatilho instalável que roda com a conta do Rafael. Não há publicação automática de madrugada.
- **27/11 — Links curtos com 302**, não 301, para o navegador não guardar o destino antigo quando o link muda na planilha.

### Dados e privacidade
- **Sem IP guardado.** Os contadores ficam numa tabela `contadores` do Supabase, só com totais. Os votos do "Isso ajudou?" também não guardam quem votou.
- **Conversa com o assistente ligada por um número aleatório (10/12/2026).** Antes, cada pergunta ao assistente ficava solta no Supabase, sem nada que a ligasse às outras. Para entender onde ele se perde, o Rafael decidiu ligar as perguntas da mesma conversa (coluna `conversa`, consulta `assistente_conversas`). O número é aleatório, criado quando a página abre e guardado só na memória dela: não identifica a pessoa e não liga visitas diferentes. Continua sem IP e com a mesma limpeza e os mesmos 90 dias.
- **Conversas dos grupos não entram em nenhum lugar.** Nem no repositório, nem na planilha, nem no FAQ. Só dúvidas agregadas, sem nomes, telefones ou detalhes de saúde.

### Conteúdo e site
- **27/11 — FAQ novo** (fases A a E). Perguntas tiradas das conversas, da lista dos admins e de fontes oficiais. Dois níveis de resposta, página própria por pergunta, "Ver também" e "Isso ajudou?". As colunas A a C da aba FAQ não mudam, porque o site antigo lê `FAQ!A:C`. O ID (coluna C) é gerado uma vez e nunca muda, porque links antigos `faq.html?id=` dependem dele.
- **27/11 — Fora do FAQ:** onde comprar, SUS e plano de saúde, cálculo de dose e apps sem fonte confiável. Ver [duvidas-da-comunidade.md](duvidas-da-comunidade.md).
- **27/11 — Caminho curto opcional nos Tutoriais.** Se a coluna B ficar vazia, o build cria o caminho a partir do título e grava na planilha.
- **26/11 — Conteúdo continua no Google Sheets.** É o que os admins sabem usar. Ganharam mais recursos: as abas Categorias, Grupos e Como usar e listas suspensas.
- **26/11 — Identidade visual.**
  - Fotos oficiais dos aparelhos sobre a cor da marca; as cores das marcas não mudam.
  - Fontes Atkinson Hyperlegible Next e Nunito, pensadas para leitura fácil.
  - Modo noturno em todas as páginas.
  - Nenhum gráfico atrás de textos.
- **26/11 — Central por sensor.** As páginas `item-tutorial-*.html` reúnem grupo, apps, ferramentas, dúvidas e tutoriais do aparelho.
- **26/11 — Endereços antigos continuam valendo.** `downloads.html`, `item-tutorial-*.html`, `faq.html?id=`, `/xdrip` e os outros links curtos circulam nos grupos há anos.
- **26/11 — Celular primeiro.** Downloads e tutoriais em 2 colunas no celular, com títulos completos, sem cortar com "…".
- **Regra fixa:** não inserir nem mover colunas em Downloads e Tutoriais. O build grava nas colunas E e F e o site antigo depende das posições. Colunas novas só no fim.

## Em aberto
- Ideia de "não encontrei o que procurava" na busca: sem decisão.
- Live com os admins antes do site novo ir ao ar: roteiro pronto, data a definir.
