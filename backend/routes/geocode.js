const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const { parseGeocodeQuery, geocodeAddress } = require('../lib/nominatim');

const router = Router();

// Limite dedicado por IP na rota de geocodificação (além do limite de saída <= 1 req/s ao Nominatim).
const geocodeLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Muitas buscas de endereço em pouco tempo. Aguarde alguns segundos.' },
});

// GET /geocode?q=<endereço, bairro ou região>
// Resposta: lista de até 5 itens [{ label, lat, lng }] restrita ao Brasil (countrycodes=br).
router.get('/', geocodeLimiter, async (req, res, next) => {
    try {
        const queryText = parseGeocodeQuery(req.query);
        const results = await geocodeAddress(queryText);
        res.json(results);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
