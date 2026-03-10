const App = {
    profile: null,
    origin:  null,   // { label: string, coords: { lat, lon } }
    dest:    null,   // { label: string, coords: { lat, lon } }
    _timers: {},


    // ── Accesseur Bootstrap Modal ─────────────────────────────────────────────
    get modal() {
        return bootstrap.Modal.getOrCreateInstance(
            document.getElementById('profileModal')
        );
    },


    // ── Initialisation ────────────────────────────────────────────────────────
    init() {
        this.profile = Cookies.get('userProfile');
        const lastRoute = Cookies.get('lastRoute');


        if (!this.profile) {
            // Premier lancement : forcer l'ouverture du modal profil
            this.modal.show();
        } else {
            this._applyProfile();
            this._fillProfileForm();
        }


        // Restaurer le dernier trajet saisi
        if (lastRoute?.origin)      this._restorePoint('origin',      lastRoute.origin);
        if (lastRoute?.destination) this._restorePoint('destination',  lastRoute.destination);
        if (this.origin && this.dest) this._calculate();


        this._bindEvents();
    },


    _restorePoint(field, point) {
        const inputId = field === 'origin' ? 'originInput' : 'destinationInput';
        document.getElementById(inputId).value = point.label;
        if (field === 'origin') this.origin = point;
        else                    this.dest   = point;
    },


    // ── Liaisons d'événements ─────────────────────────────────────────────────
    _bindEvents() {
        document.getElementById('saveProfileBtn')
            .addEventListener('click', () => this._saveProfile());


        document.getElementById('originInput').addEventListener('input', e => {
            this.origin = null;
            this._debounce('origin', () => this._suggest('origin', e.target.value), 450);
        });


        document.getElementById('destinationInput').addEventListener('input', e => {
            this.dest = null;
            this._debounce('dest', () => this._suggest('destination', e.target.value), 450);
        });


        document.getElementById('geolocBtn')
            .addEventListener('click', () => this._geolocate());


        // Fermer les suggestions en cliquant ailleurs
        document.addEventListener('click', e => {
            if (!e.target.closest('#originInput, #originSuggestions'))
                document.getElementById('originSuggestions').innerHTML = '';
            if (!e.target.closest('#destinationInput, #destinationSuggestions'))
                document.getElementById('destinationSuggestions').innerHTML = '';
        });
    },


    // ── Profil ────────────────────────────────────────────────────────────────
    _saveProfile() {
        const val = id => document.getElementById(id).value.trim();
        const num = id => parseFloat(document.getElementById(id).value);


        const profile = {
            name:          val('userName'),
            vehicleName:   val('vehicleName'),
            fuelType:      val('fuelType'),
            consumption:   num('consumption'),
            priceGasoline: num('priceGasoline'),
            priceDiesel:   num('priceDiesel'),
        };


        // Validation minimale
        if ([profile.consumption, profile.priceGasoline, profile.priceDiesel].some(isNaN)) {
            this._showError('Veuillez renseigner la consommation et les prix des carburants.');
            return;
        }
        if (profile.consumption <= 0) {
            this._showError('La consommation doit être supérieure à 0.');
            return;
        }


        Cookies.set('userProfile', profile);
        this.profile = profile;
        this._applyProfile();
        this.modal.hide();
        this._hideError();


        if (this.origin && this.dest) this._calculate();
    },


    _applyProfile() {
        document.getElementById('greetingText').textContent =
            this.profile?.name ? `Bonjour, ${this.profile.name} 👋` : '';
    },


    _fillProfileForm() {
        if (!this.profile) return;
        const set = (id, v) => { if (v != null) document.getElementById(id).value = v; };
        set('userName',      this.profile.name);
        set('vehicleName',   this.profile.vehicleName);
        set('fuelType',      this.profile.fuelType);
        set('consumption',   this.profile.consumption);
        set('priceGasoline', this.profile.priceGasoline);
        set('priceDiesel',   this.profile.priceDiesel);
    },


    // ── Autocomplétion ────────────────────────────────────────────────────────
    async _suggest(field, query) {
        const listId = field === 'origin' ? 'originSuggestions' : 'destinationSuggestions';
        const list   = document.getElementById(listId);


        if (!query || query.length < 3) { list.innerHTML = ''; return; }


        try {
            const results = await Routing.geocode(query);
            list.innerHTML = '';
            results.forEach(r => {
                const btn = document.createElement('button');
                btn.className   = 'suggestion-item';
                btn.textContent = r.display_name;
                btn.title       = r.display_name;
                btn.addEventListener('click', () => {
                    const point = {
                        label:  r.display_name,
                        coords: { lat: parseFloat(r.lat), lon: parseFloat(r.lon) }
                    };
                    const inputId = field === 'origin' ? 'originInput' : 'destinationInput';
                    document.getElementById(inputId).value = r.display_name;
                    list.innerHTML = '';


                    if (field === 'origin') this.origin = point;
                    else                    this.dest   = point;


                    if (this.origin && this.dest) this._calculate();
                });
                list.appendChild(btn);
            });
        } catch (err) {
            console.warn('Geocoding error:', err);
        }
    },


    // ── Géolocalisation GPS ───────────────────────────────────────────────────
    _geolocate() {
        if (!navigator.geolocation) {
            this._showError("La géolocalisation n'est pas supportée par ce navigateur.");
            return;
        }


        const btn = document.getElementById('geolocBtn');
        btn.disabled  = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';


        navigator.geolocation.getCurrentPosition(
            async pos => {
                const { latitude: lat, longitude: lon } = pos.coords;
                let label = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;


                try {
                    const data = await Routing.reverseGeocode(lat, lon);
                    if (data.display_name) label = data.display_name;
                } catch { /* conserver les coordonnées brutes */ }


                this.origin = { label, coords: { lat, lon } };
                document.getElementById('originInput').value = label;
                btn.disabled  = false;
                btn.innerHTML = '<i class="bi bi-crosshair"></i>';


                if (this.dest) this._calculate();
            },
            err => {
                this._showError(`Géolocalisation impossible : ${err.message}`);
                btn.disabled  = false;
                btn.innerHTML = '<i class="bi bi-crosshair"></i>';
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    },


    // ── Calcul du coût ────────────────────────────────────────────────────────
    async _calculate() {
        if (!this.profile) {
            document.getElementById('noProfileAlert').classList.remove('d-none');
            return;
        }
        document.getElementById('noProfileAlert').classList.add('d-none');
        if (!this.origin?.coords || !this.dest?.coords) return;


        this._showLoading(true);
        this._hideError();
        document.getElementById('resultCard').classList.add('d-none');


        try {
            const km = await Routing.getDistanceKm(this.origin.coords, this.dest.coords);


            const pricePerL = this.profile.fuelType === 'diesel'
                ? this.profile.priceDiesel
                : this.profile.priceGasoline;


            const cost        = Calculator.roundTripCost(km, this.profile.consumption, pricePerL);
            const totalLiters = (km * this.profile.consumption / 100) * 2;
            const fuelLabel   = this.profile.fuelType === 'diesel' ? 'Diesel' : 'Essence';


            document.getElementById('costDisplay').textContent =
                Calculator.formatCurrency(cost);


            document.getElementById('detailDistance').textContent =
                `${Calculator.formatKm(km)} (aller) · ${Calculator.formatKm(km * 2)} (A/R)`;


            document.getElementById('detailFuel').textContent =
                `${totalLiters.toFixed(2)} L · ${fuelLabel} à ${pricePerL.toFixed(3)} €/L` +
                (this.profile.vehicleName ? ` · ${this.profile.vehicleName}` : '');


            document.getElementById('resultCard').classList.remove('d-none');
            this._saveLastRoute();


        } catch (err) {
            this._showError(err.message || "Impossible de calculer l'itinéraire.");
        } finally {
            this._showLoading(false);
        }
    },


    _saveLastRoute() {
        Cookies.set('lastRoute', {
            origin:      this.origin,
            destination: this.dest
        });
    },


    // ── Helpers UI ────────────────────────────────────────────────────────────
    _showLoading(show) {
        document.getElementById('loadingSpinner').classList.toggle('d-none', !show);
    },
    _showError(msg) {
        const el = document.getElementById('errorMsg');
        el.textContent = msg;
        el.classList.remove('d-none');
    },
    _hideError() {
        document.getElementById('errorMsg').classList.add('d-none');
    },
    _debounce(key, fn, ms) {
        clearTimeout(this._timers[key]);
        this._timers[key] = setTimeout(fn, ms);
    }
};


document.addEventListener('DOMContentLoaded', () => App.init());
