# Conhecimento técnico do domínio

O que alguém precisa saber sobre sensores, apps e fluxos de dados para entender o conteúdo do site e as dúvidas da comunidade. Estado de novembro de 2026: apps e sensores mudam rápido, então confira a versão atual antes de escrever passo a passo novo.

## Glossário

| Termo | O que é |
| --- | --- |
| CGM / sensor | Sensor de glicose contínua, colado na pele (braço ou abdômen), que mede a glicose no líquido entre as células (fluido intersticial) |
| App oficial | O app do fabricante (LibreLink, Smart CGM, Sibionics, Yuwell Anytime…) |
| Celular mestre | O celular que fica perto do sensor e recebe as leituras direto dele, por Bluetooth |
| Celular seguidor | O celular de quem acompanha à distância (mãe no trabalho, avó, escola), pela internet |
| xDrip+ | App gratuito e de código aberto para Android que junta as leituras, alarmes, gráficos e envios numa tela só |
| Juggluco / JugglucoNG | Apps para Android que conversam direto com o sensor no lugar do app oficial |
| Fonte de dados | De onde o xDrip recebe as glicemias (outro app, o sensor, a nuvem) |
| Nightscout | "Nuvem" pessoal com as glicemias, acessível por um link; serve para seguidores, iPhone, relógios e médicos |
| API Secret | A senha do Nightscout |
| Calibração | Informar ao app um valor de ponta de dedo para ele ajustar a leitura do sensor |
| Aquecimento | O tempo após aplicar o sensor até as primeiras leituras (geralmente 60 minutos) |
| Faixa-alvo | 70–180 mg/dL, usada nos gráficos e relatórios do site |
| AndroidAPS (AAPS) | App de código aberto que faz o "loop": ajusta a bomba de insulina a partir das glicemias |
| Play Protect | Proteção do Android que bloqueia apps instalados fora da Play Store |

## Sensores

| Sensor | App oficial | Outros caminhos no Android | Seguidor | Observações |
| --- | --- | --- | --- | --- |
| FreeStyle Libre 1 | LibreLink (leitura por NFC, encostando o celular) | Transmissor MiaoMiao ou Bubble + xDrip (fonte "Libre Bluetooth") | — | Bubble Mini trava: encostar o ímã da caixa na ranhura por uns 30 s até a luz acender |
| FreeStyle Libre 2 Plus / 3 Plus | LibreLink (ativação só por NFC) | LibreLinkUp + GlucoDataHandler → xDrip; ou Juggluco depois de ativar pelo LibreLink | LibreLinkUp (precisa de outro e-mail) | Com o Juggluco, é preciso "Forçar parada" no LibreLink |
| Sibionics GS1 | Sibionics | Juggluco ou JugglucoNG (QR Code da caixa; o site gera o QR Code) | Pelo app oficial ("Cuidados da saúde") | No FAQ, quem quer o xDrip usa o Juggluco; o app oficial não envia ao xDrip |
| Smart 2.0 (Medlevensohn) | Smart CGM (Android 10+, iOS 14+) | Companion App no xDrip; Juggluco/JugglucoNG | Pelo app oficial: até 20 seguidores, por e-mail | Leitura a cada 60 s, até 15 dias, a partir de 2 anos, sem NFC; aquecimento de 60 min |
| AnyTime 5 Pro (Yuwell) | Yuwell Anytime | JugglucoNG; envio do app oficial ao xDrip (fonte "640G / EverSense") e ao Nightscout | Pelo app oficial | Ativação por NFC ou pelo QR Code da tampa; divulgação fala em 16 dias e leitura a cada 3 min (conferir) |
| Accu-Chek SmartGuide | App oficial da Roche | Ver a dúvida no FAQ | Ver a dúvida no FAQ | Lista oficial de celulares compatíveis na loja da Roche |
| G-Tech Sense | App oficial | — | O app de seguidor indicado não aparece nas lojas do Brasil (11/2026) | Grupo e conteúdo ainda pequenos |

Bombas com grupo próprio: **MiniMed 780G** (Medtronic; app MiniMed Mobile, com lista oficial de celulares) e **Medtrum** (o JugglucoNG aceita o sensor Medtrum pelo número de série).

## Apps

### xDrip+
- Android, código aberto. Não está na Play Store: o site indica o **xDrip Nightly** do GitHub (aba Downloads). O Smart 2.0 pelo Companion App precisa de um xDrip lançado a partir de 01/2026.
- Ao abrir pela primeira vez: ignorar o aviso de "app antigo", permitir notificações, Concordo e Salvar.

| Situação | Fonte de dados no xDrip |
| --- | --- |
| Libre 1 com MiaoMiao ou Bubble | Libre Bluetooth |
| Smart 2.0 com o app oficial | Companion App |
| Juggluco ou JugglucoNG | Libre (patched App) |
| Libre 2 Plus pelo LibreLink, LibreLinkUp e GlucoDataHandler | Libre (patched App) |
| AnyTime pelo app oficial | 640G / EverSense |
| Celular seguidor de outro xDrip | xDrip Sync Follower (QR Code do mestre) |

- Alarmes: Configurações › Alertas e alarmes › Níveis glicêmicos de alerta.
- Nightscout: Configurações › Envio para nuvem › Sincronização Nightscout › URL base.
- AndroidAPS: o xDrip envia as glicemias; no AAPS, Configurador › Fonte de BG.

### Juggluco e JugglucoNG
- **Juggluco (tradicional):** na Play Store. Para mandar ao xDrip: Menu › Definições › Exchange data › Patched Libre › Guardar. Calibração a partir da versão 10.00.
- **JugglucoNG (hoje Glucy):** mudou de nome em 12/2026; nos textos do site e da planilha, escreva "Glucy (antigo JugglucoNG)". O **nome da categoria** continua "JugglucoNG" (coluna A da aba Categorias), porque o endereço da página e as listas dependem dele; o que aparece no site é o título (coluna B). Desde 09/2026, baixado do GitHub (aba Downloads). Aceita Sibionics, Medtrum, AiDEX/Smart e AnyTime. Para o xDrip: Definições › Patched Libre. Em Definições › Ligação e transferência, ligar a prioridade de ligação alta. Em Partilha › Aplicações neste telemóvel, escolher para onde enviar (xDrip, AndroidAPS, GlucoDataHandler). Tem app no relógio, modo seguidor e cópia de segurança.

### Outros
- **GlucoDataHandler** (Play Store): recebe do LibreLinkUp e de outros apps e mostra no relógio, em widgets e envia ao xDrip.
- **Zukka** (App Store): é o xDrip4iOS. No iPhone, serve como seguidor de quem usa xDrip, pelo Nightscout (Definições › CGM › modo seguidor › Nightscout › URL e API Secret). "Nightscout" verde acima de Início = funcionando.
- **AndroidAPS:** loop com bomba; tem "Objetivos" (etapas de liberação), funciona também com canetas, mostra triângulos de alerta na tela inicial. O site explica o uso, nunca doses.

## Celular mestre e seguidor

Formas de acompanhar à distância, da mais simples para a mais completa:
1. **Compartilhamento do app oficial** (Smart, Sibionics, AnyTime; Libre pelo LibreLinkUp).
2. **xDrip seguidor sem Nightscout:** no mestre, Configurações › Sincronização › Ser mestre de seguidor › Mostrar QR Code; no seguidor, fonte "xDrip Sync Follower" › Configurar automaticamente.
3. **Nightscout:** o mestre envia para a nuvem; seguidores, iPhone (Zukka), relógios e médicos leem pelo link.

iPhone como mestre: só com o app oficial (Smart, Sibionics…). Juggluco, JugglucoNG e xDrip são só Android.

## Nightscout

- Criar de graça: ferramenta "Criar Nightscout grátis" (usa Cloudflare; senha de 12 caracteres ou mais, só letras e números; guardar o link e a senha, que não aparecem de novo). O vídeo antigo com fly.dev está desatualizado.
- O site tem o **Testar meu Nightscout** (lista de verificações e resultado para mandar no WhatsApp, sem endereço nem senha) e o **Glicemias em tabela** (período, média, faixa 70–180, gráfico por dia e PDF).
- Para o médico: mandar o link do Nightscout e a senha.

## Instalar apps fora da Play Store

1. Permitir instalar de fontes desconhecidas quando o celular pedir.
2. Se aparecer "O aplicativo foi bloqueado para proteger seu dispositivo": desativar o Play Protect (Play Store › foto do perfil › Play Protect › engrenagem › desligar "Verificar apps com o Play Protect"), baixar de novo e instalar. Quando perguntar se quer ativar o Play Protect, tocar em Recusar. Dá para religar depois pelo mesmo caminho.
3. Antes de abrir, segurar o ícone › Informações do app: Permissões › Dispositivos por perto › Permitir; desligar "Pausar atividade no app se não usado"; Bateria › Não restrito.
4. "App não instalado" costuma ser versão antiga com assinatura diferente, ou falta de espaço.

O app que fecha sozinho em segundo plano é uma das maiores causas de perda de sinal: Xiaomi e Samsung exigem ajustes extras de bateria.

## Leituras, calibração e alarmes

- Sensor e ponta de dedo não batem exatamente: o sensor mede outro líquido e tem atraso de 5 a 15 minutos. Os admins consideram aceitável até cerca de 20% de diferença.
- Primeiras horas do sensor costumam ser instáveis. "Hipos" falsas de madrugada podem ser compressão do sensor ao deitar sobre ele.
- Calibrar só com a glicemia estável (seta reta), longe de refeições e doses, de preferência depois do primeiro dia. No Smart 2.0: opcional, só com diferença acima de 20%, nunca nas primeiras 6 horas (o fabricante recomenda esperar 24).
- Alarmes do app oficial do Smart seguem o modo do celular: no silencioso, só vibram.

## Escola, viagem e garantia

- **Escola:** a Lei 15.100/2025 permite o celular na escola para atender condições de saúde; cada rede de ensino define o documento exigido. O site tem materiais para levar à escola.
- **Aeroporto, raio-x e ressonância:** seguir a bula do sensor.
- **Troca em garantia (Smart, 11/2026):** o SAC pede print do erro, foto da caixa, foto do sensor aplicado e nota fiscal. Problema de entrega se resolve com a loja.
