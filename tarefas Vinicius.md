# Tarefas — Vinicius de Morais Franzen Cordeiro

**Responsabilidade:** Busca por endereço/região (texto e voz) e Filtros de busca
**Requisitos:** RF03, RF07, RF16 (RNF01, RNF02, RNF09)
**Branch:** `feature/vinicius-busca-filtros`

## Contexto
Você faz o fluxo "quero estacionar perto do meu destino": o usuário digita um endereço, o app geocodifica, recentra a busca nesse ponto e permite refinar com filtros. Sua parte **estende** a rota `GET /parkings` e o mapa/lista que o Artur constrói. Combinem cedo o contrato dos parâmetros.

## Dependências
- **Precisa de:** rota `GET /parkings` e tabela `parkings` (Artur); tabela `parking_hours` (Vitor) para o filtro "aberto agora"; middleware JWT (Lucas).
- **Enquanto isso:** trabalhe com dados mockados no app e teste os filtros com SQL direto no Supabase.
- **Entrega para:** Artur (a Home passa a aceitar um ponto de busca e filtros).

## 1. Contrato dos parâmetros (combinar com o Artur no primeiro dia)
`GET /parkings` aceita, além de `lat`, `lng` e `radius`:

| Param | Tipo | Regra |
|---|---|---|
| `maxPrice` | número | preço máximo por hora |
| `status` | `disponivel` \| `poucas_vagas` \| `lotado` (repetível ou separado por vírgula) | filtra pelo status calculado |
| `openNow` | `true`/`false` | só estacionamentos abertos no momento |
| `radius` | metros | já existe, vira o filtro de distância |
| `sort` | `distance` \| `price` | opcional; padrão `distance` |

Registrar o contrato em um comentário no topo da rota ou em `backend/README.md`. _(`backend/routes/parkings.js` e `backend/README.md`)_

## 2. Backend (Express)
- [x] Estender o handler de `GET /parkings` para aplicar os filtros acima. _(`backend/routes/parkings.js` + `backend/lib/parkingFilters.js`)_
- [x] **Validação** de todos os params (tipo, faixa, valores permitidos), retornando `400` com mensagem clara. Nada de interpolar string em SQL: usar parâmetros.
- [x] **Filtro de status:** reutilizar a função de status do Artur (não duplicar a regra). _(`backend/lib/parkingStatus.js`)_
- [x] **Filtro "aberto agora":** comparar o dia da semana e a hora atual com `parking_hours`, no fuso do projeto (definir e documentar, ex.: `America/Sao_Paulo`). Cuidar do caso de horário que passa da meia-noite e de estacionamento 24h. _(`backend/lib/hours.js`, incluindo cobertura do último minuto `23:59` em 24h)_
- [x] **Geocodificação:** a chamada ao Nominatim pode ser feita pelo app ou por uma rota `GET /geocode?q=` no backend. Recomendado no backend, para mandar o `User-Agent` exigido pelo Nominatim e limitar chamadas. A política de uso pede no máximo 1 requisição por segundo, então aplicar *debounce* no app e *rate limit* na rota. _(`backend/routes/geocode.js` + `backend/lib/nominatim.js` com fila serializada `>= 1,1 s`, cache TTL de 5 min e `express-rate-limit`)_
- [x] Resposta de `/geocode`: lista de até 5 itens `{ label, lat, lng }`, restrita ao Brasil (`countrycodes=br`).
- [x] Tratar erro/timeout do Nominatim sem derrubar a rota. _(`AbortSignal.timeout(6000)` retornando `502`/`504` padronizado)_

## 3. App (Expo)
Conferir a versão do `expo` no `package.json` e a doc dessa versão antes de usar APIs novas.

- [x] **Barra de busca** no topo da Home (combinar o encaixe com o Artur), com ícone de busca e botão de limpar. _(`src/components/address-search-bar.tsx`)_
- [x] Digitação com *debounce* (~500 ms) e mínimo de 3 caracteres antes de consultar.
- [x] **Lista de sugestões** abaixo da barra, com estado de carregando e "nenhum endereço encontrado".
- [x] Ao escolher uma sugestão: guardar o ponto de busca, recentrar o mapa e recarregar `GET /parkings` com `lat`/`lng` do destino.
- [x] Indicar visualmente que a busca está centrada no destino (ex.: chip "Perto de: <endereço>" com X para voltar à localização atual) e marcar o destino no mapa. _(`AddressSearchBar` + marcador azul em `src/components/parking-map.tsx`)_
- [x] **Modal/bottom sheet de filtros** com: distância (slider ou opções 500 m / 1 km / 2 km / 5 km), preço máximo, disponibilidade (chips: Disponível, Poucas vagas) e switch "Aberto agora" + ordenação por distância/preço. _(`src/components/parking-filters-modal.tsx`)_
- [x] Botões **Aplicar** e **Limpar filtros**; mostrar um contador de filtros ativos no botão que abre o modal.
- [x] Estado de busca/filtros compartilhado com a Home (contexto ou *params* de rota). Combinar com o Artur onde ele fica. _(`src/hooks/use-parking-search.tsx` em `src/app/(tabs)/_layout.tsx`)_
- [x] Resultado vazio com sugestão ("tente aumentar a distância").
- [x] Reutilizar `ParkingCard` e `StatusBadge` do Artur para os resultados. Reaproveitar `Input`, `Button` e `Checkbox` de `src/components/ui/`.

## 4. Pesquisa por voz — RF16
A **tela de permissão de microfone** é do **Lucas** (RF17). Você faz o botão de microfone e o reconhecimento de fala.

- [x] **Decidir a biblioteca de reconhecimento de fala no primeiro dia, junto com o Lucas.** O Expo não traz reconhecimento de fala pronto no SDK; as opções costumam ser módulos nativos (ex.: `expo-speech-recognition`) que **não rodam no Expo Go** e exigem *development build*. Conferir em https://docs.expo.dev/llms.txt e na doc da versão do `expo` do projeto antes de escolher, e avisar o grupo do impacto na demo. _(`expo-speech-recognition@^58.2.0` carregada sob `requireOptionalNativeModule('ExpoSpeechRecognition')` em `src/lib/speech-recognition.ts`: funciona em dev build e Web sem quebrar o Expo Go)_
- [x] Botão de **microfone** dentro da barra de busca, ao lado do botão de limpar, com `accessibilityLabel`.
- [x] Fluxo ao tocar: se a permissão estiver concedida, começa a ouvir; se não, solicita permissão / oferece atalho para configurações se bloqueada, e concedida começa a ouvir. _(`src/hooks/use-voice-search.ts`)_
- [x] Estado **"ouvindo"** visível (ícone/animação, texto "Fale o endereço…") e botão para cancelar.
- [x] Idioma `pt-BR`. Mostrar o texto parcial na barra enquanto a pessoa fala, se a biblioteca permitir.
- [x] Ao finalizar, o texto reconhecido entra na barra e dispara a **mesma busca por texto** (Nominatim) já feita, mostrando as sugestões. Não criar um segundo fluxo.
- [x] Tratar: nada reconhecido, erro do serviço de fala, sem internet, permissão negada. Em todos, mensagem curta e a busca por texto continua disponível.
- [x] Parar de ouvir ao sair da tela ou ao app ir para segundo plano. _(`useFocusEffect` + `AppState`)_
- [x] O áudio não deve ser gravado nem enviado ao nosso backend; só o texto resultante é usado (RNF06). _(`recordingOptions: { persist: false }`)_

## 5. Critérios de aceite
- [ ] Tocar no microfone, falar "Avenida Paulista" e ver as sugestões de endereço como se tivesse digitado. _(validar manualmente em Web/dev build)_
- [x] Negar o microfone mantém a busca por texto funcionando.
- [x] Digitar um bairro/endereço mostra sugestões e, ao escolher, a lista e o mapa passam a ser do novo ponto.
- [x] Cada filtro funciona sozinho e combinado com os outros. _(`npm --prefix backend test`)_
- [x] "Aberto agora" não mostra estacionamento fechado, nem fora do horário nem em dia sem funcionamento. _(`npm --prefix backend test`)_
- [x] Param inválido retorna `400`, sem erro `500`. _(`npm --prefix backend test`)_
- [x] Não passa de 1 requisição/s ao Nominatim. _(`backend/lib/nominatim.js`)_
- [x] `npx expo lint` e `npx tsc --noEmit` sem erros.

## 6. Entrega
PR de `feature/vinicius-busca-filtros` para `develop`, com o contrato dos params documentado e prints do app (busca e modal de filtros).
