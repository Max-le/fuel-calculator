const Routing = {
    // ── Géocodage : adresse → coordonnées (Nominatim / OSM) ──────────────────
    async geocode(query) {
        if (!query || query.trim().length < 3) return [];


        const url = new URL('https://nominatim.openstreetmap.org/search');
        url.searchParams.set('q',              query.trim());
        url.searchParams.set('format',         'json');
        url.searchParams.set('limit',          '5');
        url.searchParams.set('addressdetails', '1');


        const resp = await fetch(url, {
            headers: {
                'Accept-Language': 'fr,en',
                'User-Agent':      'FuelCalcApp/1.0 (personal use)'
            }
        });
        if (!resp.ok) throw new Error('Erreur de géocodage (Nominatim).');
        return resp.json();
    },


    // ── Géocodage inverse : coordonnées → adresse ────────────────────────────
    async reverseGeocode(lat, lon) {
        const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
        const resp = await fetch(url, {
            headers: {
                'Accept-Language': 'fr',
                'User-Agent':      'FuelCalcApp/1.0'
            }
        });
        if (!resp.ok) throw new Error('Géocodage inverse échoué.');
        return resp.json();
    },


    // ── Calcul d'itinéraire : coordonnées → distance km (OSRM) ───────────────
    async getDistanceKm(origin, destination) {
        // origin / destination : { lat, lon }
        const url =
            `https://router.project-osrm.org/route/v1/driving/` +
            `${origin.lon},${origin.lat};${destination.lon},${destination.lat}` +
            `?overview=false`;


        const resp = await fetch(url);
        if (!resp.ok) throw new Error('Erreur de routage (OSRM).');


        const data = await resp.json();
        if (data.code !== 'Ok' || !data.routes?.length) {
            throw new Error('Itinéraire introuvable entre ces deux points.');
        }
        return data.routes[0].distance / 1000; // mètres → km
    }
};
