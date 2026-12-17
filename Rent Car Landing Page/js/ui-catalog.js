/* ==========================================================================
   DRIVE ELITE — Vehicle Catalogue, Dynamic Details & Comparison Engine
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.CatalogUI = (function () {
    let filters = {
        type: 'all',
        search: '',
        category: 'all',
        brand: 'all',
        maxPrice: 85000,
        fuel: 'all',
        transmission: 'all',
        seats: 'all',
        availability: 'all',
        location: 'all',
        sort: 'featured',
        pickupDt: '',
        returnDt: ''
    };
    let pageSize = 6;
    let currentDetailId = null;

    function applyPresetFilter(preset = {}) {
        filters = {
            type: preset.type || 'all',
            search: preset.search || '',
            category: preset.category || 'all',
            brand: preset.brand || 'all',
            maxPrice: preset.maxPrice ?? 85000,
            fuel: preset.fuel || 'all',
            transmission: preset.transmission || 'all',
            seats: preset.seats || 'all',
            availability: preset.availability || 'all',
            location: preset.location || 'all',
            sort: preset.sort || 'featured',
            pickupDt: preset.pickupDt || '',
            returnDt: preset.returnDt || ''
        };
        pageSize = 6;
    }

    function populateFilterSelects() {
        const Store = window.DriveElite.Store;
        const D = window.DriveElite.Data;
        const UI = window.DriveElite.UI;
        const vehicles = Store.getState().vehicles;

        // Category select based on active type
        const catSel = document.getElementById('cat-category-select');
        if (catSel) {
            let cats = [];
            if (filters.type === 'car') cats = D.CAR_CATEGORIES.map((c) => c.name);
            else if (filters.type === 'bike') cats = D.BIKE_CATEGORIES.map((c) => c.name);
            else cats = [...D.CAR_CATEGORIES.map((c) => c.name), ...D.BIKE_CATEGORIES.map((c) => c.name)];
            catSel.innerHTML = `<option value="all">All Categories</option>` +
                cats.map((c) => `<option value="${UI.escapeHTML(c)}">${UI.escapeHTML(c)}</option>`).join('');
            catSel.value = cats.includes(filters.category) ? filters.category : 'all';
        }

        const brandSel = document.getElementById('cat-brand-select');
        if (brandSel) {
            const brands = [...new Set(vehicles.filter((v) => filters.type === 'all' || v.type === filters.type).map((v) => v.brand))].sort();
            brandSel.innerHTML = `<option value="all">All Brands</option>` +
                brands.map((b) => `<option value="${UI.escapeHTML(b)}">${UI.escapeHTML(b)}</option>`).join('');
            brandSel.value = brands.includes(filters.brand) ? filters.brand : 'all';
        }

        const fuelSel = document.getElementById('cat-fuel-select');
        if (fuelSel) {
            const fuels = [...new Set(vehicles.map((v) => v.fuelType).filter(Boolean))].sort();
            fuelSel.innerHTML = `<option value="all">All Fuel Types</option>` +
                fuels.map((f) => `<option value="${UI.escapeHTML(f)}">${UI.escapeHTML(f)}</option>`).join('');
            fuelSel.value = filters.fuel;
        }

        const transSel = document.getElementById('cat-trans-select');
        if (transSel) {
            const trans = [...new Set(vehicles.map((v) => v.transmission).filter(Boolean))].sort();
            transSel.innerHTML = `<option value="all">All Transmissions</option>` +
                trans.map((t) => `<option value="${UI.escapeHTML(t)}">${UI.escapeHTML(t)}</option>`).join('');
            transSel.value = filters.transmission;
        }

        const locSel = document.getElementById('cat-location-select');
        if (locSel) {
            const locs = Store.getState().locations.filter((l) => l.active);
            locSel.innerHTML = `<option value="all">All Hubs</option>` +
                locs.map((l) => `<option value="${UI.escapeHTML(l.name)}">${UI.escapeHTML(l.name)}</option>`).join('');
            locSel.value = filters.location;
        }

        const searchEl = document.getElementById('cat-search-input');
        const priceEl = document.getElementById('cat-max-price');
        const priceLbl = document.getElementById('cat-price-label');
        const seatsEl = document.getElementById('cat-seats-select');
        const availEl = document.getElementById('cat-avail-select');
        const sortEl = document.getElementById('cat-sort-select');

        if (searchEl) searchEl.value = filters.search;
        if (priceEl) priceEl.value = filters.maxPrice;
        if (priceLbl) priceLbl.textContent = UI.formatINR(filters.maxPrice);
        if (seatsEl) seatsEl.value = filters.seats;
        if (availEl) availEl.value = filters.availability;
        if (sortEl) sortEl.value = filters.sort;

        document.querySelectorAll('.catalog-type-switch [data-cat-type]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.catType === filters.type);
        });
    }

    function getFilteredVehicles() {
        const Store = window.DriveElite.Store;
        let list = Store.getState().vehicles.filter((v) => {
            if (filters.type !== 'all' && v.type !== filters.type) return false;
            if (filters.category !== 'all' && v.category !== filters.category) return false;
            if (filters.brand !== 'all' && v.brand !== filters.brand) return false;
            if (Number(v.dailyPrice) > Number(filters.maxPrice)) return false;
            if (filters.fuel !== 'all' && v.fuelType !== filters.fuel) return false;
            if (filters.transmission !== 'all' && v.transmission !== filters.transmission) return false;
            if (filters.availability !== 'all' && v.availability !== filters.availability) return false;
            if (filters.location !== 'all' && !(v.locations || []).includes(filters.location)) return false;

            if (filters.seats !== 'all') {
                const s = Number(v.seatingCapacity || 0);
                if (filters.seats === '5' && s < 5) return false;
                else if (filters.seats !== '5' && s !== Number(filters.seats)) return false;
            }

            if (filters.search.trim()) {
                const q = filters.search.trim().toLowerCase();
                const hay = `${v.name} ${v.brand} ${v.model} ${v.category}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }

            if (filters.pickupDt && filters.returnDt) {
                if (v.availability === 'Maintenance') return false;
                if (Store.hasBookingOverlap(v.id, filters.pickupDt, filters.returnDt)) return false;
            }
            return true;
        });

        list.sort((a, b) => {
            if (filters.sort === 'price-asc') return a.dailyPrice - b.dailyPrice;
            if (filters.sort === 'price-desc') return b.dailyPrice - a.dailyPrice;
            if (filters.sort === 'rating-desc') return (b.rating || 0) - (a.rating || 0);
            if (filters.sort === 'year-desc') return (b.year || 0) - (a.year || 0);
            return (b.popularity || 0) - (a.popularity || 0);
        });
        return list;
    }

    function renderCatalog() {
        populateFilterSelects();
        const grid = document.getElementById('catalog-grid');
        const countLabel = document.getElementById('catalog-count-label');
        const loadMoreBtn = document.getElementById('btn-load-more');
        if (!grid) return;

        const list = getFilteredVehicles();
        const visible = list.slice(0, pageSize);

        if (countLabel) {
            const dateNote = (filters.pickupDt && filters.returnDt) ? ' (available for selected dates)' : '';
            countLabel.textContent = `Showing ${visible.length} of ${list.length} vehicles${dateNote}`;
        }

        if (!list.length) {
            grid.innerHTML = `
                <div class="glass-card" style="grid-column:1/-1;padding:3rem;text-align:center;">
                    <i class="ri-roadster-line" style="font-size:2.4rem;color:var(--accent-primary);"></i>
                    <h3 style="margin:0.75rem 0 0.4rem;">No Vehicles Match Your Criteria</h3>
                    <p class="text-muted">Try adjusting your price range, vehicle category, or clearing date constraints.</p>
                    <button type="button" class="btn-gold-sm" style="margin-top:1rem;" id="empty-reset-btn">Reset All Filters</button>
                </div>`;
            document.getElementById('empty-reset-btn')?.addEventListener('click', () => {
                applyPresetFilter();
                renderCatalog();
            });
            loadMoreBtn?.classList.add('hidden');
            return;
        }

        grid.innerHTML = visible.map(window.DriveElite.UI.renderVehicleCard).join('');
        if (loadMoreBtn) {
            loadMoreBtn.classList.toggle('hidden', visible.length >= list.length);
        }
        bindCatalogEvents();
        window.DriveElite.Animations.bindDynamicInteractions(grid);
    }

    function bindCatalogEvents() {
        const view = document.getElementById('view-catalog');
        if (!view || view.dataset.bound) return;
        view.dataset.bound = '1';

        view.addEventListener('click', (e) => {
            const typeBtn = e.target.closest('.catalog-type-switch [data-cat-type]');
            if (typeBtn) {
                filters.type = typeBtn.dataset.catType;
                filters.category = 'all';
                pageSize = 6;
                renderCatalog();
            }
        });

        const bindInput = (id, key, eventName = 'change', transform = (v) => v) => {
            document.getElementById(id)?.addEventListener(eventName, (e) => {
                filters[key] = transform(e.target.value);
                if (id === 'cat-max-price') {
                    const lbl = document.getElementById('cat-price-label');
                    if (lbl) lbl.textContent = window.DriveElite.UI.formatINR(filters.maxPrice);
                }
                pageSize = 6;
                renderCatalog();
            });
        };

        bindInput('cat-search-input', 'search', 'input');
        bindInput('cat-category-select', 'category');
        bindInput('cat-brand-select', 'brand');
        bindInput('cat-max-price', 'maxPrice', 'input', Number);
        bindInput('cat-fuel-select', 'fuel');
        bindInput('cat-trans-select', 'transmission');
        bindInput('cat-seats-select', 'seats');
        bindInput('cat-avail-select', 'availability');
        bindInput('cat-location-select', 'location');
        bindInput('cat-sort-select', 'sort');

        document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
            applyPresetFilter();
            renderCatalog();
        });

        document.getElementById('btn-load-more')?.addEventListener('click', () => {
            pageSize += 6;
            renderCatalog();
        });

        document.getElementById('btn-toggle-filters')?.addEventListener('click', () => {
            document.getElementById('catalog-filters-panel')?.classList.toggle('open');
        });
    }

    function renderVehicleDetails(vehicleId) {
        currentDetailId = vehicleId;
        const container = document.getElementById('vehicle-details-container');
        if (!container) return;
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;
        const D = window.DriveElite.Data;
        const state = Store.getState();
        const v = state.vehicles.find((x) => x.id === vehicleId) || state.vehicles[0];
        if (!v) return;

        const isAdmin = Store.isAdmin();
        const user = Store.getCurrentUser();
        const isWish = Boolean(user && user.wishlist && user.wishlist.includes(v.id));
        const isComp = state.compareIds.includes(v.id);
        const fallback = D.getFallbackImage(v.name, v.type);
        const imgs = (v.images && v.images.length) ? v.images : [fallback];
        const vReviews = state.reviews.filter((r) => r.vehicleId === v.id);

        // Strict Car-Only vs Bike-Only Specifications
        const typeSpecsHTML = v.type === 'car'
            ? `
                <div class="spec-tile"><small>Transmission</small><strong>${UI.escapeHTML(v.transmission)}</strong></div>
                <div class="spec-tile"><small>Seating Capacity</small><strong>${UI.escapeHTML(v.seatingCapacity)} Passengers</strong></div>
                <div class="spec-tile"><small>Number of Doors</small><strong>${UI.escapeHTML(v.doors || 4)} Doors</strong></div>
                <div class="spec-tile"><small>Boot Space</small><strong>${UI.escapeHTML(v.bootSpace || '420 L')}</strong></div>
                <div class="spec-tile"><small>Engine Type</small><strong>${UI.escapeHTML(v.engineType || v.engineCapacity)}</strong></div>
                <div class="spec-tile"><small>Air Conditioning</small><strong>${UI.escapeHTML(v.airConditioning || 'Automatic Climate')}</strong></div>
                <div class="spec-tile"><small>Fuel Tank / Battery</small><strong>${UI.escapeHTML(v.fuelTankCapacity || '55 L')}</strong></div>
                <div class="spec-tile"><small>Drive Type</small><strong>${UI.escapeHTML(v.driveType || 'AWD')}</strong></div>
                <div class="spec-tile"><small>Safety Suite</small><strong>${UI.escapeHTML((v.safetyFeatures || ['ABS', 'Airbags']).join(', '))}</strong></div>
            `
            : `
                <div class="spec-tile"><small>Engine CC</small><strong>${v.engineCC ? `${UI.escapeHTML(v.engineCC)} cc` : UI.escapeHTML(v.engineCapacity)}</strong></div>
                <div class="spec-tile"><small>Transmission</small><strong>${UI.escapeHTML(v.transmission)}</strong></div>
                <div class="spec-tile"><small>Mileage</small><strong>${UI.escapeHTML(v.mileage)}</strong></div>
                <div class="spec-tile"><small>Bike Type</small><strong>${UI.escapeHTML(v.bikeType || v.category)}</strong></div>
                <div class="spec-tile"><small>Seat Height</small><strong>${UI.escapeHTML(v.seatHeight || '820 mm')}</strong></div>
                <div class="spec-tile"><small>Kerb Weight</small><strong>${UI.escapeHTML(v.kerbWeight || '195 kg')}</strong></div>
                <div class="spec-tile"><small>ABS Availability</small><strong>${UI.escapeHTML(v.absAvailability || 'Dual-Channel ABS')}</strong></div>
                <div class="spec-tile"><small>Fuel Tank / Battery</small><strong>${UI.escapeHTML(v.fuelTankCapacity || '16 L')}</strong></div>
                <div class="spec-tile"><small>Number of Seats</small><strong>${UI.escapeHTML(v.seatingCapacity)} Seat(s)</strong></div>
                <div class="spec-tile"><small>Helmet Availability</small><strong>${UI.escapeHTML(v.helmetAvailability || 'Certified Helmet Included')}</strong></div>
                <div class="spec-tile"><small>Riding Modes</small><strong>${UI.escapeHTML(v.ridingMode || 'Standard / Sport')}</strong></div>
            `;

        container.innerHTML = `
            <div style="margin-bottom:1.25rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
                <button type="button" class="btn-outline" data-route="catalog"><i class="ri-arrow-left-line"></i> Back to Catalogue</button>
                <div style="display:flex;gap:0.6rem;">
                    <button type="button" class="btn-outline" data-action="wishlist" data-id="${UI.escapeHTML(v.id)}">
                        <i class="${isWish ? 'ri-heart-3-fill text-gold' : 'ri-heart-3-line'}"></i> ${isWish ? 'Wishlisted' : 'Save to Wishlist'}
                    </button>
                    <button type="button" class="btn-outline" data-action="compare" data-id="${UI.escapeHTML(v.id)}">
                        <i class="ri-scales-3-line"></i> ${isComp ? 'In Comparison' : 'Compare'}
                    </button>
                </div>
            </div>

            <div class="details-grid">
                <div>
                    <div class="gallery-main">
                        <img id="detail-main-img" src="${UI.escapeHTML(imgs[0])}" alt="${UI.escapeHTML(v.name)}" onerror="this.onerror=null;this.src='${fallback}'">
                    </div>
                    <div class="gallery-thumbs">
                        ${imgs.map((src, i) => `
                            <button type="button" class="gallery-thumb ${i === 0 ? 'active' : ''}" data-thumb-src="${UI.escapeHTML(src)}">
                                <img src="${UI.escapeHTML(src)}" alt="Preview ${i + 1}" onerror="this.onerror=null;this.src='${fallback}'">
                            </button>
                        `).join('')}
                    </div>
                </div>

                <div class="details-summary-card glass-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
                        <span class="eyebrow" style="margin:0;">${v.type === 'bike' ? 'MOTORCYCLE' : 'AUTOMOBILE'} • ${UI.escapeHTML(v.category)}</span>
                        <span class="pill-status pill-${v.availability.toLowerCase()}">${UI.escapeHTML(v.availability)}</span>
                    </div>
                    <h1 style="font-family:var(--font-display);font-size:2rem;line-height:1.15;">${UI.escapeHTML(v.name)}</h1>
                    <div style="display:flex;flex-wrap:wrap;gap:1rem;font-size:0.88rem;color:var(--text-secondary);">
                        <span><strong class="text-gold">★ ${Number(v.rating).toFixed(1)}</strong> Rating</span>
                        <span>Brand: <strong>${UI.escapeHTML(v.brand)}</strong></span>
                        <span>Model: <strong>${UI.escapeHTML(v.model)}</strong></span>
                        <span>Year: <strong>${UI.escapeHTML(v.year)}</strong></span>
                    </div>
                    <p class="text-muted">${UI.escapeHTML(v.description)}</p>

                    <div class="pricing-tiers">
                        <div class="tier-box"><small>Daily Rate</small><strong>${UI.formatINR(v.dailyPrice)}</strong></div>
                        <div class="tier-box"><small>Weekly Rate</small><strong>${UI.formatINR(v.weeklyPrice)}</strong></div>
                        <div class="tier-box"><small>Monthly Rate</small><strong>${UI.formatINR(v.monthlyPrice)}</strong></div>
                    </div>

                    <div class="spec-tile">
                        <small>Refundable Security Deposit</small>
                        <strong>${UI.formatINR(v.securityDeposit)}</strong>
                    </div>

                    <div class="spec-tile">
                        <small>Available Concierge Locations</small>
                        <strong>${UI.escapeHTML((v.locations || []).join(' • '))}</strong>
                    </div>

                    ${isAdmin ? `
                        <div class="spec-tile" style="border-color:var(--accent-primary);">
                            <small class="text-gold">Private Admin Information — Registration Number</small>
                            <strong class="mono">${UI.escapeHTML(v.registrationNumber)}</strong>
                        </div>
                    ` : ''}

                    <button type="button" class="btn-gold" data-action="book" data-id="${UI.escapeHTML(v.id)}">
                        <i class="ri-calendar-check-line"></i> Book ${UI.escapeHTML(v.name)} Now
                    </button>
                </div>
            </div>

            <!-- Common Specifications -->
            <div class="specs-section-card glass-card">
                <h2 style="font-family:var(--font-display);">Core Specifications</h2>
                <div class="specs-grid">
                    <div class="spec-tile"><small>Vehicle Category</small><strong>${UI.escapeHTML(v.category)}</strong></div>
                    <div class="spec-tile"><small>Mileage / Range</small><strong>${UI.escapeHTML(v.mileage)}</strong></div>
                    <div class="spec-tile"><small>Fuel / Powertrain</small><strong>${UI.escapeHTML(v.fuelType)}</strong></div>
                    <div class="spec-tile"><small>Engine Capacity</small><strong>${UI.escapeHTML(v.engineCapacity)}</strong></div>
                </div>
            </div>

            <!-- Strict Type-Specific Specifications -->
            <div class="specs-section-card glass-card">
                <h2 style="font-family:var(--font-display);">${v.type === 'bike' ? 'Motorcycle & Superbike Specifications' : 'Automotive Specifications'}</h2>
                <div class="specs-grid">${typeSpecsHTML}</div>
                <h3 style="margin-top:1.5rem;font-size:1rem;">Included Features &amp; Equipment</h3>
                <div class="features-chips">
                    ${(v.features || []).map((f) => `<span class="feature-chip"><i class="ri-check-line"></i> ${UI.escapeHTML(f)}</span>`).join('')}
                </div>
            </div>

            <div class="why-layout">
                <div class="specs-section-card glass-card" style="margin:0;">
                    <h2 style="font-family:var(--font-display);margin-bottom:1rem;">Live Availability Calendar</h2>
                    <div id="detail-availability-cal"></div>
                </div>
                <div class="specs-section-card glass-card" style="margin:0;">
                    <h2 style="font-family:var(--font-display);margin-bottom:1rem;">Client Reviews (${vReviews.length})</h2>
                    ${vReviews.length ? vReviews.map((r) => `
                        <div style="padding:0.85rem 0;border-bottom:1px solid var(--border-soft);">
                            <div style="display:flex;justify-content:space-between;">
                                <strong>${UI.escapeHTML(r.customerName)}</strong>
                                <span class="text-gold">${'★'.repeat(Math.round(r.rating))}</span>
                            </div>
                            <p class="text-muted" style="font-size:0.88rem;margin-top:0.35rem;">"${UI.escapeHTML(r.comment)}"</p>
                        </div>
                    `).join('') : '<p class="text-muted">No reviews logged for this specific machine yet. Be the first after your ride!</p>'}
                </div>
            </div>
        `;

        UI.renderAvailabilityCalendar(v.id, document.getElementById('detail-availability-cal'));

        container.querySelectorAll('.gallery-thumb').forEach((btn) => {
            btn.addEventListener('click', () => {
                container.querySelectorAll('.gallery-thumb').forEach((b) => b.classList.remove('active'));
                btn.classList.add('active');
                const main = document.getElementById('detail-main-img');
                if (main) main.src = btn.dataset.thumbSrc;
            });
        });
    }

    function renderCompare() {
        const container = document.getElementById('compare-container');
        if (!container) return;
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;
        const D = window.DriveElite.Data;
        const state = Store.getState();
        const items = state.compareIds.map((id) => state.vehicles.find((v) => v.id === id)).filter(Boolean);

        if (!items.length) {
            container.innerHTML = `
                <div style="text-align:center;padding:3rem;">
                    <i class="ri-scales-3-line" style="font-size:2.5rem;color:var(--accent-primary);"></i>
                    <h3 style="margin:0.75rem 0 0.4rem;">No Vehicles Selected for Comparison</h3>
                    <p class="text-muted">Click the scale icon on any Car or Bike card to compare up to 3 vehicles side by side.</p>
                    <button type="button" class="btn-gold-sm" style="margin-top:1rem;" data-route="catalog">Browse Fleet</button>
                </div>`;
            return;
        }

        const rows = [
            { label: 'Category', fn: (v) => `${v.type.toUpperCase()} • ${v.category}` },
            { label: 'Model Year', fn: (v) => v.year },
            { label: 'Daily / Weekly / Monthly (INR)', fn: (v) => `${UI.formatINR(v.dailyPrice)} / ${UI.formatINR(v.weeklyPrice)} / ${UI.formatINR(v.monthlyPrice)}` },
            { label: 'Security Deposit', fn: (v) => UI.formatINR(v.securityDeposit) },
            { label: 'Fuel / Powertrain', fn: (v) => v.fuelType },
            { label: 'Engine / Capacity', fn: (v) => v.engineCapacity },
            { label: 'Transmission', fn: (v) => v.transmission },
            { label: 'Mileage / Range', fn: (v) => v.mileage },
            { label: 'Seating', fn: (v) => `${v.seatingCapacity} Seat(s)` },
            { label: 'Availability', fn: (v) => v.availability },
            { label: 'Rating', fn: (v) => `★ ${v.rating}` }
        ];

        container.innerHTML = `
            <table class="compare-table">
                <thead>
                    <tr>
                        <th>Specification</th>
                        ${items.map((v) => {
                            const fb = D.getFallbackImage(v.name, v.type);
                            return `
                            <td>
                                <img src="${UI.escapeHTML(v.images[0] || fb)}" alt="${UI.escapeHTML(v.name)}" style="width:180px;height:108px;object-fit:cover;border-radius:10px;margin-bottom:0.6rem;" onerror="this.onerror=null;this.src='${fb}'">
                                <strong style="display:block;font-family:var(--font-display);">${UI.escapeHTML(v.name)}</strong>
                                <small class="text-gold">${UI.escapeHTML(v.brand)}</small>
                            </td>`;
                        }).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${rows.map((r) => `
                        <tr>
                            <th>${r.label}</th>
                            ${items.map((v) => `<td>${UI.escapeHTML(r.fn(v))}</td>`).join('')}
                        </tr>
                    `).join('')}
                    <tr>
                        <th>Actions</th>
                        ${items.map((v) => `
                            <td>
                                <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
                                    <button type="button" class="btn-gold-sm" data-action="book" data-id="${UI.escapeHTML(v.id)}">Book</button>
                                    <button type="button" class="btn-danger-sm" data-remove-compare="${UI.escapeHTML(v.id)}">Remove</button>
                                </div>
                            </td>
                        `).join('')}
                    </tr>
                </tbody>
            </table>
        `;

        container.querySelectorAll('[data-remove-compare]').forEach((btn) => {
            btn.addEventListener('click', () => {
                Store.toggleCompare(btn.dataset.removeCompare);
                renderCompare();
            });
        });
    }

    return {
        applyPresetFilter,
        renderCatalog,
        renderVehicleDetails,
        renderCompare,
        getCurrentDetailId: () => currentDetailId
    };
})();
