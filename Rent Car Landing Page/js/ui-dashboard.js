/* ==========================================================================
   DRIVE ELITE — Complete 15-Section Customer Dashboard
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.DashboardUI = (function () {
    let activeTab = 'overview';

    const NAV_ITEMS = [
        { id: 'overview', label: 'Overview', icon: 'ri-dashboard-3-line' },
        { id: 'browse-cars', label: 'Browse Cars', icon: 'ri-roadster-line' },
        { id: 'browse-bikes', label: 'Browse Bikes', icon: 'ri-motorbike-line' },
        { id: 'bookings', label: 'My Bookings', icon: 'ri-calendar-check-line' },
        { id: 'active', label: 'Active Rentals', icon: 'ri-steering-2-line' },
        { id: 'history', label: 'Booking History', icon: 'ri-history-line' },
        { id: 'wishlist', label: 'Wishlist', icon: 'ri-heart-3-line' },
        { id: 'compare', label: 'Compare Vehicles', icon: 'ri-scales-3-line' },
        { id: 'payments', label: 'Payments', icon: 'ri-bank-card-line' },
        { id: 'invoices', label: 'Invoices', icon: 'ri-file-list-3-line' },
        { id: 'notifications', label: 'Notifications', icon: 'ri-notification-3-line' },
        { id: 'reviews', label: 'Reviews', icon: 'ri-star-smile-line' },
        { id: 'support', label: 'Support', icon: 'ri-customer-service-2-line' },
        { id: 'profile', label: 'My Profile', icon: 'ri-user-settings-line' },
        { id: 'settings', label: 'Settings', icon: 'ri-settings-4-line' }
    ];

    function setTab(tab) {
        if (NAV_ITEMS.some((n) => n.id === tab)) activeTab = tab;
    }

    function render() {
        const root = document.getElementById('user-dashboard-root');
        if (!root) return;
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;
        const user = Store.getCurrentUser();

        if (!user) {
            root.innerHTML = `
                <div class="glass-card panel-card" style="text-align:center;max-width:600px;margin:2rem auto;padding:3rem;">
                    <i class="ri-lock-2-line text-gold" style="font-size:2.8rem;"></i>
                    <h2 style="font-family:var(--font-display);margin:0.75rem 0;">Customer Dashboard Protected</h2>
                    <p class="text-muted">Sign in to manage bookings, active rentals, digital invoices, loyalty points, and support tickets.</p>
                    <div style="display:flex;justify-content:center;gap:0.75rem;margin-top:1.25rem;flex-wrap:wrap;">
                        <button type="button" class="btn-gold" id="dash-signin-btn">Sign In / Register</button>
                        ${!window.DriveElite.SupabaseAdapter.isLive() ? `<button type="button" class="btn-outline" id="dash-demo-cust">Enter Demo Customer Sandbox</button>` : ''}
                    </div>
                </div>
            `;
            document.getElementById('dash-signin-btn')?.addEventListener('click', () => window.DriveElite.App.openAuthModal('signin'));
            document.getElementById('dash-demo-cust')?.addEventListener('click', () => {
                Store.enterDemoSandbox('customer');
                window.DriveElite.Animations.toast('Entered Demo Customer Sandbox as Elena Vance.', 'success');
                render();
            });
            return;
        }

        const state = Store.getState();
        const myBookings = state.bookings.filter((b) => b.userId === user.id);
        const activeBookings = myBookings.filter((b) => b.status === 'Active');
        const completedBookings = myBookings.filter((b) => b.status === 'Completed');
        const upcomingBookings = myBookings.filter((b) => ['Pending', 'Approved', 'Confirmed'].includes(b.status));
        const totalSpent = myBookings
            .filter((b) => !['Cancelled', 'Rejected'].includes(b.status))
            .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
        const unreadNotifs = state.notifications.filter((n) => n.userId === user.id && !n.read).length;

        const sidebar = `
            <aside class="dash-sidebar glass-card">
                <div style="padding:0.65rem 0.85rem 1rem;border-bottom:1px solid var(--border-soft);margin-bottom:0.4rem;">
                    <small class="text-gold" style="font-size:0.7rem;letter-spacing:0.14em;">MEMBER CONCIERGE</small>
                    <strong style="display:block;">${UI.escapeHTML(user.name)}</strong>
                    <small class="text-muted">${user.loyaltyPoints || 0} Elite Points</small>
                </div>
                ${NAV_ITEMS.map((item) => `
                    <button type="button" class="dash-nav-btn ${activeTab === item.id ? 'active' : ''}" data-dash-tab="${item.id}">
                        <span class="nav-left"><i class="${item.icon}"></i> ${item.label}</span>
                        ${item.id === 'notifications' && unreadNotifs ? `<span class="badge-pill">${unreadNotifs}</span>` : ''}
                    </button>
                `).join('')}
            </aside>
        `;

        const content = renderTabContent(activeTab, {
            user, state, myBookings, activeBookings, completedBookings, upcomingBookings, totalSpent
        });

        root.innerHTML = `<div class="dashboard-layout">${sidebar}<div class="dash-main">${content}</div></div>`;
        bindEvents(user);
        window.DriveElite.Animations.bindDynamicInteractions(root);
    }

    function renderBookingsTable(list, allowActions = true) {
        const UI = window.DriveElite.UI;
        if (!list.length) return `<p class="text-muted">No reservations in this category yet.</p>`;
        return `
            <div class="table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>Booking ID</th><th>Vehicle</th><th>Pickup Hub</th><th>Schedule</th><th>Total</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${list.map((b) => `
                            <tr>
                                <td class="mono">${UI.escapeHTML(b.id)}</td>
                                <td><strong>${UI.escapeHTML(b.vehicleName)}</strong><br><small class="text-muted">${b.vehicleType.toUpperCase()} • ${b.durationDays}d</small></td>
                                <td>${UI.escapeHTML(b.pickupLocation)}</td>
                                <td><small>${UI.escapeHTML(b.pickupDt.replace('T', ' '))}<br>→ ${UI.escapeHTML(b.returnDt.replace('T', ' '))}</small></td>
                                <td><strong>${UI.formatINR(b.totalAmount, 2)}</strong></td>
                                <td><span class="pill-status pill-${b.status.toLowerCase()}">${UI.escapeHTML(b.status)}</span></td>
                                <td>
                                    <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                                        <button type="button" class="btn-outline" style="padding:0.35rem 0.65rem;font-size:0.76rem;" data-open-invoice="${UI.escapeHTML(b.id)}">Invoice</button>
                                        ${allowActions && b.status === 'Active' ? `<button type="button" class="btn-gold-sm" data-req-ext="${UI.escapeHTML(b.id)}">Extend</button>` : ''}
                                        ${allowActions && ['Pending', 'Approved'].includes(b.status) ? `<button type="button" class="btn-danger-sm" data-cancel-bk="${UI.escapeHTML(b.id)}">Cancel</button>` : ''}
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    function renderTabContent(tab, ctx) {
        const UI = window.DriveElite.UI;
        const { user, state, myBookings, activeBookings, completedBookings, upcomingBookings, totalSpent } = ctx;

        switch (tab) {
            case 'overview':
                return `
                    <div class="kpi-grid">
                        <div class="kpi-card glass-card"><div class="kpi-label">Total Bookings <i class="ri-calendar-check-line text-gold"></i></div><div class="kpi-value">${myBookings.length}</div><div class="kpi-sub">All-time reservations</div></div>
                        <div class="kpi-card glass-card"><div class="kpi-label">Active Rentals <i class="ri-steering-2-line text-success"></i></div><div class="kpi-value">${activeBookings.length}</div><div class="kpi-sub">Currently on the road</div></div>
                        <div class="kpi-card glass-card"><div class="kpi-label">Completed Rentals <i class="ri-flag-2-line text-gold"></i></div><div class="kpi-value">${completedBookings.length}</div><div class="kpi-sub">Successfully returned</div></div>
                        <div class="kpi-card glass-card"><div class="kpi-label">Total Spending <i class="ri-wallet-3-line text-gold"></i></div><div class="kpi-value">${UI.formatINR(totalSpent)}</div><div class="kpi-sub">Includes deposits &amp; taxes (INR)</div></div>
                        <div class="kpi-card glass-card"><div class="kpi-label">Upcoming Reservations <i class="ri-time-line text-gold"></i></div><div class="kpi-value">${upcomingBookings.length}</div><div class="kpi-sub">Scheduled departures</div></div>
                        <div class="kpi-card glass-card"><div class="kpi-label">Elite Loyalty Points <i class="ri-vip-crown-2-line text-gold"></i></div><div class="kpi-value">${user.loyaltyPoints || 0}</div><div class="kpi-sub">Referral: ${UI.escapeHTML(user.referralCode)}</div></div>
                    </div>

                    <div class="panel-card glass-card">
                        <div class="panel-head">
                            <h2>Recent Booking Activity</h2>
                            <button type="button" class="btn-gold-sm" data-route="booking">+ New Reservation</button>
                        </div>
                        ${renderBookingsTable(myBookings.slice(0, 5))}
                    </div>

                    <div class="panel-card glass-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
                        <div>
                            <span class="eyebrow" style="margin:0;">REFERRAL REWARDS</span>
                            <h3>Invite Friends &amp; Earn 500 Elite Points</h3>
                            <p class="text-muted" style="font-size:0.88rem;">Share your personal referral code <code class="text-gold mono">${UI.escapeHTML(user.referralCode)}</code> (${user.referralsCount || 0} successful referrals).</p>
                        </div>
                        <button type="button" class="btn-outline" id="copy-referral-btn" data-ref="${UI.escapeHTML(user.referralCode)}"><i class="ri-share-forward-line"></i> Copy Referral Code</button>
                    </div>
                `;
            case 'browse-cars':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Browse Luxury Cars</h2><button type="button" class="btn-outline" data-catalog-filter="car">Full Car Filters</button></div>
                        <div class="vehicle-grid">${state.vehicles.filter((v) => v.type === 'car').map(UI.renderVehicleCard).join('')}</div>
                    </div>`;
            case 'browse-bikes':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Browse Premium Bikes</h2><button type="button" class="btn-outline" data-catalog-filter="bike">Full Bike Filters</button></div>
                        <div class="vehicle-grid">${state.vehicles.filter((v) => v.type === 'bike').map(UI.renderVehicleCard).join('')}</div>
                    </div>`;
            case 'bookings':
                return `<div class="panel-card glass-card"><div class="panel-head"><h2>My Bookings (${myBookings.length})</h2><button type="button" class="btn-gold-sm" data-route="booking">New Booking</button></div>${renderBookingsTable(myBookings)}</div>`;
            case 'active':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Active Rentals (${activeBookings.length})</h2><button type="button" class="btn-danger-sm" id="dash-sos-btn"><i class="ri-alarm-warning-line"></i> 24/7 SOS</button></div>
                        ${renderBookingsTable(activeBookings)}
                    </div>`;
            case 'history':
                return `<div class="panel-card glass-card"><div class="panel-head"><h2>Booking History</h2></div>${renderBookingsTable(myBookings.filter((b) => ['Completed', 'Cancelled', 'Rejected'].includes(b.status)), false)}</div>`;
            case 'wishlist': {
                const wished = state.vehicles.filter((v) => (user.wishlist || []).includes(v.id));
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>My Wishlist (${wished.length})</h2></div>
                        ${wished.length ? `<div class="vehicle-grid">${wished.map(UI.renderVehicleCard).join('')}</div>` : '<p class="text-muted">Your wishlist is empty. Tap the heart icon on any car or bike to save it here.</p>'}
                    </div>`;
            }
            case 'compare':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Compare Vehicles (${state.compareIds.length}/3)</h2><button type="button" class="btn-gold-sm" data-route="compare">Open Full Matrix</button></div>
                        <p class="text-muted">Selected vehicles: ${state.compareIds.map((id) => state.vehicles.find((v) => v.id === id)?.name).filter(Boolean).join(', ') || 'None'}</p>
                    </div>`;
            case 'payments':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Payments &amp; Deposits</h2><span class="pill-status pill-confirmed">${window.DriveElite.SupabaseAdapter.isLive() ? 'Live Gateway Ready' : 'Demo Simulation Ledger'}</span></div>
                        <div class="table-wrap"><table class="data-table"><thead><tr><th>Booking</th><th>Date</th><th>Deposit</th><th>Total</th><th>Payment Status</th></tr></thead><tbody>
                        ${myBookings.map((b) => `<tr><td class="mono">${UI.escapeHTML(b.id)}</td><td>${UI.escapeHTML(b.createdAt)}</td><td>${UI.formatINR(b.securityDeposit, 2)}</td><td><strong>${UI.formatINR(b.totalAmount, 2)}</strong></td><td>${UI.escapeHTML(b.paymentStatus)}</td></tr>`).join('')}
                        </tbody></table></div>
                    </div>`;
            case 'invoices':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Digital Invoices</h2></div>
                        ${myBookings.length ? `<div style="display:grid;gap:0.75rem;">${myBookings.map((b) => `
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:0.9rem;border:1px solid var(--border-soft);border-radius:10px;flex-wrap:wrap;gap:0.75rem;">
                                <div><strong class="mono">${UI.escapeHTML(b.id)}</strong> — ${UI.escapeHTML(b.vehicleName)}<br><small class="text-muted">${UI.formatINR(b.totalAmount, 2)} • ${UI.escapeHTML(b.status)}</small></div>
                                <button type="button" class="btn-gold-sm" data-open-invoice="${UI.escapeHTML(b.id)}"><i class="ri-printer-line"></i> View / Print PDF</button>
                            </div>
                        `).join('')}</div>` : '<p class="text-muted">No invoices available yet.</p>'}
                    </div>`;
            case 'notifications': {
                const notifs = state.notifications.filter((n) => n.userId === user.id);
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Notifications (${notifs.length})</h2><button type="button" class="btn-outline" id="mark-notifs-read">Mark All Read</button></div>
                        ${notifs.length ? notifs.map((n) => `
                            <div style="padding:0.9rem;border-left:3px solid ${n.read ? 'var(--border-soft)' : 'var(--accent-primary)'};background:var(--bg-input);border-radius:8px;margin-bottom:0.65rem;">
                                <strong>${UI.escapeHTML(n.title)}</strong>
                                <p class="text-muted" style="font-size:0.86rem;">${UI.escapeHTML(n.message)}</p>
                                <small class="text-muted">${UI.escapeHTML((n.createdAt || '').replace('T', ' '))}</small>
                            </div>
                        `).join('') : '<p class="text-muted">No notifications.</p>'}
                    </div>`;
            }
            case 'reviews': {
                const myRevs = state.reviews.filter((r) => r.customerName === user.name);
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>My Reviews (${myRevs.length})</h2><button type="button" class="btn-gold-sm" id="dash-write-rev">Write Review</button></div>
                        ${myRevs.length ? myRevs.map((r) => `<div style="padding:0.85rem 0;border-bottom:1px solid var(--border-soft);"><strong>${'★'.repeat(r.rating)}</strong><p class="text-muted">"${UI.escapeHTML(r.comment)}"</p></div>`).join('') : '<p class="text-muted">You have not posted any reviews yet.</p>'}
                    </div>`;
            }
            case 'support': {
                const myTickets = state.tickets.filter((t) => t.userId === user.id || t.email === user.email);
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Concierge Support Tickets</h2><button type="button" class="btn-danger-sm" id="dash-sos-btn">Emergency Assistance</button></div>
                        <form id="dash-ticket-form" style="display:grid;gap:0.85rem;margin-bottom:1.5rem;">
                            <div class="field-group"><label for="dt-topic">Topic</label><select id="dt-topic"><option>Booking Modification</option><option>Gear &amp; Delivery</option><option>Billing &amp; Refund</option><option>Complaint</option></select></div>
                            <div class="field-group"><label for="dt-msg">Message</label><textarea id="dt-msg" rows="2" required placeholder="Describe your request..."></textarea></div>
                            <button type="submit" class="btn-gold-sm" style="width:fit-content;">Submit Ticket</button>
                        </form>
                        ${myTickets.map((t) => `
                            <div style="padding:0.9rem;border:1px solid var(--border-soft);border-radius:10px;margin-bottom:0.75rem;">
                                <div style="display:flex;justify-content:space-between;"><strong>${UI.escapeHTML(t.topic)}</strong><span class="pill-status pill-${t.status === 'Resolved' ? 'completed' : 'pending'}">${UI.escapeHTML(t.status)}</span></div>
                                <p class="text-muted" style="font-size:0.88rem;margin:0.35rem 0;">${UI.escapeHTML(t.message)}</p>
                                ${t.adminReply ? `<small class="text-success">Concierge Reply: ${UI.escapeHTML(t.adminReply)}</small>` : ''}
                            </div>
                        `).join('')}
                    </div>`;
            }
            case 'profile':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head">
                            <h2>My Profile &amp; Verification</h2>
                            <div style="display:flex;gap:0.5rem;">
                                <span class="pill-status ${user.identityVerified ? 'pill-verified' : 'pill-pending'}">${user.identityVerified ? 'ID Verified' : 'ID Pending'}</span>
                                <span class="pill-status ${user.licenceVerified ? 'pill-verified' : 'pill-pending'}">${user.licenceVerified ? 'Licence Verified' : 'Licence Pending'}</span>
                            </div>
                        </div>
                        <form id="dash-profile-form" style="display:grid;gap:1rem;">
                            <div class="form-row-2">
                                <div class="field-group"><label for="prof-name">Full Name</label><input type="text" id="prof-name" value="${UI.escapeHTML(user.name)}" required></div>
                                <div class="field-group"><label for="prof-phone">Phone</label><input type="tel" id="prof-phone" value="${UI.escapeHTML(user.phone || '')}"></div>
                            </div>
                            <div class="form-row-2">
                                <div class="field-group"><label for="prof-email">Email</label><input type="email" id="prof-email" value="${UI.escapeHTML(user.email)}" disabled></div>
                                <div class="field-group"><label for="prof-lic">Driving Licence Number</label><input type="text" id="prof-lic" value="${UI.escapeHTML(user.licenceNumber || '')}"></div>
                            </div>
                            <button type="submit" class="btn-gold" style="width:fit-content;">Save Profile Changes</button>
                        </form>
                    </div>`;
            case 'settings':
                return `
                    <div class="panel-card glass-card">
                        <div class="panel-head"><h2>Account &amp; Platform Settings</h2></div>
                        <div style="display:grid;gap:1rem;">
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:0.9rem;border:1px solid var(--border-soft);border-radius:10px;">
                                <div><strong>Appearance Theme</strong><p class="text-muted" style="font-size:0.84rem;">Switch between Obsidian Dark and Alabaster Light mode</p></div>
                                <button type="button" class="btn-outline" id="dash-toggle-theme">Toggle Theme</button>
                            </div>
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:0.9rem;border:1px solid var(--border-soft);border-radius:10px;">
                                <div><strong>Password &amp; Security</strong><p class="text-muted" style="font-size:0.84rem;">Reset your account password securely</p></div>
                                <button type="button" class="btn-outline" id="dash-reset-pw">Reset Password</button>
                            </div>
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:0.9rem;border:1px solid var(--border-soft);border-radius:10px;">
                                <div><strong>Backend Environment</strong><p class="text-muted" style="font-size:0.84rem;">${window.DriveElite.SupabaseAdapter.isLive() ? 'Connected to Supabase Production' : 'Running in Demo Sandbox Mode'}</p></div>
                                <button type="button" class="btn-outline" id="dash-open-backend">Configure Backend</button>
                            </div>
                        </div>
                    </div>`;
            default:
                return '';
        }
    }

    function bindEvents(user) {
        const root = document.getElementById('user-dashboard-root');
        if (!root) return;
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;

        root.querySelectorAll('[data-dash-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                activeTab = btn.dataset.dashTab;
                render();
            });
        });

        root.querySelectorAll('[data-open-invoice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const b = Store.getState().bookings.find((x) => x.id === btn.dataset.openInvoice);
                if (b) UI.openInvoiceModal(b);
            });
        });

        root.querySelectorAll('[data-cancel-bk]').forEach((btn) => {
            btn.addEventListener('click', () => {
                try {
                    Store.updateBookingStatus(btn.dataset.cancelBk, 'Cancelled');
                    window.DriveElite.Animations.toast('Booking cancelled.', 'info');
                    render();
                } catch (err) {
                    window.DriveElite.Animations.toast(err.message, 'error');
                }
            });
        });

        root.querySelectorAll('[data-req-ext]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const b = Store.getState().bookings.find((x) => x.id === btn.dataset.reqExt);
                if (!b) return;
                UI.openUtilityModal(`Extend Rental ${b.id}`, `
                    <form id="ext-req-form" style="display:grid;gap:1rem;">
                        <p class="text-muted">Current return: <strong>${UI.escapeHTML(b.returnDt.replace('T', ' '))}</strong></p>
                        <div class="field-group"><label for="ext-new-dt">New Return Date &amp; Time</label><input type="datetime-local" id="ext-new-dt" value="${UI.escapeHTML(b.returnDt)}" required></div>
                        <button type="submit" class="btn-gold">Submit Extension Request</button>
                    </form>
                `);
                document.getElementById('ext-req-form')?.addEventListener('submit', (e) => {
                    e.preventDefault();
                    try {
                        Store.requestBookingExtension(b.id, document.getElementById('ext-new-dt').value);
                        UI.closeUtilityModal();
                        window.DriveElite.Animations.toast('Extension request sent to Admin.', 'success');
                        render();
                    } catch (err) {
                        window.DriveElite.Animations.toast(err.message, 'error');
                    }
                });
            });
        });

        document.getElementById('copy-referral-btn')?.addEventListener('click', (e) => {
            const code = e.currentTarget.dataset.ref;
            if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
            window.DriveElite.Animations.toast(`Referral code ${code} copied!`, 'success');
        });

        document.getElementById('mark-notifs-read')?.addEventListener('click', () => {
            Store.getState().notifications.forEach((n) => {
                if (n.userId === user.id) n.read = true;
            });
            Store.save();
            render();
        });

        document.getElementById('dash-write-rev')?.addEventListener('click', () => {
            document.getElementById('btn-write-review-landing')?.click();
        });

        document.getElementById('dash-sos-btn')?.addEventListener('click', () => {
            window.DriveElite.App.openEmergencyModal();
        });

        document.getElementById('dash-ticket-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            Store.getState().tickets.unshift({
                id: Store.generateId('TKT'),
                userId: user.id,
                name: user.name,
                email: user.email,
                topic: document.getElementById('dt-topic').value,
                message: document.getElementById('dt-msg').value.trim(),
                status: 'Open',
                adminReply: '',
                createdAt: new Date().toISOString().slice(0, 10)
            });
            Store.save();
            window.DriveElite.Animations.toast('Support ticket submitted.', 'success');
            render();
        });

        document.getElementById('dash-profile-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            user.name = document.getElementById('prof-name').value.trim();
            user.phone = document.getElementById('prof-phone').value.trim();
            user.licenceNumber = document.getElementById('prof-lic').value.trim();
            Store.logAudit('UPDATE_PROFILE', user.id, user.name);
            Store.save();
            window.DriveElite.Animations.toast('Profile updated successfully.', 'success');
            render();
        });

        document.getElementById('dash-toggle-theme')?.addEventListener('click', () => {
            document.getElementById('theme-toggle')?.click();
        });
        document.getElementById('dash-reset-pw')?.addEventListener('click', () => {
            window.DriveElite.App.openAuthModal('forgot');
        });
        document.getElementById('dash-open-backend')?.addEventListener('click', () => {
            window.DriveElite.App.openBackendModal();
        });
    }

    return { render, setTab };
})();
