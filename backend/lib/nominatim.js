// Cliente de geocodificação Nominatim (OpenStreetMap) com cache e limite estrito de <= 1 req/s (RF03).
// Política oficial: https://operations.osmfoundation.org/policies/nominatim/
const DEFAULT_USER_AGENT =
    process.env.NOMINATIM_USER_AGENT || 'VagaCerta-AcademicApp/1.0 (https://github.com/lucasklauck06/VagaCerta)';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const MIN_QUERY_LEN = 3;
const MAX_QUERY_LEN = 200;
const MAX_RESULTS = 5;

const bad = (message) => Object.assign(new Error(message), { status: 400 });

function parseGeocodeQuery(query) {
    const raw = query?.q;
    if (typeof raw !== 'string') throw bad('informe o parâmetro q para busca de endereço');
    const trimmed = raw.trim().replace(/\s+/g, ' ');
    if (trimmed.length < MIN_QUERY_LEN) {
        throw bad(`informe ao menos ${MIN_QUERY_LEN} caracteres para buscar endereço`);
    }
    if (trimmed.length > MAX_QUERY_LEN) {
        throw bad(`a busca deve ter no máximo ${MAX_QUERY_LEN} caracteres`);
    }
    return trimmed;
}

function createNominatimGeocoder({
    fetchImpl = fetch,
    minIntervalMs = 1100,
    timeoutMs = 6000,
    cacheTtlMs = 5 * 60 * 1000,
    maxCacheEntries = 100,
    maxQueue = 5,
    userAgent = DEFAULT_USER_AGENT,
} = {}) {
    const cache = new Map();
    let lastRequestAt = 0;
    let queueTail = Promise.resolve();
    let pendingCount = 0;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function getCached(key) {
        const entry = cache.get(key);
        if (!entry) return null;
        if (Date.now() > entry.expiresAt) {
            cache.delete(key);
            return null;
        }
        return entry.value;
    }

    function setCached(key, value) {
        if (cache.size >= maxCacheEntries) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey !== undefined) cache.delete(oldestKey);
        }
        cache.set(key, { value, expiresAt: Date.now() + cacheTtlMs });
    }

    // Garante que nunca ocorram mais de 1 requisição/s ao Nominatim, mesmo com chamadas concorrentes.
    function scheduleOutbound(task) {
        if (pendingCount >= maxQueue) {
            return Promise.reject(
                Object.assign(new Error('Muitas buscas simultâneas. Aguarde um instante.'), { status: 429 }),
            );
        }
        pendingCount += 1;
        const run = queueTail.then(async () => {
            const elapsed = Date.now() - lastRequestAt;
            if (lastRequestAt > 0 && elapsed < minIntervalMs) {
                await sleep(minIntervalMs - elapsed);
            }
            lastRequestAt = Date.now();
            return task();
        });
        // Mantém a cadeia viva mesmo se uma requisição falhar
        queueTail = run.then(
            () => undefined,
            () => undefined,
        );
        return run.finally(() => {
            pendingCount -= 1;
        });
    }

    async function fetchFromNominatim(queryText) {
        const params = new URLSearchParams({
            q: queryText,
            format: 'jsonv2',
            countrycodes: 'br',
            limit: String(MAX_RESULTS),
            addressdetails: '1',
        });

        let res;
        try {
            res = await fetchImpl(`${NOMINATIM_URL}?${params.toString()}`, {
                headers: {
                    'User-Agent': userAgent,
                    'Accept-Language': 'pt-BR,pt;q=0.9',
                    Accept: 'application/json',
                },
                signal: AbortSignal.timeout(timeoutMs),
            });
        } catch (err) {
            const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
            throw Object.assign(
                new Error(
                    isTimeout
                        ? 'Tempo esgotado ao consultar serviço de endereços'
                        : 'Serviço de busca de endereços indisponível no momento',
                ),
                { status: isTimeout ? 504 : 502, cause: err },
            );
        }

        if (!res.ok) {
            throw Object.assign(new Error('Serviço de busca de endereços indisponível no momento'), {
                status: 502,
            });
        }

        let payload;
        try {
            payload = await res.json();
        } catch (err) {
            throw Object.assign(new Error('Resposta inválida do serviço de endereços'), {
                status: 502,
                cause: err,
            });
        }

        if (!Array.isArray(payload)) return [];

        const results = [];
        for (const item of payload) {
            const label = typeof item?.display_name === 'string' ? item.display_name.trim() : '';
            const lat = Number(item?.lat);
            const lng = Number(item?.lon);
            if (!label || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
            if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
            results.push({ label, lat, lng });
            if (results.length >= MAX_RESULTS) break;
        }
        return results;
    }

    return async function geocodeAddress(queryText) {
        const key = queryText.toLowerCase();
        const cached = getCached(key);
        if (cached) return cached;

        const results = await scheduleOutbound(async () => {
            // Reconfere o cache caso outra requisição idêntica na fila tenha acabado de preencher
            const afterWait = getCached(key);
            if (afterWait) return afterWait;
            const fresh = await fetchFromNominatim(queryText);
            setCached(key, fresh);
            return fresh;
        });

        return results;
    };
}

const defaultGeocoder = createNominatimGeocoder();

module.exports = {
    parseGeocodeQuery,
    createNominatimGeocoder,
    geocodeAddress: defaultGeocoder,
};

if (require.main === module) {
    (async () => {
        const assert = require('node:assert');

        // 1. Validação de query
        assert.equal(parseGeocodeQuery({ q: '  Avenida   Paulista ' }), 'Avenida Paulista');
        for (const invalid of [{}, { q: '' }, { q: 'ab' }, { q: ['a', 'b'] }, { q: 'x'.repeat(201) }]) {
            assert.throws(
                () => parseGeocodeQuery(invalid),
                (err) => err.status === 400,
            );
        }

        // 2. Mapeamento, headers, countrycodes=br, limite de 5 itens e cache
        const callTimestamps = [];
        const seenUrls = [];
        const seenHeaders = [];
        const mockGeocode = createNominatimGeocoder({
            minIntervalMs: 120, // intervalo reduzido apenas para o teste rodar rápido; lógica idêntica
            userAgent: 'VagaCerta-Test/1.0',
            fetchImpl: async (url, init) => {
                callTimestamps.push(Date.now());
                seenUrls.push(url);
                seenHeaders.push(init.headers);
                return {
                    ok: true,
                    json: async () =>
                        Array.from({ length: 7 }, (_, i) => ({
                            display_name: `Local ${i + 1}, São Paulo, Brasil`,
                            lat: String(-23.56 - i * 0.001),
                            lon: String(-46.65 - i * 0.001),
                        })),
                };
            },
        });

        const first = await mockGeocode('Avenida Paulista');
        assert.equal(first.length, 5); // truncado em 5 itens
        assert.deepEqual(Object.keys(first[0]), ['label', 'lat', 'lng']);
        assert.equal(typeof first[0].lat, 'number');
        assert.equal(typeof first[0].lng, 'number');
        assert(seenUrls[0].includes('countrycodes=br'));
        assert(seenUrls[0].includes('limit=5'));
        assert.equal(seenHeaders[0]['User-Agent'], 'VagaCerta-Test/1.0');

        // Cache hit: mesma query normalizada não faz nova chamada HTTP
        const cachedHit = await mockGeocode('avenida paulista');
        assert.equal(callTimestamps.length, 1);
        assert.deepEqual(cachedHit, first);

        // 3. Rate limit de saída: 3 queries distintas simultâneas respeitam o espaçamento mínimo
        callTimestamps.length = 0;
        const fastThrottleGeocode = createNominatimGeocoder({
            minIntervalMs: 120,
            fetchImpl: async () => {
                callTimestamps.push(Date.now());
                return { ok: true, json: async () => [] };
            },
        });
        await Promise.all([
            fastThrottleGeocode('Rua Augusta'),
            fastThrottleGeocode('Rua Pamplona'),
            fastThrottleGeocode('Rua Consolação'),
        ]);
        assert.equal(callTimestamps.length, 3);
        assert(callTimestamps[1] - callTimestamps[0] >= 105, 'Chamada 2 respeitou intervalo mínimo');
        assert(callTimestamps[2] - callTimestamps[1] >= 105, 'Chamada 3 respeitou intervalo mínimo');

        // 4. Erro e timeout do Nominatim retornam 502/504 controlado sem derrubar
        const failingGeocode = createNominatimGeocoder({
            minIntervalMs: 10,
            fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
        });
        await assert.rejects(
            () => failingGeocode('Praça da Sé'),
            (err) => err.status === 502,
        );

        const timeoutGeocode = createNominatimGeocoder({
            minIntervalMs: 10,
            fetchImpl: async () => {
                const e = new Error('Timed out');
                e.name = 'TimeoutError';
                throw e;
            },
        });
        await assert.rejects(
            () => timeoutGeocode('Parque Ibirapuera'),
            (err) => err.status === 504,
        );

        console.log('nominatim.js ok');
    })().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
