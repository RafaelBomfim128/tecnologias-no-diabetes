# Projeto e comunidade

O Tecnologias no Diabetes (TnD) existe para que qualquer família consiga instalar, configurar e entender a tecnologia do diabetes tipo 1 sem pagar nada e sem precisar entender de informática.

## A comunidade

- **Grupos de WhatsApp** organizados por aparelho ou assunto: geral, Libre, Smart 2.0, Sibionics, Accu-Chek, AnyTime, xDrip/Zukka, MiniMed 780G, Medtrum e um grupo "Vale (quase) tudo". Alguns aparelhos têm mais de um grupo (quando um lota, abre outro).
- **Administradores voluntários** respondem dúvidas, gravam vídeos, mantêm a planilha do site e moderam os grupos. Eles não são programadores.
- **Vídeos no YouTube** feitos pelos admins (aplicação de sensor, instalação de apps, calibração, compartilhamento, Nightscout…). Os tutoriais do site são, em grande parte, links para esses vídeos.
- **Ferramentas próprias:** gerador de QR Code para Sibionics e Smart 2.0 no Juggluco, testador de Nightscout, visualizador de glicemias em tabela, além de projetos parceiros (painel TnDScout, VitalDiary, criação de Nightscout grátis).

## Quem usa o site

| Quem | Como chega | O que precisa |
| --- | --- | --- |
| Mães e pais "pâncreas" (maioria, mais de 90%) | Link no grupo do WhatsApp, pelo celular | Achar o vídeo ou o passo a passo certo para o aparelho do filho, rápido |
| Pessoas com DM1 adultas | Busca no Google ou indicação | Configurar apps, relógio, Nightscout |
| Admins da comunidade | Planilha do Google (computador ou app no celular) | Publicar links, vídeos, dúvidas e avisos sem mexer em código |

Muitos chegam preocupados: o sensor perdeu o sinal à noite, o alarme não tocou, o seguidor parou de atualizar. O site precisa levar à resposta em poucos toques.

## Tom de voz

- Português do Brasil, simples, acolhedor e direto. Trate a pessoa por "você".
- Frases curtas. Um passo por linha. Nome dos botões e menus exatamente como aparecem no app, em negrito quando ajudar (ex.: **Configurações › Bateria**).
- Explique o termo técnico na primeira vez ("celular mestre: o que fica perto do sensor").
- Nada de alarmismo, nem de promessa. Quando depende do aparelho, diga isso.
- Os textos do site e da planilha usam a mesma voz; a aba "Como usar" da planilha é escrita para admins leigos.

## Regras editoriais

1. **Neutralidade comercial:** sem lojas, preços, cupons ou indicação de venda. Sem orientação sobre SUS ou plano de saúde.
2. **Não é orientação médica:** nada de dose, correção, contagem de carboidrato aplicada a uma pessoa, ou mudança de tratamento. Quando o assunto encosta nisso, a resposta manda conversar com a equipe de saúde.
3. **Duração oficial dos sensores:** o site segue o prazo de cada fabricante. Não publique conteúdo sobre usar o sensor além do prazo e não use as palavras "extensão" e "reset". Quando um vídeo mostra algo assim, o texto do site não descreve esses passos.
4. **Segurança dos apps de saúde:** não ensine a burlar avisos de segurança (por exemplo, fazer o AndroidAPS achar que o sensor é outro para não mostrar o aviso de fonte não confiável).
5. **Apps fora das lojas:** o site indica só apps com origem conhecida (Play Store, App Store, GitHub oficial). Apps distribuídos por terceiros sem código aberto ou sem vídeo da comunidade não entram (ex.: CGM Bridge ficou de fora por decisão do Rafael).
6. **Garantia:** durante o prazo oficial do sensor, a orientação é usar o app oficial, porque a troca em garantia pode não ser aceita se o problema acontecer com outro app. Sempre com redação neutra.
7. **Privacidade:** nenhum nome, telefone ou detalhe de saúde de pessoas reais em textos, prints, exemplos, testes ou commits. Prints de celular vão com os dados cortados.
8. **Fontes:** fatos técnicos (idade mínima, duração, resistência à água) vêm da bula, do site do fabricante ou de vídeo oficial. Quando há só uma fonte, a resposta manda conferir a bula.

## O que o site tem

| Área | Página | Conteúdo |
| --- | --- | --- |
| Início | `index.html` | Busca, atalhos, sensores, grupos, novidades |
| Baixar | `downloads.html` | Apps (Play Store, App Store, GitHub), com copiar link |
| Tutoriais | `tutoriais.html`, `item-tutorial-<categoria>.html`, `item-tutorial-total.html` | Vídeos por categoria; cada categoria é uma "central" do aparelho (grupo, apps, ferramentas, dúvidas e tutoriais) |
| Dúvidas | `faq.html`, `duvida-<endereço>.html` | FAQ com busca, filtros, mais procuradas e uma página por dúvida |
| Ferramentas | `ferramentas.html` e uma página por ferramenta | QR Code, testador de Nightscout, glicemias em tabela, links parceiros |
| Grupos | `grupos.html`, `/grupo-<nome>` | Grupos do WhatsApp; o link curto leva ao primeiro grupo aberto |
| Materiais | `conteudos-uteis-categorias.html` e páginas por categoria | PDFs (educação, escola, cartões de identificação, área kids…) |
| Quiz | `quiz.html` | Dois quizzes, Diabetes e Tecnologias no diabetes, cada um com ranking do dia e do mês |
| Avisos | `notificacoes.html`, `detalhes-aviso-<id>.html` | Avisos da comunidade (sino com contador de não lidos) |

## Pessoas e papéis

- **Rafael:** dono da planilha, do código, do Netlify, do Supabase e do backend. Decide arquitetura e regras. Edita os workflows do GitHub.
- **Admins:** editam a planilha e publicam pela aba Publicar. Têm acesso de editor; textos fixos e colunas automáticas ficam bloqueados para eles.
- **Conta de serviço do Google:** usada pelo build para ler a planilha e gravar as colunas automáticas.
