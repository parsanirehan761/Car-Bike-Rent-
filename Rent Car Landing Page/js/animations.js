/* ==========================================================================
   DRIVE ELITE — Live Animations, Lenis, GSAP, 3D Tilt, Toasts & Shared UI
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.Animations = (function () {
    let lenisInstance = null;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function dismissPreloader() {
        const pre = document.getElementById('preloader');
        if (!pre) return;
        setTimeout(() => pre.classList.add('done'), reducedMotion ? 80 : 520);
    }

    function initLenis() {
        if (reducedMotion || typeof window.Lenis !== 'function') return;
        try {
            lenisInstance = new window.Lenis({
                duration: 1.05,
                smoothWheel: true,
                wheelMultiplier: 0.95
            });
            function raf(time) {
                lenisInstance.raf(time);
                requestAnimationFrame(raf);
            }
            requestAnimationFrame(raf);
        } catch (err) {
            console.warn('Lenis skipped:', err.message);
        }
    }

    function scrollToTarget(elOrSelector) {
        const el = typeof elOrSelector === 'string' ? document.querySelector(elOrSelector) : elOrSelector;
        if (!el) return;
        if (lenisInstance) {
            lenisInstance.scrollTo(el, { offset: -82 });
        } else {
            el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        }
    }

    function initGSAP() {
        if (reducedMotion || !window.gsap) return;
        try {
            if (window.ScrollTrigger) {
                window.gsap.registerPlugin(window.ScrollTrigger);
            }
            window.gsap.from('.hero-copy > *', {
                y: 26,
                opacity: 0,
                duration: 0.85,
                stagger: 0.09,
                ease: 'power3.out',
                clearProps: 'transform,opacity'
            });
            window.gsap.from('.hero-showcase-card', {
                x: 32,
                opacity: 0,
                duration: 0.9,
                delay: 0.2,
                ease: 'power3.out',
                clearProps: 'transform,opacity'
            });

            if (window.ScrollTrigger) {
                document.querySelectorAll('.heading, .ride-container .box, .pillar-card, .offer-card').forEach((node) => {
                    window.gsap.from(node, {
                        scrollTrigger: { trigger: node, start: 'top 88%', once: true },
                        y: 22,
                        opacity: 0,
                        duration: 0.65,
                        ease: 'power2.out',
                        clearProps: 'transform,opacity'
                    });
                });
            }
        } catch (err) {
            console.warn('GSAP animation skipped:', err.message);
        }
    }

    function initCounters() {
        const counters = document.querySelectorAll('.counter');
        if (!counters.length) return;
        const animateOne = (el) => {
            if (el.dataset.counted) return;
            el.dataset.counted = '1';
            const target = Number(el.dataset.target || 0);
            if (reducedMotion) {
                el.textContent = target;
                return;
            }
            const duration = 1200;
            const start = performance.now();
            function tick(now) {
                const p = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - p, 3);
                el.textContent = Math.round(eased * target);
                if (p < 1) requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        };
        if ('IntersectionObserver' in window) {
            const obs = new IntersectionObserver((entries) => {
                entries.forEach((e) => {
                    if (e.isIntersecting) animateOne(e.target);
                });
            }, { threshold: 0.2 });
            counters.forEach((c) => obs.observe(c));
        } else {
            counters.forEach(animateOne);
        }
    }

    function initCustomCursor() {
        if (reducedMotion) return;
        const dot = document.getElementById('custom-cursor');
        const ring = document.getElementById('custom-cursor-ring');
        if (!dot || !ring || !window.matchMedia('(pointer: fine)').matches) return;

        let mx = -100, my = -100, rx = -100, ry = -100;
        document.addEventListener('mousemove', (e) => {
            mx = e.clientX;
            my = e.clientY;
            dot.style.opacity = '1';
            ring.style.opacity = '1';
            dot.style.left = `${mx}px`;
            dot.style.top = `${my}px`;
        });
        document.addEventListener('mouseleave', () => {
            dot.style.opacity = '0';
            ring.style.opacity = '0';
        });
        document.addEventListener('mouseover', (e) => {
            const interactive = e.target.closest('a, button, .vehicle-card, .category-tile, input, select');
            ring.classList.toggle('hovered', Boolean(interactive));
        });
        function loop() {
            rx += (mx - rx) * 0.18;
            ry += (my - ry) * 0.18;
            ring.style.left = `${rx}px`;
            ring.style.top = `${ry}px`;
            requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
    }

    function bindDynamicInteractions(root = document) {
        if (reducedMotion) return;

        // 3D Tilt Cards
        root.querySelectorAll('.vehicle-card[data-tilt="true"]').forEach((card) => {
            if (card.dataset.tiltBound) return;
            card.dataset.tiltBound = '1';
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width - 0.5;
                const y = (e.clientY - rect.top) / rect.height - 0.5;
                card.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-4px)`;
            });
            card.addEventListener('mouseleave', () => {
                card.style.transform = '';
            });
        });

        // Magnetic CTA Buttons
        root.querySelectorAll('.magnetic-btn').forEach((btn) => {
            if (btn.dataset.magBound) return;
            btn.dataset.magBound = '1';
            btn.addEventListener('mousemove', (e) => {
                const rect = btn.getBoundingClientRect();
                const dx = (e.clientX - rect.left - rect.width / 2) * 0.18;
                const dy = (e.clientY - rect.top - rect.height / 2) * 0.18;
                btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
            });
            btn.addEventListener('mouseleave', () => {
                btn.style.transform = '';
            });
        });
    }

    function toast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const iconMap = {
            success: 'ri-checkbox-circle-fill text-success',
            error: 'ri-error-warning-fill text-danger',
            info: 'ri-sparkling-2-fill text-gold'
        };
        const item = document.createElement('div');
        item.className = `toast ${type}`;
        item.innerHTML = `<i class="${iconMap[type] || iconMap.info}"></i><div>${window.DriveElite.UI.escapeHTML(message)}</div>`;
        container.appendChild(item);
        setTimeout(() => {
            item.style.opacity = '0';
            item.style.transform = 'translateX(20px)';
            setTimeout(() => item.remove(), 260);
        }, 3800);
    }

    function initAll() {
        dismissPreloader();
        initLenis();
        initGSAP();
        initCounters();
        initCustomCursor();
        bindDynamicInteractions(document);
    }

    return { initAll, bindDynamicInteractions, scrollToTarget, toast };
})();

window.DriveElite.UI = (function () {
    function formatINR(amount, decimals = 0) {
        const num = Number(amount || 0);
        return `₹${num.toLocaleString('en-IN', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        })}`;
    }

    function escapeHTML(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeImageAttr(vehicle) {
        const fallback = window.DriveElite.Data.getFallbackImage(vehicle.name, vehicle.type);
        const primary = (vehicle.images && vehicle.images[0]) || fallback;
        return { primary, fallback };
    }

    function renderVehicleCard(vehicle) {
        const Store = window.DriveElite.Store;
        const user = Store.getCurrentUser();
        const isWish = Boolean(user && user.wishlist && user.wishlist.includes(vehicle.id));
        const isComp = Store.getState().compareIds.includes(vehicle.id);
        const { primary, fallback } = safeImageAttr(vehicle);
        const statusClass = vehicle.availability === 'Available'
            ? 'available'
            : vehicle.availability === 'Rented'
                ? 'rented'
                : 'maintenance';

        // Strict Car vs Bike metric badges
        const spec1 = vehicle.type === 'bike'
            ? `<div class="vc-spec-item"><i class="ri-speed-mini-line"></i> ${escapeHTML(vehicle.engineCapacity || `${vehicle.engineCC} cc`)}</div>`
            : `<div class="vc-spec-item"><i class="ri-group-line"></i> ${escapeHTML(vehicle.seatingCapacity)} Seats</div>`;
        const spec2 = `<div class="vc-spec-item"><i class="ri-settings-4-line"></i> ${escapeHTML((vehicle.transmission || '').split(' ')[0])}</div>`;
        const spec3 = vehicle.type === 'bike'
            ? `<div class="vc-spec-item"><i class="ri-shield-check-line"></i> ${escapeHTML(vehicle.absAvailability ? 'ABS' : 'Standard')}</div>`
            : `<div class="vc-spec-item"><i class="ri-gas-station-line"></i> ${escapeHTML(vehicle.fuelType)}</div>`;

        return `
        <article class="vehicle-card" data-tilt="true" data-vehicle-id="${escapeHTML(vehicle.id)}">
            <div class="vc-media">
                <img src="${escapeHTML(primary)}" alt="${escapeHTML(vehicle.name)}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'">
                <div class="vc-badges">
                    <span class="status-badge type-pill">${vehicle.type === 'bike' ? 'Bike' : 'Car'} • ${escapeHTML(vehicle.category)}</span>
                    <span class="status-badge ${statusClass}">${escapeHTML(vehicle.availability)}</span>
                </div>
                <div class="vc-float-actions">
                    <button type="button" class="vc-icon-btn ${isWish ? 'active' : ''}" data-action="wishlist" data-id="${escapeHTML(vehicle.id)}" title="Wishlist">
                        <i class="${isWish ? 'ri-heart-3-fill' : 'ri-heart-3-line'}"></i>
                    </button>
                    <button type="button" class="vc-icon-btn ${isComp ? 'active' : ''}" data-action="compare" data-id="${escapeHTML(vehicle.id)}" title="Compare">
                        <i class="ri-scales-3-line"></i>
                    </button>
                </div>
            </div>
            <div class="vc-body">
                <div class="vc-top">
                    <div>
                        <div class="vc-brand">${escapeHTML(vehicle.brand)} • ${escapeHTML(vehicle.year)}</div>
                        <h3 class="vc-title">${escapeHTML(vehicle.name)}</h3>
                    </div>
                    <div class="vc-rating"><i class="ri-star-fill"></i> ${Number(vehicle.rating || 4.9).toFixed(1)}</div>
                </div>
                <div class="vc-specs">
                    ${spec1}
                    ${spec2}
                    ${spec3}
                </div>
                <div class="vc-footer">
                    <div class="vc-price">
                        <strong>${formatINR(vehicle.dailyPrice)}</strong><span>/day</span>
                    </div>
                    <div class="vc-cta-group">
                        <button type="button" class="btn-outline" style="padding:0.45rem 0.75rem;font-size:0.8rem" data-action="details" data-id="${escapeHTML(vehicle.id)}">Details</button>
                        <button type="button" class="btn-gold-sm" data-action="book" data-id="${escapeHTML(vehicle.id)}">Rent Now</button>
                    </div>
                </div>
            </div>
        </article>`;
    }

    function renderAvailabilityCalendar(vehicleId, container) {
        if (!container) return;
        const Store = window.DriveElite.Store;
        const state = Store.getState();
        const vehicle = state.vehicles.find((v) => v.id === vehicleId);
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const monthName = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const bookings = state.bookings.filter(
            (b) => b.vehicleId === vehicleId && ['Pending', 'Approved', 'Confirmed', 'Active'].includes(b.status)
        );

        const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
            .map((w) => `<div class="cal-weekday">${w}</div>`)
            .join('');

        let cells = '';
        for (let i = 0; i < firstDay; i++) cells += `<div class="cal-day empty"></div>`;

        for (let day = 1; day <= daysInMonth; day++) {
            const dayStart = new Date(year, month, day, 0, 0, 0).getTime();
            const dayEnd = new Date(year, month, day, 23, 59, 59).getTime();
            const isBooked = bookings.some((b) => {
                const bs = new Date(b.pickupDt).getTime();
                const be = new Date(b.returnDt).getTime();
                return dayStart <= be && dayEnd >= bs;
            });
            const cls = vehicle?.availability === 'Maintenance' ? 'maint' : isBooked ? 'booked' : 'free';
            cells += `<div class="cal-day ${cls}" title="${isBooked ? 'Reserved' : 'Available'}">${day}</div>`;
        }

        container.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
                <strong style="font-size:0.9rem;">${escapeHTML(monthName)}</strong>
                <span class="text-gold" style="font-size:0.8rem;">${escapeHTML(vehicle?.name || '')}</span>
            </div>
            <div class="mini-calendar-grid">${weekdays}${cells}</div>
            <div class="cal-legend">
                <span><i style="background:var(--success)"></i> Available</span>
                <span><i style="background:var(--danger)"></i> Reserved</span>
                <span><i style="background:var(--warning)"></i> Maintenance</span>
            </div>
        `;
    }

    function openUtilityModal(title, htmlContent) {
        const modal = document.getElementById('utility-modal');
        const titleEl = document.getElementById('utility-modal-title');
        const bodyEl = document.getElementById('utility-modal-body');
        if (!modal || !titleEl || !bodyEl) return;
        titleEl.textContent = title;
        bodyEl.innerHTML = htmlContent;
        modal.classList.remove('hidden');
    }

    function closeUtilityModal() {
        document.getElementById('utility-modal')?.classList.add('hidden');
    }

    function openInvoiceModal(booking) {
        const modeLabel = booking.paymentStatus || 'Demo Simulation Paid';
        const html = `
            <div id="printable-invoice" style="display:flex;flex-direction:column;gap:1.1rem;">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;border-bottom:1px solid var(--border-soft);padding-bottom:1rem;">
                    <div>
                        <strong style="font-family:var(--font-display);font-size:1.35rem;color:var(--accent-primary);">DRIVE ELITE</strong>
                        <p class="text-muted" style="font-size:0.82rem;">Digital Concierge Tax Invoice &amp; Rental Receipt</p>
                    </div>
                    <div style="text-align:right;">
                        <div class="mono" style="font-weight:700;">#${escapeHTML(booking.id)}</div>
                        <small class="text-muted">Issued: ${escapeHTML((booking.createdAt || '').replace('T', ' '))}</small>
                    </div>
                </div>
                <div class="form-row-2">
                    <div class="spec-tile"><small>Client</small><strong>${escapeHTML(booking.customerName)}</strong><span class="text-muted" style="font-size:0.8rem;">${escapeHTML(booking.customerEmail)}</span></div>
                    <div class="spec-tile"><small>Vehicle &amp; Hub</small><strong>${escapeHTML(booking.vehicleName)} (${booking.vehicleType.toUpperCase()})</strong><span class="text-muted" style="font-size:0.8rem;">${escapeHTML(booking.pickupLocation)}</span></div>
                </div>
                <div class="form-row-2">
                    <div class="spec-tile"><small>Pickup Schedule</small><strong>${escapeHTML(booking.pickupDt.replace('T', ' '))}</strong></div>
                    <div class="spec-tile"><small>Return Schedule</small><strong>${escapeHTML(booking.returnDt.replace('T', ' '))}</strong></div>
                </div>
                <div style="background:var(--bg-input);padding:1rem;border-radius:10px;border:1px solid var(--border-soft);">
                    <div class="summary-line"><span>Base Rental (${booking.durationDays} days)</span><span>${formatINR(booking.basePrice, 2)}</span></div>
                    <div class="summary-line"><span>Additional Services</span><span>${formatINR(booking.additionalCharges || 0, 2)}</span></div>
                    <div class="summary-line"><span>Promo / Loyalty Discount ${booking.couponCode ? `(${escapeHTML(booking.couponCode)})` : ''}</span><span class="text-success">-${formatINR(booking.discountAmount || 0, 2)}</span></div>
                    <div class="summary-line"><span>Concierge Mobility Tax (10%)</span><span>${formatINR(booking.taxes, 2)}</span></div>
                    <div class="summary-line"><span>Refundable Security Deposit</span><span>${formatINR(booking.securityDeposit, 2)}</span></div>
                    <div class="summary-line total"><span>Total Payable Amount (INR)</span><span>${formatINR(booking.totalAmount, 2)}</span></div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
                    <span class="pill-status pill-confirmed">${escapeHTML(booking.status)} • ${escapeHTML(modeLabel)}</span>
                    <button type="button" class="btn-gold-sm no-print" onclick="window.print()"><i class="ri-printer-line"></i> Print / Save PDF</button>
                </div>
            </div>
        `;
        openUtilityModal(`Invoice ${booking.id}`, html);
    }

    return {
        formatINR,
        escapeHTML,
        renderVehicleCard,
        renderAvailabilityCalendar,
        openUtilityModal,
        closeUtilityModal,
        openInvoiceModal
    };
})();
