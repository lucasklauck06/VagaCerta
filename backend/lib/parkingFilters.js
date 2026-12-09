// Validação, filtros e ordenação de GET /parkings (RF03, RF07).
// Reutiliza parkingStatus (Artur) e isOpenNow (Vitor) sem duplicar regras de negócio.
const parkingStatus = require('./parkingStatus');
const { isOpenNow } = require('./hours');

const RADIUS_DEFAULT_M = 5000;
const RADIUS_MAX_M = 50000;
const VALID_STATUSES = new Set(['disponivel', 'poucas_vagas', 'lotado']);
const VALID_SORTS = new Set(['distance', 'price']);

const bad = (message) => Object.assign(new Error(message), { status: 400 });

// Número da query string ou `undefined` se ausente. Rejeita vazio, texto e repetido (?lat=1&lat=2).
function queryNumber(query, name) {
    const v = query[name];
    if (v === undefined) return undefined;
    const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
    if (!Number.isFinite(n)) throw bad(`${name} deve ser um número`);
    return n;
}

// `status` aceita repetição (?status=disponivel&status=poucas_vagas) ou lista por vírgula (?status=disponivel,poucas_vagas).
function parseStatuses(raw) {
    if (raw === undefined) return null;
    const parts = Array.isArray(raw) ? raw : [raw];
    if (parts.length === 0) throw bad('status inválido');

    const result = new Set();
    for (const part of parts) {
        if (typeof part !== 'string' || part.trim() === '') {
            throw bad('status deve ser disponivel, poucas_vagas ou lotado');
        }
        for (const token of part.split(',')) {
            const s = token.trim();
            if (!VALID_STATUSES.has(s)) {
                throw bad('status deve ser disponivel, poucas_vagas ou lotado');
            }
            result.add(s);
        }
    }
    return result;
}

function parseBoolean(query, name) {
    const v = query[name];
    if (v === undefined) return undefined;
    if (v === 'true') return true;
    if (v === 'false') return false;
    throw bad(`${name} deve ser true ou false`);
}

function parseSort(query) {
    const v = query.sort;
    if (v === undefined) return 'distance';
    if (typeof v !== 'string' || !VALID_SORTS.has(v.trim())) {
        throw bad('sort deve ser distance ou price');
    }
    return v.trim();
}

function parseParkingQuery(query) {
    const lat = queryNumber(query, 'lat');
    const lng = queryNumber(query, 'lng');
    const radius = queryNumber(query, 'radius') ?? RADIUS_DEFAULT_M;
    const maxPrice = queryNumber(query, 'maxPrice');
    const statuses = parseStatuses(query.status);
    const openNow = parseBoolean(query, 'openNow') ?? false;
    const sort = parseSort(query);

    if (lat === undefined || lng === undefined) throw bad('informe lat e lng');
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad('lat/lng inválidos');
    if (radius < 1 || radius > RADIUS_MAX_M) {
        throw bad(`radius deve estar entre 1 e ${RADIUS_MAX_M} metros`);
    }
    if (maxPrice !== undefined && maxPrice < 0) {
        throw bad('maxPrice deve ser maior ou igual a zero');
    }

    return { lat, lng, radius, maxPrice, statuses, openNow, sort };
}

/**
 * Filtra e ordena os estacionamentos já mapeados a partir do retorno do PostGIS.
 * @param {Array} items - lista de estacionamentos com { id, distanceM, pricePerHour, totalSpots, freeSpots, status, ... }
 * @param {Object} filters - retorno de parseParkingQuery
 * @param {Map<string, Array>} [hoursByParking] - mapa parking_id -> linhas de parking_hours (usado quando filters.openNow === true)
 * @param {Date} [now] - data de referência (para testes determinísticos)
 */
function applyParkingFilters(items, filters, hoursByParking = new Map(), now = new Date()) {
    const filtered = items.filter((item) => {
        const status = item.status ?? parkingStatus(item.freeSpots, item.totalSpots);
        if (filters.maxPrice !== undefined && item.pricePerHour > filters.maxPrice) return false;
        if (filters.statuses && !filters.statuses.has(status)) return false;
        if (filters.openNow && !isOpenNow(hoursByParking.get(item.id) ?? [], now)) return false;
        return true;
    });

    const sorted = [...filtered];
    if (filters.sort === 'price') {
        sorted.sort((a, b) => a.pricePerHour - b.pricePerHour || a.distanceM - b.distanceM);
    } else {
        sorted.sort((a, b) => a.distanceM - b.distanceM);
    }
    return sorted;
}

module.exports = {
    RADIUS_DEFAULT_M,
    RADIUS_MAX_M,
    parseParkingQuery,
    applyParkingFilters,
};

if (require.main === module) {
    const assert = require('node:assert');

    // Validação de parâmetros válidos
    const q1 = parseParkingQuery({ lat: '-23.56', lng: '-46.65' });
    assert.equal(q1.radius, 5000);
    assert.equal(q1.maxPrice, undefined);
    assert.equal(q1.statuses, null);
    assert.equal(q1.openNow, false);
    assert.equal(q1.sort, 'distance');

    const q2 = parseParkingQuery({
        lat: '-23.56',
        lng: '-46.65',
        radius: '2000',
        maxPrice: '15.5',
        status: 'disponivel,poucas_vagas',
        openNow: 'true',
        sort: 'price',
    });
    assert.equal(q2.radius, 2000);
    assert.equal(q2.maxPrice, 15.5);
    assert.deepEqual([...q2.statuses], ['disponivel', 'poucas_vagas']);
    assert.equal(q2.openNow, true);
    assert.equal(q2.sort, 'price');

    const qRepeat = parseParkingQuery({
        lat: '0',
        lng: '0',
        status: ['disponivel', 'lotado'],
    });
    assert.deepEqual([...qRepeat.statuses], ['disponivel', 'lotado']);

    // Validação de parâmetros inválidos -> sempre status 400
    const invalidCases = [
        {},
        { lat: 'abc', lng: '0' },
        { lat: '95', lng: '0' },
        { lat: '0', lng: '-190' },
        { lat: '0', lng: '0', radius: '0' },
        { lat: '0', lng: '0', radius: '60000' },
        { lat: '0', lng: '0', maxPrice: '-5' },
        { lat: '0', lng: '0', maxPrice: '' },
        { lat: '0', lng: '0', maxPrice: ['10', '20'] },
        { lat: '0', lng: '0', status: '' },
        { lat: '0', lng: '0', status: 'aberto' },
        { lat: '0', lng: '0', status: 'disponivel,' },
        { lat: '0', lng: '0', openNow: '1' },
        { lat: '0', lng: '0', openNow: ['true', 'false'] },
        { lat: '0', lng: '0', sort: 'name' },
        { lat: '0', lng: '0', sort: ['price', 'distance'] },
    ];
    for (const invalid of invalidCases) {
        assert.throws(
            () => parseParkingQuery(invalid),
            (err) => err.status === 400,
            `Esperava 400 para ${JSON.stringify(invalid)}`,
        );
    }

    // Filtros isolados e combinados + ordenação
    const sample = [
        { id: 'p1', distanceM: 300, pricePerHour: 20, totalSpots: 50, freeSpots: 30, status: parkingStatus(30, 50) }, // disponivel
        { id: 'p2', distanceM: 150, pricePerHour: 12, totalSpots: 50, freeSpots: 5, status: parkingStatus(5, 50) },   // poucas_vagas (10%)
        { id: 'p3', distanceM: 500, pricePerHour: 12, totalSpots: 40, freeSpots: 0, status: parkingStatus(0, 40) },   // lotado
        { id: 'p4', distanceM: 800, pricePerHour: 10, totalSpots: 40, freeSpots: 20, status: parkingStatus(20, 40) }, // disponivel
    ];
    const hoursMap = new Map([
        ['p1', [{ weekday: 2, opens_at: '08:00', closes_at: '18:00' }]], // terça comercial
        ['p2', [{ weekday: 2, opens_at: '18:00', closes_at: '02:00' }]], // terça noite -> quarta 02:00
        ['p3', [{ weekday: 2, opens_at: '00:00', closes_at: '23:59' }]], // 24h na terça
        // p4 sem horário cadastrado -> fechado
    ]);
    const tueMorning = new Date('2026-10-27T10:00:00-03:00'); // terça 10h
    const wedEarly = new Date('2026-10-28T01:00:00-03:00');   // quarta 01h (madrugada de terça)

    // Só maxPrice <= 12 + sort=price (desempata por distância: p2 150m antes de p3 500m)
    const byPrice = applyParkingFilters(
        sample,
        parseParkingQuery({ lat: '0', lng: '0', maxPrice: '12', sort: 'price' }),
    );
    assert.deepEqual(byPrice.map((x) => x.id), ['p4', 'p2', 'p3']);

    // Só status disponivel,poucas_vagas (exclui lotado p3), ordem padrão distance
    const byStatus = applyParkingFilters(
        sample,
        parseParkingQuery({ lat: '0', lng: '0', status: 'disponivel,poucas_vagas' }),
    );
    assert.deepEqual(byStatus.map((x) => x.id), ['p2', 'p1', 'p4']);

    // Só openNow na terça 10h -> p1 (08-18) e p3 (24h); p2 abre às 18h e p4 não tem horário
    const openMorning = applyParkingFilters(
        sample,
        parseParkingQuery({ lat: '0', lng: '0', openNow: 'true' }),
        hoursMap,
        tueMorning,
    );
    assert.deepEqual(openMorning.map((x) => x.id), ['p1', 'p3']);

    // openNow na quarta 01h -> só p2 (horário noturno de terça 18:00-02:00)
    const openOvernight = applyParkingFilters(
        sample,
        parseParkingQuery({ lat: '0', lng: '0', openNow: 'true' }),
        hoursMap,
        wedEarly,
    );
    assert.deepEqual(openOvernight.map((x) => x.id), ['p2']);

    // Combinado: openNow=true + status=disponivel,poucas_vagas + maxPrice=20 na terça 10h -> só p1 (p3 está lotado)
    const combined = applyParkingFilters(
        sample,
        parseParkingQuery({
            lat: '0',
            lng: '0',
            openNow: 'true',
            status: 'disponivel,poucas_vagas',
            maxPrice: '20',
        }),
        hoursMap,
        tueMorning,
    );
    assert.deepEqual(combined.map((x) => x.id), ['p1']);

    console.log('parkingFilters.js ok');
}
