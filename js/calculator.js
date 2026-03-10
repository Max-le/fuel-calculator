const Calculator = {
    /**
     * Coût aller-retour en carburant.
     * @param {number} distanceKm  – distance aller en km
     * @param {number} consumption – consommation en L/100 km
     * @param {number} pricePerL   – prix en €/L
     * @returns {number} coût total A/R en €
     */
    roundTripCost(distanceKm, consumption, pricePerL) {
        return (distanceKm * consumption / 100) * pricePerL * 2;
    },


    formatCurrency(amount) {
        return new Intl.NumberFormat('fr-BE', {
            style: 'currency',
            currency: 'EUR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    },


    formatKm(km) {
        return `${km.toFixed(1)} km`;
    }
};
