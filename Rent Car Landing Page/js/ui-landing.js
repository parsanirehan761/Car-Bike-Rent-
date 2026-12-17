/* ==========================================================================
   DRIVE ELITE — Landing Page Renderer & Interactions
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.LandingUI = (function () {
    let activeCatTab = 'car';
    let heroShowcaseType = 'car';

    function initSearchDates() {
        const pickupEl = document.getElementById('search-pickup-dt');
        const returnEl = document.getElementById('search-return-dt');
        if (!pickupEl || !returnEl) return;
        const now = new Date();
        const p = new Date(now.getTime() + 2 * 3600000);
        const r = new Date(p.getTime() + 72 * 3600000);
        const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        if (!pickupEl.value) pickupEl.value = toLocalInput(p);
        if (!returnEl.value) returnEl.value = toLocalInput(r);
    }

    function renderHeroShowcase() {
        const state = window.DriveElite.Store.getState();
        const D = window.DriveElite.Data;
        const target = heroShowcaseType === 'bike'
            ? state.vehicles.find((v) => v.type === 'bike' && v.featured) || state.vehicles.find((v) => v.type === 'bike')
            : state.vehicles.find((v) => v.id === 'car-porsche-gt4') || state.vehicles.find((v) => v.type === 'car');
        if (!target) return;

        const img = document.getElementById('hero-showcase-img');
        const cat = document.getElementById('hero-showcase-cat');
        const title = document.getElementById('hero-showcase-title');
        const price = document.getElementById('hero-showcase-price');
        const bookBtn = document.getElementById('hero-showcase-book');

        if (img) {
            img.src = target.images[0] || D.getFallbackImage(target.name, target.type);
            img.onerror = () => { img.src = D.getFallbackImage(target.name, target.type); };
        }
        if (cat) cat.textContent = `${target.brand} • ${target.category}`;
        if (title) title.textContent = target.name;
        if (price) price.textContent = window.DriveElite.UI.formatINR(target.dailyPrice);
        if (bookBtn) bookBtn.dataset.id = target.id;
    }

    function renderLocationsDropdown() {
        const locSel = document.getElementById('search-location');
        if (!locSel) return;
        const locations = window.DriveElite.Store.getState().locations.filter((l) => l.active);
        locSel.innerHTML = `<option value="all">All City Hubs</option>` +
            locations.map((l) => `<option value="${window.DriveElite.UI.escapeHTML(l.name)}">${window.DriveElite.UI.escapeHTML(l.name)} (${window.DriveElite.UI.escapeHTML(l.city)})</option>`).join('');
    }

    function renderCategories() {
        const grid = document.getElementById('landing-categories-grid');
        if (!grid) return;
        const D = window.DriveElite.Data;
        const UI = window.DriveElite.UI;
        const vehicles = window.DriveElite.Store.getState().vehicles;
        const cats = activeCatTab === 'bike' ? D.BIKE_CATEGORIES : D.CAR_CATEGORIES;

        grid.innerHTML = cats.map((c) => {
            const count = vehicles.filter((v) => v.type === activeCatTab && v.category === c.name).length;
            return `
            <button type="button" class="category-tile" data-cat-type="${activeCatTab}" data-cat-name="${UI.escapeHTML(c.name)}">
                <i class="${c.icon}"></i>
                <h3>${UI.escapeHTML(c.name)}</h3>
                <p>${UI.escapeHTML(c.desc)}</p>
                <span class="cat-count">${count} ${count === 1 ? 'Vehicle' : 'Vehicles'} Available →</span>
            </button>`;
        }).join('');
    }

    function renderFleetShowcases() {
        const state = window.DriveElite.Store.getState();
        const UI = window.DriveElite.UI;

        const featCars = state.vehicles.filter((v) => v.type === 'car' && v.featured).slice(0, 4);
        const featBikes = state.vehicles.filter((v) => v.type === 'bike' && v.featured).slice(0, 4);
        const popular = [...state.vehicles].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 4);
        const deals = state.vehicles.slice(0, 6);

        const elCars = document.getElementById('landing-featured-cars');
        const elBikes = document.getElementById('landing-featured-bikes');
        const elPop = document.getElementById('landing-popular-grid');
        const elDeals = document.getElementById('landing-deals-container');

        if (elCars) elCars.innerHTML = featCars.map(UI.renderVehicleCard).join('');
        if (elBikes) elBikes.innerHTML = featBikes.map(UI.renderVehicleCard).join('');
        if (elPop) elPop.innerHTML = popular.map(UI.renderVehicleCard).join('');
        if (elDeals) elDeals.innerHTML = deals.map(UI.renderVehicleCard).join('');
    }

    function renderOffers() {
        const grid = document.getElementById('landing-offers-grid');
        if (!grid) return;
        const UI = window.DriveElite.UI;
        const coupons = window.DriveElite.Store.getState().coupons.filter((c) => c.active);
        grid.innerHTML = coupons.map((c) => `
            <div class="offer-card glass-card">
                <span class="offer-tag">${c.discountPercent}% OFF ${c.vehicleType ? `• ${c.vehicleType.toUpperCase()}S` : '• ALL FLEET'}</span>
                <h3>${UI.escapeHTML(c.title)}</h3>
                <p class="text-muted" style="font-size:0.9rem;">${UI.escapeHTML(c.desc)}</p>
                <div class="offer-code-row">
                    <code>${UI.escapeHTML(c.code)}</code>
                    <button type="button" class="btn-gold-sm" data-copy-coupon="${UI.escapeHTML(c.code)}">Apply Code</button>
                </div>
                <small class="text-muted">Min ${c.minDays || 1} day(s) • Valid through ${UI.escapeHTML(c.expires)}</small>
            </div>
        `).join('');
    }

    function renderCalendarPreview() {
        const select = document.getElementById('landing-cal-vehicle');
        const widget = document.getElementById('landing-calendar-widget');
        if (!select || !widget) return;
        const vehicles = window.DriveElite.Store.getState().vehicles;
        const currentVal = select.value || vehicles[0]?.id;
        select.innerHTML = vehicles.map((v) =>
            `<option value="${window.DriveElite.UI.escapeHTML(v.id)}">${window.DriveElite.UI.escapeHTML(v.name)} (${v.type.toUpperCase()})</option>`
        ).join('');
        if (currentVal && vehicles.some((v) => v.id === currentVal)) select.value = currentVal;
        window.DriveElite.UI.renderAvailabilityCalendar(select.value, widget);
    }

    function renderReviews() {
        const state = window.DriveElite.Store.getState();
        const UI = window.DriveElite.UI;
        const summary = document.getElementById('landing-rating-summary');
        const container = document.getElementById('landing-reviews-container');
        if (!container) return;

        const reviews = state.reviews;
        const avg = reviews.length
            ? (reviews.reduce((s, r) => s + Number(r.rating), 0) / reviews.length).toFixed(1)
            : '5.0';

        if (summary) {
            summary.innerHTML = `
                <div style="display:flex;align-items:center;gap:1rem;">
                    <strong style="font-family:var(--font-display);font-size:2.2rem;color:var(--accent-secondary);">${avg}</strong>
                    <div>
                        <div style="color:var(--accent-primary);">★★★★★</div>
                        <small class="text-muted">Based on ${reviews.length} verified client reviews</small>
                    </div>
                </div>
                <div class="text-muted" style="font-size:0.88rem;">100% Authenticated Rental Feedback</div>
            `;
        }

        container.innerHTML = reviews.slice(0, 6).map((r) => {
            const v = state.vehicles.find((x) => x.id === r.vehicleId);
            const stars = '★'.repeat(Math.round(r.rating)) + '☆'.repeat(5 - Math.round(r.rating));
            const fallbackRev = `https://ui-avatars.com/api/?name=${encodeURIComponent(r.customerName)}&background=C9A96E&color=0B0D10`;
            return `
            <div class="box">
                <div class="rev-img">
                    <img src="${UI.escapeHTML(r.avatar || fallbackRev)}" alt="${UI.escapeHTML(r.customerName)}" onerror="this.onerror=null;this.src='${fallbackRev}'">
                </div>
                <h2>${UI.escapeHTML(r.customerName)}</h2>
                <small class="text-gold">${UI.escapeHTML(v ? v.name : 'DRIVE ELITE Client')}</small>
                <div class="stars">${stars}</div>
                <p>"${UI.escapeHTML(r.comment)}"</p>
                <small class="text-muted">${UI.escapeHTML(r.date || '')}</small>
            </div>`;
        }).join('');
    }

    function renderFAQ() {
        const list = document.getElementById('landing-faq-list');
        if (!list) return;
        const UI = window.DriveElite.UI;
        list.innerHTML = window.DriveElite.Data.FAQS.map((f, i) => `
            <div class="faq-item ${i === 0 ? 'open' : ''}">
                <button type="button" class="faq-question">
                    <span>${UI.escapeHTML(f.q)}</span>
                    <i class="ri-arrow-down-s-line"></i>
                </button>
                <div class="faq-answer">${UI.escapeHTML(f.a)}</div>
            </div>
        `).join('');
    }

    function openWriteReviewModal() {
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;
        const user = Store.getCurrentUser();
        const vehicles = Store.getState().vehicles;
        const html = `
            <form id="modal-review-form" style="display:flex;flex-direction:column;gap:1rem;">
                <div class="field-group">
                    <label for="rev-vehicle">Vehicle Driven / Ridden</label>
                    <select id="rev-vehicle">${vehicles.map((v) => `<option value="${UI.escapeHTML(v.id)}">${UI.escapeHTML(v.name)}</option>`).join('')}</select>
                </div>
                <div class="form-row-2">
                    <div class="field-group">
                        <label for="rev-name">Your Name</label>
                        <input type="text" id="rev-name" value="${UI.escapeHTML(user?.name || '')}" required placeholder="Your Name">
                    </div>
                    <div class="field-group">
                        <label for="rev-rating">Rating</label>
                        <select id="rev-rating">
                            <option value="5">5 Stars — Extraordinary</option>
                            <option value="4">4 Stars — Great</option>
                            <option value="3">3 Stars — Satisfactory</option>
                        </select>
                    </div>
                </div>
                <div class="field-group">
                    <label for="rev-comment">Your Review</label>
                    <textarea id="rev-comment" rows="3" required placeholder="Share vehicle condition, concierge delivery, and driving feel..."></textarea>
                </div>
                <button type="submit" class="btn-gold">Publish Review</button>
            </form>
        `;
        UI.openUtilityModal('Share Your Drive Elite Review', html);
        document.getElementById('modal-review-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const vehicleId = document.getElementById('rev-vehicle').value;
            const customerName = document.getElementById('rev-name').value.trim();
            const rating = Number(document.getElementById('rev-rating').value);
            const comment = document.getElementById('rev-comment').value.trim();
            if (!customerName || !comment) return;

            const state = Store.getState();
            state.reviews.unshift({
                id: Store.generateId('rev'),
                vehicleId,
                customerName,
                rating,
                comment,
                date: new Date().toISOString().slice(0, 10)
            });
            const vRevs = state.reviews.filter((r) => r.vehicleId === vehicleId);
            const v = state.vehicles.find((x) => x.id === vehicleId);
            if (v && vRevs.length) {
                v.rating = Number((vRevs.reduce((s, r) => s + Number(r.rating), 0) / vRevs.length).toFixed(1));
            }
            Store.logAudit('SUBMIT_REVIEW', vehicleId, `${rating} stars by ${customerName}`);
            Store.save();
            UI.closeUtilityModal();
            window.DriveElite.Animations.toast('Thank you! Your review has been published.', 'success');
        });
    }

    function bindEvents() {
        const view = document.getElementById('view-landing');
        if (!view || view.dataset.bound) return;
        view.dataset.bound = '1';

        view.addEventListener('click', (e) => {
            const heroTab = e.target.closest('[data-hero-type]');
            if (heroTab) {
                heroShowcaseType = heroTab.dataset.heroType;
                view.querySelectorAll('[data-hero-type]').forEach((b) => b.classList.toggle('active', b === heroTab));
                renderHeroShowcase();
                return;
            }

            const heroBook = e.target.closest('#hero-showcase-book');
            if (heroBook && heroBook.dataset.id) {
                window.DriveElite.App.navigate('booking', { vehicleId: heroBook.dataset.id });
                return;
            }

            const catTab = e.target.closest('[data-cat-tab]');
            if (catTab) {
                activeCatTab = catTab.dataset.catTab;
                view.querySelectorAll('[data-cat-tab]').forEach((b) => b.classList.toggle('active', b === catTab));
                renderCategories();
                return;
            }

            const catTile = e.target.closest('.category-tile');
            if (catTile) {
                window.DriveElite.CatalogUI.applyPresetFilter({
                    type: catTile.dataset.catType,
                    category: catTile.dataset.catName
                });
                window.DriveElite.App.navigate('catalog');
                return;
            }

            const couponBtn = e.target.closest('[data-copy-coupon]');
            if (couponBtn) {
                const code = couponBtn.dataset.copyCoupon;
                sessionStorage.setItem('de_prefill_coupon', code);
                if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
                window.DriveElite.Animations.toast(`Promo code ${code} copied & queued for your next booking!`, 'success');
                return;
            }

            const faqBtn = e.target.closest('.faq-question');
            if (faqBtn) {
                faqBtn.closest('.faq-item')?.classList.toggle('open');
                return;
            }
        });

        document.getElementById('hero-book-btn')?.addEventListener('click', () => {
            window.DriveElite.App.navigate('booking');
        });

        document.getElementById('hero-search-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const type = document.getElementById('search-vtype').value;
            const location = document.getElementById('search-location').value;
            const pickupDt = document.getElementById('search-pickup-dt').value;
            const returnDt = document.getElementById('search-return-dt').value;
            const maxPrice = document.getElementById('search-price').value;

            if (new Date(returnDt) <= new Date(pickupDt)) {
                window.DriveElite.Animations.toast('Return date & time must be after pickup date & time.', 'error');
                return;
            }

            sessionStorage.setItem('de_search_dates', JSON.stringify({ pickupDt, returnDt, location }));
            window.DriveElite.CatalogUI.applyPresetFilter({
                type,
                location,
                maxPrice: maxPrice === 'all' ? 85000 : Number(maxPrice),
                pickupDt,
                returnDt
            });
            window.DriveElite.App.navigate('catalog');
            window.DriveElite.Animations.toast('Showing available vehicles matching your schedule.', 'info');
        });

        document.getElementById('landing-cal-vehicle')?.addEventListener('change', (e) => {
            window.DriveElite.UI.renderAvailabilityCalendar(e.target.value, document.getElementById('landing-calendar-widget'));
        });

        document.getElementById('btn-write-review-landing')?.addEventListener('click', openWriteReviewModal);

        document.getElementById('contact-sos-btn')?.addEventListener('click', () => {
            window.DriveElite.App.openEmergencyModal();
        });

        document.getElementById('contact-support-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const Store = window.DriveElite.Store;
            const user = Store.getCurrentUser();
            const name = document.getElementById('contact-name').value.trim();
            const email = document.getElementById('contact-email').value.trim();
            const topic = document.getElementById('contact-topic').value;
            const message = document.getElementById('contact-message').value.trim();
            if (!name || !email || !message) return;

            Store.getState().tickets.unshift({
                id: Store.generateId('TKT'),
                userId: user?.id || null,
                name,
                email,
                topic,
                message,
                status: 'Open',
                adminReply: '',
                createdAt: new Date().toISOString().slice(0, 10)
            });
            Store.logAudit('SUPPORT_TICKET', email, topic);
            Store.save();
            e.target.reset();
            window.DriveElite.Animations.toast('Support ticket created! Our 24/7 Concierge Desk will respond shortly.', 'success');
        });

        document.getElementById('newsletter-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const input = document.getElementById('newsletter-email');
            const email = (input.value || '').trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                window.DriveElite.Animations.toast('Please enter a valid email address.', 'error');
                return;
            }
            const Store = window.DriveElite.Store;
            const list = Store.getState().newsletter;
            if (list.includes(email)) {
                window.DriveElite.Animations.toast('You are already subscribed to DRIVE ELITE Dispatch.', 'info');
                return;
            }
            list.push(email);
            Store.save();
            input.value = '';
            window.DriveElite.Animations.toast('Welcome to DRIVE ELITE Dispatch! Check offers for VIP codes.', 'success');
        });
    }

    function render() {
        initSearchDates();
        renderHeroShowcase();
        renderLocationsDropdown();
        renderCategories();
        renderFleetShowcases();
        renderOffers();
        renderCalendarPreview();
        renderReviews();
        renderFAQ();
        bindEvents();
        window.DriveElite.Animations.bindDynamicInteractions(document.getElementById('view-landing'));
    }

    return { render };
})();
