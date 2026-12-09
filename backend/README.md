## Como Rodar?
1. cd backend
2. copie o .env.example para .env
   ```
   PORT=3000
   CORS_ORIGIN=http://localhost:8081
   SUPABASE_URL= Supabase: tela inicial, copy, project url;
   SUPABASE_SECRET_KEY= Supabase: Project Settings → API Keys;
   CLERK_PUBLISHABLE_KEY= Clerk: Project Settings → API Keys;
   CLERK_SECRET_KEY= Clerk: Project Settings → API Keys;
   ```
   
3. Instalar dependências: `npm install`
4. Rodar: `npm run dev`

## Como chamar uma rota protegida?
Rotas protegidas exigem o token do Clerk no cabeçalho `Authorization`:

```
Authorization: Bearer <token>
```

Sem token, ou com token inválido, a resposta é `401 {"error":"Não autenticado"}`. Com token válido, a rota recebe o id do usuário em `req.userId`.

**No app**, use a função `api` de `src/lib/api.ts`. Ela já anexa o token e a URL base:

```ts
import { api } from '@/lib/api';

const { userId } = await api<{ userId: string }>('/me');
await api('/favoritos', { method: 'POST', body: { vagaId } });
```

**Para proteger a sua rota no backend**, crie `routes/<recurso>.js` com um `Router` e monte-o no `index.js` com o `requireAuth`:

```js
app.use('/vagas', requireAuth, require('./routes/vagas'));
```

Dentro da rota, use `req.userId` para saber quem está chamando. Rotas públicas (como `/health`) são montadas sem o `requireAuth`.

**Teste rápido** (deve responder `401`):

```bash
curl -i http://localhost:3000/me
```

## Como o celular acessa o backend?
No celular, `localhost` aponta para o **próprio celular**, não para o seu computador. O app precisa usar o **IP do computador na rede Wi-Fi**.

1. Descubra o seu IP:
   - **Windows:** `ipconfig` → procure o "Endereço IPv4" do adaptador Wi-Fi (ex.: `192.168.0.15`)
   - **Mac:** `ipconfig getifaddr en0`
2. No `.env` da **raiz do app** (não o do backend), coloque:
   ```
   EXPO_PUBLIC_API_URL=http://192.168.0.15:3000
   ```
   Reinicie o `npx expo start` depois de mudar o `.env`.
3. Celular e computador precisam estar **na mesma rede Wi-Fi**.
4. **Teste:** abra `http://SEU-IP:3000/health` no navegador do celular. Deve aparecer `{"status":"ok"}`.

Se não conectar:
- **Windows:** o firewall costuma bloquear o Node. Aceite o aviso para **redes privadas** ou libere a porta 3000 no Firewall do Windows.
- Redes de faculdade/empresa às vezes isolam os aparelhos entre si. Nesse caso, use o roteador do celular (hotspot).
- O IP muda quando você troca de rede. Se parou de funcionar, rode o comando do passo 1 de novo.

## Banco de dados (Supabase)
Rodar no **SQL Editor** do Supabase, nesta ordem (todos podem ser rodados de novo sem erro):

1. `sql/001_parkings.sql` — PostGIS, tabela `parkings` (+ índice GIST), RLS só de leitura, Realtime e a função `nearby_parkings`.
2. `sql/001_parkings_seed.sql` — 18 estacionamentos fictícios na região da Av. Paulista (SP), com lotados e com poucas vagas.
3. `sql/002_parking_hours.sql` — horários e bucket de imagens (Vitor).
4. `sql/003_favorites.sql` — tabela `favorites` e função `favorite_parkings` (Erico).

Conferir em **Database → Publications → supabase_realtime** se a tabela `parkings` aparece (o script 001 já a adiciona).

## Estacionamentos próximos e filtros — `GET /parkings`
Protegida (`requireAuth`). Query params:

| Param | Tipo | Regra |
|---|---|---|
| `lat` | número | obrigatório, -90 a 90 |
| `lng` | número | obrigatório, -180 a 180 |
| `radius` | número (metros) | opcional, padrão `5000`, de `1` a `50000` (filtro de distância) |
| `maxPrice` | número | opcional, `>= 0` (preço máximo por hora) |
| `status` | `disponivel` \| `poucas_vagas` \| `lotado` | opcional, aceita repetição (`?status=disponivel&status=poucas_vagas`) ou vírgula (`?status=disponivel,poucas_vagas`) |
| `openNow` | `true` \| `false` | opcional, filtra apenas estacionamentos abertos no momento (`parking_hours` no fuso `America/Sao_Paulo`, incluindo horários que atravessam a meia-noite e 24h) |
| `sort` | `distance` \| `price` | opcional, padrão `distance` (`price` desempata pela menor distância) |

Qualquer parâmetro inválido responde `400` com `{ "error": "..." }`.

Resposta: lista de itens com
`id, name, address, lat, lng, distanceM, pricePerHour, totalSpots, freeSpots, status, imageUrl`.

**Status** (`lib/parkingStatus.js`, regra única do backend): `freeSpots == 0` → `lotado`; até 20% livres → `poucas_vagas`; senão `disponivel`. Testes: `npm test`.

## Geocodificação de endereço — `GET /geocode` (Vinicius)
Protegida (`requireAuth`). Consulta o **Nominatim (OpenStreetMap)** restrito ao Brasil (`countrycodes=br`), enviando `User-Agent` próprio (`NOMINATIM_USER_AGENT`), cache em memória (5 min) e fila de saída com intervalo mínimo de 1,1 s (nunca ultrapassa 1 requisição/s ao Nominatim), além de rate limit por IP.

| Rota | Regra | Resposta |
|---|---|---|
| `GET /geocode?q=<termo>` | `q` obrigatório, de 3 a 200 caracteres (`400` se inválido) | Até 5 itens `[{ label, lat, lng }]` |

Em falha ou timeout do Nominatim responde `502`/`504` controlado sem derrubar a API.

## Simulação de vagas
Com `SIMULATE_SPOTS=true` no `.env`, o backend altera `free_spots` de 4 estacionamentos aleatórios (±1 a 5 vagas, sem passar de 0 nem do total) a cada `SIMULATE_INTERVAL_MS` (10000 a 30000 ms, padrão 15000). O app recebe as mudanças pelo Realtime do Supabase. **Ligue em só um computador do grupo** para não somar simulações.

## Variáveis do app (`.env` na raiz)
Ver `.env.example` da raiz. O app usa só a chave **publishable** do Supabase (para o Realtime); a secret nunca vai para o app.


## Favoritos — `/favorites` (Erico)
Todas protegidas (`requireAuth`); o usuário vem sempre de `req.userId` (token), nunca do corpo ou da URL.

| Rota | O que faz |
|---|---|
| `GET /favorites?lat=&lng=` | Lista os favoritos do usuário (mesmos campos do card da Home). `lat`/`lng` opcionais, sem eles `distanceM` é `null`. |
| `GET /favorites/ids` | Só os ids favoritos, para pintar o coração dos cards. |
| `POST /favorites/:parkingId` | Adiciona. Idempotente (`204`). `404` se o estacionamento não existe. |
| `DELETE /favorites/:parkingId` | Remove. Idempotente (`204`). |

`parkingId` que não for UUID responde `400`; sem token, `401`.

**Decisão sobre RLS:** a tabela `favorites` tem RLS **ativada e sem nenhuma política**, então a chave publishable (anon) usada pelo app não lê nem escreve nada. O backend usa a chave secreta (que ignora a RLS), então o isolamento entre usuários é feito **no código**: toda query filtra por `user_id = req.userId`, e o `DELETE` só atinge linhas do próprio usuário. A RLS com o JWT do Clerk de ponta a ponta exigiria configurar a integração Clerk ↔ Supabase; não foi feita para manter a arquitetura única (app → backend → banco).

**Teste de isolamento (2 contas):** com o token da conta A, `POST /favorites/<id>`; com o token da conta B, `GET /favorites/ids` não deve listar o id, e `DELETE /favorites/<id>` não deve removê-lo da conta A (conferir de novo com A).
