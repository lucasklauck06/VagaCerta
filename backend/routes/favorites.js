const { Router } = require('express');
const supabase = require('../lib/supabase');
const parkingStatus = require('../lib/parkingStatus');

const router = Router();
const BUCKET = 'parking-images';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const publicUrl = (path) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
const bad = (message) => Object.assign(new Error(message), { status: 400 });

// Todas as rotas usam req.userId (vindo do token, via requireAuth), nunca o corpo ou a URL.

// GET /favorites?lat=&lng=
// Mesmos campos do card da Home. `distanceM` é null quando lat/lng não são enviados.
router.get('/', async (req, res, next) => {
    try {
        const lat = req.query.lat === undefined ? null : Number(req.query.lat);
        const lng = req.query.lng === undefined ? null : Number(req.query.lng);
        if ((lat === null) !== (lng === null)) throw bad('informe lat e lng juntos');
        if (lat !== null && !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw bad('lat/lng inválidos');

        const { data, error } = await supabase.rpc('favorite_parkings', {
            p_user_id: req.userId,
            p_lat: lat,
            p_lng: lng,
        });
        if (error) throw error;

        res.json(
            data.map((p) => ({
                id: p.id,
                name: p.name,
                address: p.address,
                lat: p.lat,
                lng: p.lng,
                distanceM: p.distance_m === null ? null : Math.round(p.distance_m),
                pricePerHour: Number(p.price_per_hour),
                totalSpots: p.total_spots,
                freeSpots: p.free_spots,
                status: parkingStatus(p.free_spots, p.total_spots),
                imageUrl: p.image_path ? publicUrl(p.image_path) : null,
            })),
        );
    } catch (err) {
        next(err);
    }
});

// GET /favorites/ids — só os ids, para pintar o coração dos cards. Declarada antes de /:parkingId.
router.get('/ids', async (req, res, next) => {
    try {
        const { data, error } = await supabase.from('favorites').select('parking_id').eq('user_id', req.userId);
        if (error) throw error;
        res.json(data.map((f) => f.parking_id));
    } catch (err) {
        next(err);
    }
});

// POST /favorites/:parkingId — idempotente; 404 se o estacionamento não existir.
router.post('/:parkingId', async (req, res, next) => {
    try {
        const { parkingId } = req.params;
        if (!UUID.test(parkingId)) throw bad('parkingId inválido');

        const { data: parking, error: pErr } = await supabase
            .from('parkings')
            .select('id')
            .eq('id', parkingId)
            .maybeSingle();
        if (pErr) throw pErr;
        if (!parking) return res.status(404).json({ error: 'Estacionamento não encontrado' });

        const { error } = await supabase
            .from('favorites')
            .upsert({ user_id: req.userId, parking_id: parkingId }, { onConflict: 'user_id,parking_id', ignoreDuplicates: true });
        if (error) throw error;
        res.status(204).end();
    } catch (err) {
        next(err);
    }
});

// DELETE /favorites/:parkingId — idempotente; só apaga a linha do próprio usuário.
router.delete('/:parkingId', async (req, res, next) => {
    try {
        const { parkingId } = req.params;
        if (!UUID.test(parkingId)) throw bad('parkingId inválido');

        const { error } = await supabase
            .from('favorites')
            .delete()
            .eq('user_id', req.userId)
            .eq('parking_id', parkingId);
        if (error) throw error;
        res.status(204).end();
    } catch (err) {
        next(err);
    }
});

module.exports = router;
