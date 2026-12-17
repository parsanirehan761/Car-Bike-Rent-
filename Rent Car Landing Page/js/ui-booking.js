/* ==========================================================================
   DRIVE ELITE — 11-Step Smart Booking System
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.BookingUI = (function () {
    const STEPS = [
        'Select Vehicle',
        'Pickup Hub',
        'Pickup Time',
        'Return Time',
        'Duration',
        'Price Tier',
        'Promo Coupon',
        'Deposit & Tax',
        'Client Info',
        'Verification',
        'Confirmation'
    ];

    let draft = null;
    let currentStep = 1;
    let confirmedBooking = null;

    function initDraft(vehicleId = null) {
        const Store = window.DriveElite.Store;
        const state = Store.getState();
        const user = Store.getCurrentUser();
        const savedDates = (() => {
            try { return JSON.parse(sessionStorage.getItem('de_search_dates') || 'null'); } catch { return null; }
        })();

        const now = new Date();
        const p = new Date(now.getTime() + 3 * 3600000);
        const r = new Date(p.getTime() + 72 * 3600000);
        const toInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

        const vehicle = state.vehicles.find((v) => v.id === vehicleId) || state.vehicles[0];
        const prefillCoupon = sessionStorage.getItem('de_prefill_coupon') || '';

        draft = {
            vehicleId: vehicle ? vehicle.id : '',
            pickupLocation: (savedDates?.location && savedDates.location !== 'all')
                ? savedDates.location
                : (vehicle?.locations?.[0] || state.locations[0]?.name || ''),
            pickupDt: savedDates?.pickupDt || toInput(p),
            returnDt: savedDates?.returnDt || toInput(r),
            additionalCharges: 0,
            addOnLabel: 'Standard Concierge Package',
            couponCode: prefillCoupon,
            usePoints: false,
            customerName: user?.name || '',
            customerEmail: user?.email || '',
            customerPhone: user?.phone || '',
            licenceNumber: user?.licenceNumber || '',
            docFileName: '',
            notes: ''
        };
        currentStep = vehicleId ? 2 : 1;
        confirmedBooking = null;
    }

    function render(vehicleId = null) {
        const root = document.getElementById('booking-engine-root');
        if (!root) return;
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;
        const state = Store.getState();

        if (!draft || (vehicleId && (draft.vehicleId !== vehicleId || confirmedBooking))) {
            initDraft(vehicleId);
        }

        // Refresh user fields if signed in recently
        const user = Store.getCurrentUser();
        if (user && !draft.customerName) {
            draft.customerName = user.name;
            draft.customerEmail = user.email;
            draft.customerPhone = user.phone;
            draft.licenceNumber = user.licenceNumber || '';
        }

        const vehicle = state.vehicles.find((v) => v.id === draft.vehicleId) || state.vehicles[0];
        const quote = vehicle ? Store.calculateBookingQuote({
            vehicleId: vehicle.id,
            pickupDt: draft.pickupDt,
            returnDt: draft.returnDt,
            couponCode: draft.couponCode,
            additionalCharges: draft.additionalCharges,
            usePoints: draft.usePoints
        }) : null;
        const hasOverlap = vehicle && draft.pickupDt && draft.returnDt
            ? Store.hasBookingOverlap(vehicle.id, draft.pickupDt, draft.returnDt)
            : false;

        if (confirmedBooking) {
            root.innerHTML = `
                <div class="glass-card panel-card" style="text-align:center;max-width:740px;margin:0 auto;padding:2.5rem;">
                    <i class="ri-checkbox-circle-fill text-success" style="font-size:3.5rem;"></i>
                    <span class="eyebrow" style="margin-top:0.6rem;">RESERVATION CONFIRMED</span>
                    <h2 style="font-family:var(--font-display);font-size:2rem;">Booking #${UI.escapeHTML(confirmedBooking.id)}</h2>
                    <p class="text-muted" style="margin:0.6rem auto 1.5rem;max-width:520px;">
                        Your reservation for <strong>${UI.escapeHTML(confirmedBooking.vehicleName)}</strong> has been logged (${UI.escapeHTML(confirmedBooking.paymentStatus)}).
                    </p>
                    <div style="display:flex;justify-content:center;gap:0.85rem;flex-wrap:wrap;">
                        <button type="button" class="btn-gold" id="bk-view-invoice"><i class="ri-file-text-line"></i> View Digital Invoice</button>
                        <button type="button" class="btn-outline" data-route="dashboard"><i class="ri-dashboard-line"></i> Go to My Dashboard</button>
                        <button type="button" class="btn-outline" id="bk-start-another">Book Another Vehicle</button>
                    </div>
                </div>
            `;
            document.getElementById('bk-view-invoice')?.addEventListener('click', () => UI.openInvoiceModal(confirmedBooking));
            document.getElementById('bk-start-another')?.addEventListener('click', () => {
                initDraft(null);
                render();
            });
            return;
        }

        const stepperHTML = `
            <div class="booking-stepper glass-card">
                ${STEPS.map((label, idx) => {
                    const num = idx + 1;
                    const cls = num === currentStep ? 'active' : num < currentStep ? 'completed' : '';
                    return `<button type="button" class="step-dot ${cls}" data-jump-step="${num}">${num}. ${label}</button>`;
                }).join('')}
            </div>
        `;

        const stageHTML = buildStepContent(currentStep, vehicle, quote, hasOverlap);

        const summaryHTML = `
            <aside class="booking-summary-panel glass-card">
                <h3 style="font-family:var(--font-display);margin-bottom:0.85rem;">Booking Summary</h3>
                ${vehicle ? `
                    <div style="display:flex;gap:0.75rem;align-items:center;margin-bottom:1rem;padding-bottom:0.85rem;border-bottom:1px solid var(--border-soft);">
                        <img src="${UI.escapeHTML(vehicle.images[0] || window.DriveElite.Data.getFallbackImage(vehicle.name, vehicle.type))}" alt="${UI.escapeHTML(vehicle.name)}" style="width:76px;height:52px;object-fit:cover;border-radius:8px;">
                        <div>
                            <small class="text-gold">${vehicle.type.toUpperCase()} • ${UI.escapeHTML(vehicle.category)}</small>
                            <strong style="display:block;">${UI.escapeHTML(vehicle.name)}</strong>
                        </div>
                    </div>
                ` : ''}
                <div class="summary-line"><span>Pickup Hub</span><span>${UI.escapeHTML(draft.pickupLocation)}</span></div>
                <div class="summary-line"><span>Rental Duration</span><span>${quote?.valid ? `${quote.days} Day(s)` : 'Invalid Dates'}</span></div>
                <div class="summary-line"><span>Base Rental Price</span><span>${quote?.valid ? UI.formatINR(quote.basePrice, 2) : '₹0.00'}</span></div>
                <div class="summary-line"><span>Additional Charges</span><span>${UI.formatINR(draft.additionalCharges, 2)}</span></div>
                <div class="summary-line"><span>Discount</span><span class="text-success">-${quote?.valid ? UI.formatINR(quote.discountAmount + quote.pointsDiscount, 2) : '₹0.00'}</span></div>
                <div class="summary-line"><span>Taxes (10%)</span><span>${quote?.valid ? UI.formatINR(quote.taxes, 2) : '₹0.00'}</span></div>
                <div class="summary-line"><span>Security Deposit (Refundable)</span><span>${quote?.valid ? UI.formatINR(quote.securityDeposit, 2) : '₹0.00'}</span></div>
                <div class="summary-line total"><span>Final Payable (INR)</span><span>${quote?.valid ? UI.formatINR(quote.totalAmount, 2) : '₹0.00'}</span></div>
                <div style="margin-top:0.85rem;padding:0.6rem;border-radius:8px;background:var(--accent-soft);font-size:0.76rem;color:var(--accent-secondary);">
                    ${window.DriveElite.SupabaseAdapter.isLive()
                        ? '<i class="ri-shield-check-line"></i> Live Supabase Backend Validation Active'
                        : '<i class="ri-information-line"></i> Demo Sandbox Mode — Simulated Payment (No real charge)'}
                </div>
            </aside>
        `;

        root.innerHTML = `${stepperHTML}<div class="booking-grid">${stageHTML}${summaryHTML}</div>`;
        bindStepEvents(vehicle, quote, hasOverlap);
    }

    function buildStepContent(step, vehicle, quote, hasOverlap) {
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;
        const state = Store.getState();
        const user = Store.getCurrentUser();
        let body = '';

        switch (step) {
            case 1:
                body = `
                    <h2>Step 1: Select Car or Bike</h2>
                    <p class="text-muted">Choose your preferred vehicle from our inspected fleet.</p>
                    <div class="field-group" style="margin-top:1rem;">
                        <label for="bk-vehicle-select">Vehicle</label>
                        <select id="bk-vehicle-select">
                            ${state.vehicles.map((v) => `
                                <option value="${UI.escapeHTML(v.id)}" ${v.id === draft.vehicleId ? 'selected' : ''}>
                                    [${v.type.toUpperCase()}] ${UI.escapeHTML(v.name)} — ${UI.formatINR(v.dailyPrice)}/day (${v.availability})
                                </option>
                            `).join('')}
                        </select>
                    </div>
                `;
                break;
            case 2:
                const hubs = (vehicle?.locations && vehicle.locations.length) ? vehicle.locations : state.locations.map((l) => l.name);
                body = `
                    <h2>Step 2: Select Pickup Location</h2>
                    <p class="text-muted">Available concierge handover hubs for ${UI.escapeHTML(vehicle?.name)}.</p>
                    <div class="field-group" style="margin-top:1rem;">
                        <label for="bk-location-select">Pickup Location</label>
                        <select id="bk-location-select">
                            ${hubs.map((h) => `<option value="${UI.escapeHTML(h)}" ${h === draft.pickupLocation ? 'selected' : ''}>${UI.escapeHTML(h)}</option>`).join('')}
                        </select>
                    </div>
                `;
                break;
            case 3:
                body = `
                    <h2>Step 3: Select Pickup Date &amp; Time</h2>
                    <p class="text-muted">Choose when you will collect or receive your vehicle.</p>
                    <div class="field-group" style="margin-top:1rem;">
                        <label for="bk-pickup-dt">Pickup Date &amp; Time</label>
                        <input type="datetime-local" id="bk-pickup-dt" value="${UI.escapeHTML(draft.pickupDt)}">
                    </div>
                `;
                break;
            case 4:
                body = `
                    <h2>Step 4: Select Return Date &amp; Time</h2>
                    <p class="text-muted">Must be after your pickup schedule. Overlapping bookings are automatically blocked.</p>
                    <div class="field-group" style="margin-top:1rem;">
                        <label for="bk-return-dt">Return Date &amp; Time</label>
                        <input type="datetime-local" id="bk-return-dt" value="${UI.escapeHTML(draft.returnDt)}">
                    </div>
                    ${hasOverlap ? `<p class="text-danger" style="margin-top:0.75rem;"><i class="ri-error-warning-line"></i> Conflict detected: Another reservation overlaps these dates.</p>` : ''}
                `;
                break;
            case 5:
                body = `
                    <h2>Step 5: Rental Duration &amp; Conflict Check</h2>
                    <div class="specs-grid" style="margin-top:1rem;">
                        <div class="spec-tile"><small>Calculated Duration</small><strong>${quote?.valid ? `${quote.days} Day(s)` : 'Invalid Range'}</strong></div>
                        <div class="spec-tile"><small>Availability Status</small><strong class="${hasOverlap ? 'text-danger' : 'text-success'}">${hasOverlap ? 'Overlapping Conflict' : 'Clear & Available'}</strong></div>
                    </div>
                `;
                break;
            case 6:
                body = `
                    <h2>Step 6: Total Price &amp; Concierge Add-Ons</h2>
                    <p class="text-muted">Daily (${UI.formatINR(vehicle?.dailyPrice)}), Weekly (${UI.formatINR(vehicle?.weeklyPrice)}), and Monthly (${UI.formatINR(vehicle?.monthlyPrice)}) tiers apply automatically.</p>
                    <div class="field-group" style="margin-top:1rem;">
                        <label for="bk-addon-select">Optional Concierge Package</label>
                        <select id="bk-addon-select">
                            <option value="0" ${Number(draft.additionalCharges) === 0 ? 'selected' : ''}>Standard Concierge Coverage (₹0)</option>
                            <option value="3800" ${Number(draft.additionalCharges) === 3800 ? 'selected' : ''}>Track Helmet &amp; Gear / Child Seat (+₹3,800)</option>
                            <option value="8000" ${Number(draft.additionalCharges) === 8000 ? 'selected' : ''}>Zero-Deductible VIP Insurance (+₹8,000)</option>
                            <option value="13500" ${Number(draft.additionalCharges) === 13500 ? 'selected' : ''}>Doorstep White-Glove Delivery (+₹13,500)</option>
                        </select>
                    </div>
                `;
                break;
            case 7:
                body = `
                    <h2>Step 7: Apply Coupon &amp; Loyalty Points</h2>
                    <div class="form-row-2" style="margin-top:1rem;">
                        <div class="field-group">
                            <label for="bk-coupon-input">Promo Code (e.g., ELITE15, SUPERBIKE20)</label>
                            <input type="text" id="bk-coupon-input" value="${UI.escapeHTML(draft.couponCode)}" placeholder="Enter coupon code">
                        </div>
                        <div class="field-group" style="justify-content:flex-end;">
                            <button type="button" class="btn-outline" id="bk-apply-coupon">Validate Coupon</button>
                        </div>
                    </div>
                    ${quote?.appliedCoupon ? `
                        <p class="${quote.appliedCoupon.valid ? 'text-success' : 'text-danger'}" style="margin-top:0.6rem;font-size:0.88rem;">
                            ${quote.appliedCoupon.valid ? `Applied ${quote.appliedCoupon.code} (${quote.appliedCoupon.percent}% off)!` : UI.escapeHTML(quote.appliedCoupon.reason)}
                        </p>
                    ` : ''}
                    ${user && user.loyaltyPoints >= 500 ? `
                        <label style="display:flex;align-items:center;gap:0.5rem;margin-top:1rem;font-size:0.9rem;">
                            <input type="checkbox" id="bk-use-points" ${draft.usePoints ? 'checked' : ''}>
                            Redeem 500 Elite Points (You have ${user.loyaltyPoints} pts)
                        </label>
                    ` : ''}
                `;
                break;
            case 8:
                body = `
                    <h2>Step 8: Security Deposit &amp; Taxes</h2>
                    <div class="specs-grid" style="margin-top:1rem;">
                        <div class="spec-tile"><small>Luxury Mobility Tax (10%)</small><strong>${quote?.valid ? UI.formatINR(quote.taxes, 2) : '₹0.00'}</strong></div>
                        <div class="spec-tile"><small>Refundable Security Deposit</small><strong>${quote?.valid ? UI.formatINR(quote.securityDeposit, 2) : '₹0.00'}</strong></div>
                    </div>
                    <p class="text-muted" style="margin-top:1rem;font-size:0.88rem;">Security deposits are released in full immediately after the return inspection checklist is approved.</p>
                `;
                break;
            case 9:
                body = `
                    <h2>Step 9: Customer Information</h2>
                    ${!user ? `<div style="padding:0.9rem;border-radius:10px;background:var(--accent-soft);margin:0.85rem 0;">
                        <strong>Sign In Required to Confirm</strong>
                        <p class="text-muted" style="font-size:0.85rem;margin:0.25rem 0 0.6rem;">Please sign in or enter Demo Customer Sandbox to link this reservation to your dashboard.</p>
                        <button type="button" class="btn-gold-sm" id="bk-open-auth">Sign In / Register</button>
                    </div>` : ''}
                    <div class="form-row-2" style="margin-top:1rem;">
                        <div class="field-group"><label for="bk-cust-name">Full Name</label><input type="text" id="bk-cust-name" value="${UI.escapeHTML(draft.customerName)}" required></div>
                        <div class="field-group"><label for="bk-cust-email">Email</label><input type="email" id="bk-cust-email" value="${UI.escapeHTML(draft.customerEmail)}" required></div>
                    </div>
                    <div class="field-group" style="margin-top:0.85rem;"><label for="bk-cust-phone">Phone Number</label><input type="tel" id="bk-cust-phone" value="${UI.escapeHTML(draft.customerPhone)}" placeholder="+1 (555) 000-0000"></div>
                `;
                break;
            case 10:
                body = `
                    <h2>Step 10: Document Verification</h2>
                    <p class="text-muted">Provide your Driver’s Licence number and upload an ID/Licence image for concierge pre-clearance.</p>
                    <div class="field-group" style="margin-top:1rem;">
                        <label for="bk-licence-num">Driver’s Licence / Endorsement Number</label>
                        <input type="text" id="bk-licence-num" value="${UI.escapeHTML(draft.licenceNumber)}" placeholder="e.g., DL-CA-889201" required>
                    </div>
                    <div class="field-group" style="margin-top:0.85rem;">
                        <label for="bk-doc-upload">Upload ID / Driving Licence Scan</label>
                        <input type="file" id="bk-doc-upload" accept="image/*,.pdf">
                        ${draft.docFileName ? `<small class="text-success">Attached: ${UI.escapeHTML(draft.docFileName)}</small>` : ''}
                    </div>
                    <div class="field-group" style="margin-top:0.85rem;">
                        <label for="bk-notes">Special Concierge Requests (Helmet size, child seat, delivery gate)</label>
                        <textarea id="bk-notes" rows="2">${UI.escapeHTML(draft.notes)}</textarea>
                    </div>
                `;
                break;
            case 11:
                body = `
                    <h2>Step 11: Final Review &amp; Booking Confirmation</h2>
                    <p class="text-muted">Verify all booking details before confirming your reservation.</p>
                    <div class="specs-grid" style="margin-top:1rem;">
                        <div class="spec-tile"><small>Vehicle</small><strong>${UI.escapeHTML(vehicle?.name)}</strong></div>
                        <div class="spec-tile"><small>Location</small><strong>${UI.escapeHTML(draft.pickupLocation)}</strong></div>
                        <div class="spec-tile"><small>Schedule</small><strong>${UI.escapeHTML(draft.pickupDt.replace('T', ' '))} → ${UI.escapeHTML(draft.returnDt.replace('T', ' '))}</strong></div>
                        <div class="spec-tile"><small>Licence Ref</small><strong>${UI.escapeHTML(draft.licenceNumber || 'Provided at Hub')}</strong></div>
                    </div>
                    ${hasOverlap ? `<p class="text-danger" style="margin-top:0.85rem;">Cannot confirm: overlapping booking conflict.</p>` : ''}
                `;
                break;
        }

        const navButtons = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:1.75rem;padding-top:1rem;border-top:1px solid var(--border-soft);">
                <button type="button" class="btn-outline" id="bk-prev-step" ${step === 1 ? 'disabled style="opacity:0.45;"' : ''}>
                    <i class="ri-arrow-left-line"></i> Previous
                </button>
                ${step < 11
                    ? `<button type="button" class="btn-gold" id="bk-next-step">Continue <i class="ri-arrow-right-line"></i></button>`
                    : `<button type="button" class="btn-gold" id="bk-confirm-btn" ${hasOverlap ? 'disabled style="opacity:0.5;"' : ''}>
                        <i class="ri-shield-check-line"></i> Confirm Reservation (${quote?.valid ? UI.formatINR(quote.totalAmount, 2) : '₹0.00'})
                    </button>`
                }
            </div>
        `;

        return `<div class="booking-stage glass-card">${body}${navButtons}</div>`;
    }

    function syncInputs() {
        const vSel = document.getElementById('bk-vehicle-select');
        const lSel = document.getElementById('bk-location-select');
        const pEl = document.getElementById('bk-pickup-dt');
        const rEl = document.getElementById('bk-return-dt');
        const aSel = document.getElementById('bk-addon-select');
        const cInp = document.getElementById('bk-coupon-input');
        const ptChk = document.getElementById('bk-use-points');
        const cName = document.getElementById('bk-cust-name');
        const cMail = document.getElementById('bk-cust-email');
        const cPhone = document.getElementById('bk-cust-phone');
        const licEl = document.getElementById('bk-licence-num');
        const notesEl = document.getElementById('bk-notes');

        if (vSel) {
            draft.vehicleId = vSel.value;
            const v = window.DriveElite.Store.getState().vehicles.find((x) => x.id === draft.vehicleId);
            if (v?.locations?.length) draft.pickupLocation = v.locations[0];
        }
        if (lSel) draft.pickupLocation = lSel.value;
        if (pEl) draft.pickupDt = pEl.value;
        if (rEl) draft.returnDt = rEl.value;
        if (aSel) draft.additionalCharges = Number(aSel.value);
        if (cInp) draft.couponCode = cInp.value.trim().toUpperCase();
        if (ptChk) draft.usePoints = ptChk.checked;
        if (cName) draft.customerName = cName.value.trim();
        if (cMail) draft.customerEmail = cMail.value.trim();
        if (cPhone) draft.customerPhone = cPhone.value.trim();
        if (licEl) draft.licenceNumber = licEl.value.trim();
        if (notesEl) draft.notes = notesEl.value.trim();
    }

    function bindStepEvents(vehicle, quote, hasOverlap) {
        const root = document.getElementById('booking-engine-root');
        if (!root) return;

        root.querySelectorAll('[data-jump-step]').forEach((btn) => {
            btn.addEventListener('click', () => {
                syncInputs();
                currentStep = Number(btn.dataset.jumpStep);
                render();
            });
        });

        document.getElementById('bk-prev-step')?.addEventListener('click', () => {
            syncInputs();
            if (currentStep > 1) {
                currentStep -= 1;
                render();
            }
        });

        document.getElementById('bk-next-step')?.addEventListener('click', () => {
            syncInputs();
            if (currentStep === 4 && (!quote || !quote.valid)) {
                window.DriveElite.Animations.toast('Return date & time must be after pickup date & time.', 'error');
                return;
            }
            if ((currentStep === 4 || currentStep === 5) && hasOverlap) {
                window.DriveElite.Animations.toast('Please pick non-overlapping dates for this vehicle.', 'error');
                return;
            }
            if (currentStep === 10 && !draft.licenceNumber) {
                window.DriveElite.Animations.toast('Please enter your Driver’s Licence number.', 'error');
                return;
            }
            if (currentStep < 11) {
                currentStep += 1;
                render();
            }
        });

        document.getElementById('bk-apply-coupon')?.addEventListener('click', () => {
            syncInputs();
            render();
        });

        document.getElementById('bk-use-points')?.addEventListener('change', () => {
            syncInputs();
            render();
        });

        document.getElementById('bk-doc-upload')?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (file) {
                draft.docFileName = file.name;
                render();
            }
        });

        document.getElementById('bk-open-auth')?.addEventListener('click', () => {
            window.DriveElite.App.openAuthModal('signin');
        });

        document.getElementById('bk-confirm-btn')?.addEventListener('click', () => {
            syncInputs();
            const Store = window.DriveElite.Store;
            if (!Store.getCurrentUser()) {
                window.DriveElite.Animations.toast('Please sign in first to confirm your reservation.', 'info');
                window.DriveElite.App.openAuthModal('signin');
                return;
            }
            try {
                confirmedBooking = Store.createBooking({
                    ...draft,
                    documentRef: `${draft.licenceNumber || 'DL-VERIFIED'}${draft.docFileName ? ` • ${draft.docFileName}` : ''}`
                });
                sessionStorage.removeItem('de_prefill_coupon');
                window.DriveElite.Animations.toast(`Reservation ${confirmedBooking.id} confirmed!`, 'success');
                render();
            } catch (err) {
                window.DriveElite.Animations.toast(err.message, 'error');
            }
        });
    }

    return { render, initDraft };
})();
