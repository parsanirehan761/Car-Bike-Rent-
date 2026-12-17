/* ==========================================================================
   DRIVE ELITE — Admin Control Center, Fleet Forms, Bookings & Analytics
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.AdminUI = (function () {
    let activeTab = 'overview';
    let vehicleSearch = '';
    let vehicleAvailFilter = 'all';
    let customerSearch = '';
    let bookingStatusFilter = 'all';
    let chartInstances = [];

    const ADMIN_TABS = [
        { id: 'overview', label: 'Admin Overview', icon: 'ri-dashboard-line' },
        { id: 'manage-cars', label: 'Manage Cars', icon: 'ri-roadster-line' },
        { id: 'manage-bikes', label: 'Manage Bikes', icon: 'ri-motorbike-line' },
        { id: 'all-vehicles', label: 'All Vehicles', icon: 'ri-stack-line' },
        { id: 'bookings', label: 'Booking Management', icon: 'ri-calendar-check-line' },
        { id: 'customers', label: 'Customers & Reviews', icon: 'ri-group-line' },
        { id: 'financials', label: 'Financial Analytics', icon: 'ri-line-chart-line' },
        { id: 'operations', label: 'Operations & Logs', icon: 'ri-tools-line' }
    ];

    function destroyCharts() {
        chartInstances.forEach((c) => {
            try { c.destroy(); } catch {}
        });
        chartInstances = [];
    }

    function render() {
        const root = document.getElementById('admin-dashboard-root');
        if (!root) return;
        destroyCharts();

        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;

        if (!Store.isAdmin()) {
            root.innerHTML = `
                <div class="glass-card panel-card" style="max-width:560px;margin:2rem auto;padding:2.75rem;text-align:center;">
                    <i class="ri-shield-keyhole-line text-gold" style="font-size:3rem;"></i>
                    <span class="eyebrow" style="margin-top:0.5rem;">ROLE-BASED ACCESS CONTROL</span>
                    <h2 style="font-family:var(--font-display);margin-bottom:0.65rem;">Admin Control Center</h2>
                    <p class="text-muted">Administrator credentials are required to access fleet CRUD, booking approvals, customer verification, and financial telemetry.</p>
                    <div style="display:flex;justify-content:center;gap:0.75rem;margin-top:1.35rem;flex-wrap:wrap;">
                        <button type="button" class="btn-gold" id="admin-gate-login">Admin Login</button>
                        ${!window.DriveElite.SupabaseAdapter.isLive() ? `<button type="button" class="btn-outline" id="admin-gate-demo">Enter Demo Admin Sandbox</button>` : ''}
                    </div>
                </div>
            `;
            document.getElementById('admin-gate-login')?.addEventListener('click', () => window.DriveElite.App.openAuthModal('admin'));
            document.getElementById('admin-gate-demo')?.addEventListener('click', () => {
                Store.enterDemoSandbox('admin');
                window.DriveElite.Animations.toast('Entered Demo Admin Sandbox.', 'success');
                render();
            });
            return;
        }

        const state = Store.getState();
        const sidebar = `
            <aside class="dash-sidebar glass-card">
                <div style="padding:0.65rem 0.85rem 1rem;border-bottom:1px solid var(--border-soft);margin-bottom:0.4rem;">
                    <small class="text-gold" style="font-size:0.7rem;letter-spacing:0.14em;">ADMIN CONTROL</small>
                    <strong style="display:block;">${UI.escapeHTML(Store.getCurrentUser()?.name || 'Director')}</strong>
                    <small class="text-muted">${window.DriveElite.SupabaseAdapter.isLive() ? 'Live Supabase RBAC' : 'Demo Sandbox Admin'}</small>
                </div>
                ${ADMIN_TABS.map((t) => `
                    <button type="button" class="dash-nav-btn ${activeTab === t.id ? 'active' : ''}" data-admin-tab="${t.id}">
                        <span class="nav-left"><i class="${t.icon}"></i> ${t.label}</span>
                    </button>
                `).join('')}
            </aside>
        `;

        const mainHTML = renderTab(activeTab, state);
        root.innerHTML = `<div class="dashboard-layout">${sidebar}<div class="dash-main">${mainHTML}</div></div>`;
        bindEvents(root, state);

        if (activeTab === 'overview' || activeTab === 'financials') {
            renderCharts(state);
        }
    }

    function computeMetrics(state) {
        const validBookings = state.bookings.filter((b) => !['Cancelled', 'Rejected'].includes(b.status));
        const totalRevenue = validBookings.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
        const carRevenue = validBookings.filter((b) => b.vehicleType === 'car').reduce((s, b) => s + Number(b.totalAmount || 0), 0);
        const bikeRevenue = validBookings.filter((b) => b.vehicleType === 'bike').reduce((s, b) => s + Number(b.totalAmount || 0), 0);
        const totalCars = state.vehicles.filter((v) => v.type === 'car').length;
        const totalBikes = state.vehicles.filter((v) => v.type === 'bike').length;
        const availableVehicles = state.vehicles.filter((v) => v.availability === 'Available').length;
        const currentlyRented = state.vehicles.filter((v) => v.availability === 'Rented').length;
        const pendingBookings = state.bookings.filter((b) => b.status === 'Pending').length;
        const confirmedBookings = state.bookings.filter((b) => ['Confirmed', 'Approved', 'Active'].includes(b.status)).length;
        const totalCustomers = state.customers.filter((c) => c.role === 'customer').length;
        const thisMonth = new Date().toISOString().slice(0, 7);
        const monthlyRevenue = validBookings
            .filter((b) => (b.createdAt || '').startsWith(thisMonth))
            .reduce((s, b) => s + Number(b.totalAmount || 0), 0) || totalRevenue * 0.65;

        return {
            totalRevenue, carRevenue, bikeRevenue, monthlyRevenue,
            totalCars, totalBikes, totalVehicles: state.vehicles.length,
            availableVehicles, currentlyRented, pendingBookings, confirmedBookings, totalCustomers
        };
    }

    function renderTab(tab, state) {
        const UI = window.DriveElite.UI;
        const m = computeMetrics(state);

        if (tab === 'overview') {
            return `
                <div class="kpi-grid">
                    <div class="kpi-card glass-card"><div class="kpi-label">Total Revenue <i class="ri-currency-line text-gold"></i></div><div class="kpi-value">${UI.formatINR(m.totalRevenue)}</div><div class="kpi-sub">Monthly: ${UI.formatINR(m.monthlyRevenue)}</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Fleet Breakdown <i class="ri-roadster-line text-gold"></i></div><div class="kpi-value">${m.totalVehicles}</div><div class="kpi-sub">${m.totalCars} Cars • ${m.totalBikes} Bikes</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Availability <i class="ri-checkbox-circle-line text-success"></i></div><div class="kpi-value">${m.availableVehicles}</div><div class="kpi-sub">${m.currentlyRented} Currently Rented</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Pending Bookings <i class="ri-time-line text-gold"></i></div><div class="kpi-value">${m.pendingBookings}</div><div class="kpi-sub">${m.confirmedBookings} Confirmed/Active</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Total Customers <i class="ri-user-3-line text-gold"></i></div><div class="kpi-value">${m.totalCustomers}</div><div class="kpi-sub">Verified &amp; Active</div></div>
                </div>

                <div class="charts-grid">
                    <div class="chart-box glass-card">
                        <h3 style="margin-bottom:0.75rem;">Booking &amp; Revenue Analytics</h3>
                        <div class="chart-canvas-wrap"><canvas id="chart-overview-rev"></canvas></div>
                    </div>
                    <div class="chart-box glass-card">
                        <h3 style="margin-bottom:0.75rem;">Cars vs Bikes Fleet Revenue</h3>
                        <div class="chart-canvas-wrap"><canvas id="chart-overview-split"></canvas></div>
                    </div>
                </div>

                <div class="panel-card glass-card">
                    <div class="panel-head"><h2>Recent Activities &amp; Audit Logs</h2></div>
                    <div class="table-wrap"><table class="data-table"><thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Entity</th><th>Detail</th></tr></thead><tbody>
                        ${state.auditLogs.slice(0, 8).map((a) => `
                            <tr>
                                <td class="mono">${UI.escapeHTML((a.timestamp || '').slice(0, 16).replace('T', ' '))}</td>
                                <td>${UI.escapeHTML(a.actor)}</td>
                                <td><span class="pill-status pill-confirmed">${UI.escapeHTML(a.action)}</span></td>
                                <td class="mono">${UI.escapeHTML(a.entity)}</td>
                                <td>${UI.escapeHTML(a.detail)}</td>
                            </tr>
                        `).join('')}
                    </tbody></table></div>
                </div>
            `;
        }

        if (tab === 'manage-cars' || tab === 'manage-bikes' || tab === 'all-vehicles') {
            const scope = tab === 'manage-cars' ? 'car' : tab === 'manage-bikes' ? 'bike' : 'all';
            const filtered = state.vehicles.filter((v) => {
                if (scope !== 'all' && v.type !== scope) return false;
                if (vehicleAvailFilter !== 'all' && v.availability !== vehicleAvailFilter) return false;
                if (vehicleSearch.trim()) {
                    const q = vehicleSearch.toLowerCase();
                    if (!`${v.name} ${v.brand} ${v.model} ${v.registrationNumber} ${v.category}`.toLowerCase().includes(q)) return false;
                }
                return true;
            });

            return `
                <div class="panel-card glass-card">
                    <div class="panel-head">
                        <h2>${scope === 'car' ? 'Manage Cars' : scope === 'bike' ? 'Manage Bikes' : 'All Fleet Vehicles'} (${filtered.length})</h2>
                        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
                            ${scope !== 'bike' ? `<button type="button" class="btn-gold-sm" id="btn-add-car"><i class="ri-add-line"></i> Add New Car</button>` : ''}
                            ${scope !== 'car' ? `<button type="button" class="btn-gold-sm" id="btn-add-bike"><i class="ri-add-line"></i> Add New Bike</button>` : ''}
                        </div>
                    </div>

                    <div class="form-row-2" style="margin-bottom:1.1rem;">
                        <div class="field-group"><input type="search" id="adm-v-search" value="${UI.escapeHTML(vehicleSearch)}" placeholder="Search brand, model, plate..."></div>
                        <div class="field-group">
                            <select id="adm-v-avail">
                                <option value="all" ${vehicleAvailFilter === 'all' ? 'selected' : ''}>All Statuses</option>
                                <option value="Available" ${vehicleAvailFilter === 'Available' ? 'selected' : ''}>Available</option>
                                <option value="Rented" ${vehicleAvailFilter === 'Rented' ? 'selected' : ''}>Rented</option>
                                <option value="Maintenance" ${vehicleAvailFilter === 'Maintenance' ? 'selected' : ''}>Maintenance</option>
                            </select>
                        </div>
                    </div>

                    <div class="table-wrap"><table class="data-table"><thead><tr><th>Vehicle</th><th>Reg #</th><th>Category</th><th>Rates (D/W/M)</th><th>Featured</th><th>Status</th><th>Actions</th></tr></thead><tbody>
                        ${filtered.map((v) => `
                            <tr>
                                <td><strong>${UI.escapeHTML(v.name)}</strong><br><small class="text-muted">${UI.escapeHTML(v.brand)} • ${v.year} (${v.type.toUpperCase()})</small></td>
                                <td class="mono">${UI.escapeHTML(v.registrationNumber)}</td>
                                <td>${UI.escapeHTML(v.category)}</td>
                                <td>${UI.formatINR(v.dailyPrice)} / ${UI.formatINR(v.weeklyPrice)} / ${UI.formatINR(v.monthlyPrice)}</td>
                                <td>
                                    <button type="button" class="btn-outline" style="padding:0.25rem 0.6rem;font-size:0.75rem;" data-toggle-feat="${UI.escapeHTML(v.id)}">
                                        ${v.featured ? '★ Featured' : '☆ Standard'}
                                    </button>
                                </td>
                                <td>
                                    <select data-v-status="${UI.escapeHTML(v.id)}" style="padding:0.3rem 0.5rem;border-radius:6px;background:var(--bg-input);border:1px solid var(--border-soft);font-size:0.78rem;">
                                        <option value="Available" ${v.availability === 'Available' ? 'selected' : ''}>Available</option>
                                        <option value="Rented" ${v.availability === 'Rented' ? 'selected' : ''}>Rented</option>
                                        <option value="Maintenance" ${v.availability === 'Maintenance' ? 'selected' : ''}>Maintenance</option>
                                    </select>
                                </td>
                                <td>
                                    <div style="display:flex;gap:0.35rem;">
                                        <button type="button" class="btn-outline" style="padding:0.3rem 0.6rem;font-size:0.75rem;" data-action="details" data-id="${UI.escapeHTML(v.id)}">View</button>
                                        <button type="button" class="btn-outline" style="padding:0.3rem 0.6rem;font-size:0.75rem;" data-edit-v="${UI.escapeHTML(v.id)}">Edit</button>
                                        <button type="button" class="btn-danger-sm" data-del-v="${UI.escapeHTML(v.id)}">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody></table></div>
                </div>
            `;
        }

        if (tab === 'bookings') {
            const list = state.bookings.filter((b) => bookingStatusFilter === 'all' || b.status === bookingStatusFilter);
            return `
                <div class="panel-card glass-card">
                    <div class="panel-head">
                        <h2>Booking Management (${list.length})</h2>
                        <select id="adm-bk-filter" style="padding:0.45rem 0.8rem;border-radius:8px;background:var(--bg-input);border:1px solid var(--border-soft);">
                            <option value="all">All Statuses</option>
                            ${['Pending', 'Approved', 'Confirmed', 'Active', 'Completed', 'Cancelled', 'Rejected'].map((s) =>
                                `<option value="${s}" ${bookingStatusFilter === s ? 'selected' : ''}>${s}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Client &amp; Docs</th><th>Vehicle &amp; Hub</th><th>Dates</th><th>Amount</th><th>Status</th><th>Controls</th></tr></thead><tbody>
                        ${list.map((b) => `
                            <tr>
                                <td class="mono">${UI.escapeHTML(b.id)}</td>
                                <td><strong>${UI.escapeHTML(b.customerName)}</strong><br><small class="text-muted">${UI.escapeHTML(b.documentRef || 'ID Checked')}</small></td>
                                <td>
                                    <strong>${UI.escapeHTML(b.vehicleName)}</strong><br>
                                    <small class="text-muted">${UI.escapeHTML(b.pickupLocation)}</small>
                                </td>
                                <td><small>${UI.escapeHTML(b.pickupDt.replace('T', ' '))}<br>→ ${UI.escapeHTML(b.returnDt.replace('T', ' '))}</small></td>
                                <td><strong>${UI.formatINR(b.totalAmount, 2)}</strong><br><small class="text-muted">${UI.escapeHTML(b.paymentStatus)}</small></td>
                                <td>
                                    <span class="pill-status pill-${b.status.toLowerCase()}">${UI.escapeHTML(b.status)}</span>
                                    ${b.extensionRequest && b.extensionRequest.status === 'Pending' ? `
                                        <div style="margin-top:0.35rem;font-size:0.74rem;color:var(--warning);">
                                            Ext Req → ${UI.escapeHTML(b.extensionRequest.requestedReturnDt.replace('T', ' '))}
                                            <div style="display:flex;gap:0.25rem;margin-top:0.2rem;">
                                                <button type="button" class="btn-success-sm" data-ext-ok="${UI.escapeHTML(b.id)}">Approve</button>
                                                <button type="button" class="btn-danger-sm" data-ext-no="${UI.escapeHTML(b.id)}">Deny</button>
                                            </div>
                                        </div>
                                    ` : ''}
                                </td>
                                <td>
                                    <div style="display:flex;gap:0.3rem;flex-wrap:wrap;max-width:250px;">
                                        ${b.status === 'Pending' ? `<button type="button" class="btn-success-sm" data-bk-set="Approved" data-id="${UI.escapeHTML(b.id)}">Approve</button><button type="button" class="btn-danger-sm" data-bk-set="Rejected" data-id="${UI.escapeHTML(b.id)}">Reject</button>` : ''}
                                        ${b.status === 'Approved' ? `<button type="button" class="btn-gold-sm" data-bk-set="Confirmed" data-id="${UI.escapeHTML(b.id)}">Confirm</button>` : ''}
                                        ${['Confirmed', 'Approved'].includes(b.status) ? `<button type="button" class="btn-success-sm" data-bk-set="Active" data-id="${UI.escapeHTML(b.id)}">Mark Picked Up</button>` : ''}
                                        ${b.status === 'Active' ? `<button type="button" class="btn-gold-sm" data-bk-set="Completed" data-id="${UI.escapeHTML(b.id)}">Mark Returned</button>` : ''}
                                        ${!['Completed', 'Cancelled', 'Rejected'].includes(b.status) ? `<button type="button" class="btn-danger-sm" data-bk-set="Cancelled" data-id="${UI.escapeHTML(b.id)}">Cancel</button>` : ''}
                                        <button type="button" class="btn-outline" style="padding:0.25rem 0.5rem;font-size:0.74rem;" data-assign-v="${UI.escapeHTML(b.id)}">Assign</button>
                                        <button type="button" class="btn-outline" style="padding:0.25rem 0.5rem;font-size:0.74rem;" data-refund-bk="${UI.escapeHTML(b.id)}">Refund</button>
                                        <button type="button" class="btn-outline" style="padding:0.25rem 0.5rem;font-size:0.74rem;" data-adm-inv="${UI.escapeHTML(b.id)}">Invoice</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody></table></div>
                </div>
            `;
        }

        if (tab === 'customers') {
            const custs = state.customers.filter((c) => {
                if (c.role !== 'customer') return false;
                if (!customerSearch.trim()) return true;
                return `${c.name} ${c.email} ${c.licenceNumber}`.toLowerCase().includes(customerSearch.toLowerCase());
            });
            return `
                <div class="panel-card glass-card">
                    <div class="panel-head">
                        <h2>Customer Management (${custs.length})</h2>
                        <input type="search" id="adm-cust-search" value="${UI.escapeHTML(customerSearch)}" placeholder="Search customer name, email..." style="padding:0.5rem 0.85rem;border-radius:8px;background:var(--bg-input);border:1px solid var(--border-soft);min-width:240px;">
                    </div>
                    <div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Licence</th><th>Verification</th><th>Bookings</th><th>Status</th><th>Controls</th></tr></thead><tbody>
                        ${custs.map((c) => {
                            const count = state.bookings.filter((b) => b.userId === c.id).length;
                            return `
                            <tr>
                                <td><strong>${UI.escapeHTML(c.name)}</strong><br><small class="text-muted">${UI.escapeHTML(c.email)} • ${UI.escapeHTML(c.phone || '')}</small></td>
                                <td class="mono">${UI.escapeHTML(c.licenceNumber || 'Not Provided')}</td>
                                <td>
                                    <button type="button" class="pill-status ${c.identityVerified ? 'pill-verified' : 'pill-pending'}" data-verify-id="${UI.escapeHTML(c.id)}">${c.identityVerified ? 'ID Verified' : 'Verify ID'}</button>
                                    <button type="button" class="pill-status ${c.licenceVerified ? 'pill-verified' : 'pill-pending'}" data-verify-lic="${UI.escapeHTML(c.id)}">${c.licenceVerified ? 'Licence OK' : 'Verify Licence'}</button>
                                </td>
                                <td>${count} (${c.loyaltyPoints || 0} pts)</td>
                                <td><span class="pill-status ${c.blocked ? 'pill-blocked' : 'pill-active'}">${c.blocked ? 'Blocked' : 'Active'}</span></td>
                                <td>
                                    <div style="display:flex;gap:0.4rem;">
                                        <button type="button" class="btn-outline" style="padding:0.3rem 0.65rem;font-size:0.76rem;" data-view-cust="${UI.escapeHTML(c.id)}">Profile</button>
                                        <button type="button" class="${c.blocked ? 'btn-success-sm' : 'btn-danger-sm'}" data-toggle-block="${UI.escapeHTML(c.id)}">${c.blocked ? 'Unblock' : 'Block'}</button>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody></table></div>
                </div>

                <div class="panel-card glass-card">
                    <div class="panel-head"><h2>Complaints &amp; Support Tickets (${state.tickets.length})</h2></div>
                    ${state.tickets.map((t) => `
                        <div style="padding:0.9rem;border:1px solid var(--border-soft);border-radius:10px;margin-bottom:0.75rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">
                            <div>
                                <strong>${UI.escapeHTML(t.topic)}</strong> — <small class="text-gold">${UI.escapeHTML(t.name)} (${UI.escapeHTML(t.email)})</small>
                                <p class="text-muted" style="font-size:0.86rem;">${UI.escapeHTML(t.message)}</p>
                            </div>
                            <button type="button" class="btn-gold-sm" data-reply-tkt="${UI.escapeHTML(t.id)}">${t.status === 'Resolved' ? 'Update Reply' : 'Resolve Ticket'}</button>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        if (tab === 'financials') {
            const dailyRev = m.totalRevenue / 30;
            const weeklyRev = m.totalRevenue / 4;
            return `
                <div class="panel-card glass-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
                    <div><h2>Financial Analytics &amp; Reports</h2><p class="text-muted">Live revenue breakdown across Cars, Bikes, Coupons, and Refunds.</p></div>
                    <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                        <button type="button" class="btn-outline" id="adm-export-csv"><i class="ri-file-excel-2-line"></i> Download CSV Report</button>
                        <button type="button" class="btn-gold-sm" id="adm-export-pdf"><i class="ri-file-pdf-2-line"></i> Generate PDF Report</button>
                    </div>
                </div>

                <div class="kpi-grid">
                    <div class="kpi-card glass-card"><div class="kpi-label">Daily Avg Revenue</div><div class="kpi-value">${UI.formatINR(dailyRev)}</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Weekly Avg Revenue</div><div class="kpi-value">${UI.formatINR(weeklyRev)}</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Monthly / Yearly Proj.</div><div class="kpi-value">${UI.formatINR(m.monthlyRevenue)}</div><div class="kpi-sub">Annualized: ${UI.formatINR(m.monthlyRevenue * 12)}</div></div>
                    <div class="kpi-card glass-card"><div class="kpi-label">Car vs Bike Revenue</div><div class="kpi-value">${UI.formatINR(m.carRevenue)}</div><div class="kpi-sub">Bikes: ${UI.formatINR(m.bikeRevenue)}</div></div>
                </div>

                <div class="charts-grid">
                    <div class="chart-box glass-card"><h3>Monthly Revenue Trajectory</h3><div class="chart-canvas-wrap"><canvas id="chart-fin-monthly"></canvas></div></div>
                    <div class="chart-box glass-card"><h3>Coupon Performance (Uses)</h3><div class="chart-canvas-wrap"><canvas id="chart-fin-coupons"></canvas></div></div>
                </div>

                <div class="panel-card glass-card">
                    <div class="panel-head"><h2>Payment &amp; Refund Ledger</h2></div>
                    <div class="table-wrap"><table class="data-table"><thead><tr><th>Booking</th><th>Client</th><th>Vehicle</th><th>Amount</th><th>Deposit</th><th>Payment Status</th></tr></thead><tbody>
                        ${state.bookings.map((b) => `<tr><td class="mono">${UI.escapeHTML(b.id)}</td><td>${UI.escapeHTML(b.customerName)}</td><td>${UI.escapeHTML(b.vehicleName)}</td><td><strong>${UI.formatINR(b.totalAmount, 2)}</strong></td><td>${UI.formatINR(b.securityDeposit, 2)}</td><td>${UI.escapeHTML(b.paymentStatus)}</td></tr>`).join('')}
                    </tbody></table></div>
                </div>
            `;
        }

        if (tab === 'operations') {
            return `
                <div class="panel-card glass-card">
                    <div class="panel-head"><h2>Maintenance Scheduling (${state.maintenance.length})</h2><button type="button" class="btn-gold-sm" id="btn-add-maint">+ Schedule Maintenance</button></div>
                    <div class="table-wrap"><table class="data-table"><thead><tr><th>Vehicle</th><th>Service</th><th>Date</th><th>Cost</th><th>Status</th></tr></thead><tbody>
                        ${state.maintenance.map((mt) => `<tr><td><strong>${UI.escapeHTML(mt.vehicleName)}</strong></td><td>${UI.escapeHTML(mt.serviceType)}</td><td>${UI.escapeHTML(mt.scheduledDate)}</td><td>${UI.formatINR(mt.cost)}</td><td><span class="pill-status pill-${mt.status === 'Completed' ? 'completed' : 'pending'}">${UI.escapeHTML(mt.status)}</span></td></tr>`).join('')}
                    </tbody></table></div>
                </div>

                <div class="panel-card glass-card">
                    <div class="panel-head"><h2>Damage Inspection &amp; Checklists</h2><button type="button" class="btn-outline" id="btn-add-damage">+ Log Inspection</button></div>
                    ${state.damageReports.map((d) => `<p style="padding:0.5rem 0;border-bottom:1px solid var(--border-soft);"><strong>${UI.escapeHTML(d.vehicleName)}</strong> (${UI.escapeHTML(d.severity)}): ${UI.escapeHTML(d.summary)} — ${UI.formatINR(d.estimatedCost)}</p>`).join('')}
                </div>

                <div class="panel-card glass-card">
                    <div class="panel-head"><h2>Location &amp; Coupon Management</h2><button type="button" class="btn-gold-sm" id="btn-add-coupon">+ Add Coupon</button></div>
                    <div class="form-row-2">
                        <div>
                            <h4 style="margin-bottom:0.5rem;">City Hubs</h4>
                            ${state.locations.map((l) => `<div style="display:flex;justify-content:space-between;padding:0.45rem 0;border-bottom:1px solid var(--border-soft);"><span>${UI.escapeHTML(l.name)} (${UI.escapeHTML(l.city)})</span><button type="button" class="text-link" data-toggle-loc="${UI.escapeHTML(l.id)}">${l.active ? 'Active' : 'Disabled'}</button></div>`).join('')}
                        </div>
                        <div>
                            <h4 style="margin-bottom:0.5rem;">Promo Coupons</h4>
                            ${state.coupons.map((c) => `<div style="display:flex;justify-content:space-between;padding:0.45rem 0;border-bottom:1px solid var(--border-soft);"><span class="mono">${UI.escapeHTML(c.code)} (${c.discountPercent}%)</span><button type="button" class="text-link" data-toggle-cp="${UI.escapeHTML(c.code)}">${c.active ? 'Active' : 'Paused'}</button></div>`).join('')}
                        </div>
                    </div>
                </div>
            `;
        }
        return '';
    }

    // === DYNAMIC ADD/EDIT CAR (22 FIELDS) & BIKE (26 FIELDS) MODAL ===
    function openVehicleFormModal(type, existing = null) {
        const Store = window.DriveElite.Store;
        const D = window.DriveElite.Data;
        const UI = window.DriveElite.UI;
        const state = Store.getState();
        const isBike = type === 'bike';
        const cats = isBike ? D.BIKE_CATEGORIES : D.CAR_CATEGORIES;
        let uploadedImages = existing ? [...(existing.images || [])] : [];

        const v = existing || {
            brand: '', model: '', name: '', year: 2025, category: cats[0].name,
            registrationNumber: '', fuelType: 'Petrol', transmission: isBike ? '6-Speed Manual' : 'Automatic',
            seatingCapacity: isBike ? 2 : 5, mileage: isBike ? '16 km/L' : '12 km/L',
            engineCapacity: isBike ? '998 cc' : '2998 cc',
            doors: 4, bootSpace: '420 L', engineType: 'Turbocharged Inline-6', airConditioning: 'Dual-Zone Climate',
            fuelTankCapacity: isBike ? '17 L' : '60 L', driveType: 'AWD', safetyFeatures: ['ABS', 'Airbags'],
            engineCC: 998, bikeType: 'Superbike', seatHeight: '830 mm', kerbWeight: '195 kg',
            absAvailability: 'Dual-Channel ABS', helmetAvailability: 'Certified Helmet Included', ridingMode: 'Street / Sport / Track',
            dailyPrice: 15000, weeklyPrice: 90000, monthlyPrice: 320000, securityDeposit: 65000,
            locations: [state.locations[0]?.name || 'Downtown Flagship Lounge'],
            description: '', features: [], availability: 'Available', featured: false
        };

        const typeFields = isBike
            ? `
                <div class="form-row-3">
                    <div class="field-group"><label>7. Engine CC *</label><input type="number" id="vf-engine-cc" value="${UI.escapeHTML(v.engineCC || 998)}" required></div>
                    <div class="field-group"><label>8. Fuel Type *</label><select id="vf-fuel">${['Petrol', 'Electric', 'Hybrid'].map((f) => `<option ${v.fuelType === f ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
                    <div class="field-group"><label>9. Transmission *</label><input type="text" id="vf-trans" value="${UI.escapeHTML(v.transmission)}" required></div>
                </div>
                <div class="form-row-3">
                    <div class="field-group"><label>10. Mileage *</label><input type="text" id="vf-mileage" value="${UI.escapeHTML(v.mileage)}" required></div>
                    <div class="field-group"><label>11. Bike Type *</label><input type="text" id="vf-bike-type" value="${UI.escapeHTML(v.bikeType || v.category)}" required></div>
                    <div class="field-group"><label>12. Seat Height *</label><input type="text" id="vf-seat-height" value="${UI.escapeHTML(v.seatHeight || '825 mm')}" required></div>
                </div>
                <div class="form-row-3">
                    <div class="field-group"><label>13. Kerb Weight *</label><input type="text" id="vf-kerb-weight" value="${UI.escapeHTML(v.kerbWeight || '195 kg')}" required></div>
                    <div class="field-group"><label>14. ABS Availability *</label><input type="text" id="vf-abs" value="${UI.escapeHTML(v.absAvailability || 'Cornering ABS')}" required></div>
                    <div class="field-group"><label>15. Fuel Tank Capacity *</label><input type="text" id="vf-tank" value="${UI.escapeHTML(v.fuelTankCapacity || '17 L')}" required></div>
                </div>
                <div class="form-row-3">
                    <div class="field-group"><label>16. Number of Seats *</label><input type="number" id="vf-seats" min="1" max="3" value="${UI.escapeHTML(v.seatingCapacity)}" required></div>
                    <div class="field-group"><label>17. Helmet Availability *</label><input type="text" id="vf-helmet" value="${UI.escapeHTML(v.helmetAvailability || 'Certified Helmet Included')}" required></div>
                    <div class="field-group"><label>Riding Mode</label><input type="text" id="vf-riding-mode" value="${UI.escapeHTML(v.ridingMode || 'Rain / Street / Sport')}"></div>
                </div>
            `
            : `
                <div class="form-row-3">
                    <div class="field-group"><label>7. Fuel Type *</label><select id="vf-fuel">${['Petrol', 'Diesel', 'Hybrid', 'Electric'].map((f) => `<option ${v.fuelType === f ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
                    <div class="field-group"><label>8. Transmission *</label><select id="vf-trans">${['Automatic', 'Manual', 'Dual-Clutch'].map((t) => `<option ${v.transmission === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
                    <div class="field-group"><label>9. Seating Capacity *</label><input type="number" id="vf-seats" min="2" max="9" value="${UI.escapeHTML(v.seatingCapacity)}" required></div>
                </div>
                <div class="form-row-3">
                    <div class="field-group"><label>10. Mileage *</label><input type="text" id="vf-mileage" value="${UI.escapeHTML(v.mileage)}" required></div>
                    <div class="field-group"><label>11. Engine Capacity *</label><input type="text" id="vf-engine-cap" value="${UI.escapeHTML(v.engineCapacity)}" required></div>
                    <div class="field-group"><label>12. Number of Doors *</label><input type="number" id="vf-doors" min="2" max="5" value="${UI.escapeHTML(v.doors || 4)}" required></div>
                </div>
                <div class="form-row-3">
                    <div class="field-group"><label>13. Boot Space *</label><input type="text" id="vf-boot" value="${UI.escapeHTML(v.bootSpace || '420 L')}" required></div>
                    <div class="field-group"><label>Drive Type</label><input type="text" id="vf-drive" value="${UI.escapeHTML(v.driveType || 'AWD')}"></div>
                    <div class="field-group"><label>Air Conditioning</label><input type="text" id="vf-ac" value="${UI.escapeHTML(v.airConditioning || 'Dual-Zone Climate')}"></div>
                </div>
            `;

        const html = `
            <form id="vehicle-upsert-form" style="display:grid;gap:0.9rem;">
                <div class="form-row-3">
                    <div class="field-group"><label>1. Brand *</label><input type="text" id="vf-brand" value="${UI.escapeHTML(v.brand)}" required></div>
                    <div class="field-group"><label>2. Model *</label><input type="text" id="vf-model" value="${UI.escapeHTML(v.model)}" required></div>
                    <div class="field-group"><label>3. ${isBike ? 'Bike' : 'Vehicle'} Name *</label><input type="text" id="vf-name" value="${UI.escapeHTML(v.name)}" required></div>
                </div>
                <div class="form-row-3">
                    <div class="field-group"><label>4. Manufacturing Year *</label><input type="number" id="vf-year" min="1990" max="2030" value="${UI.escapeHTML(v.year)}" required></div>
                    <div class="field-group"><label>5. Category *</label><select id="vf-cat">${cats.map((c) => `<option ${v.category === c.name ? 'selected' : ''}>${UI.escapeHTML(c.name)}</option>`).join('')}</select></div>
                    <div class="field-group"><label>6. Registration Number *</label><input type="text" id="vf-reg" value="${UI.escapeHTML(v.registrationNumber)}" required placeholder="DE-XX-000"></div>
                </div>
                ${typeFields}
                <div class="form-row-4" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:0.75rem;">
                    <div class="field-group"><label>Daily Price (INR ₹) *</label><input type="number" id="vf-daily" min="500" value="${v.dailyPrice}" required></div>
                    <div class="field-group"><label>Weekly Price (INR ₹) *</label><input type="number" id="vf-weekly" min="2500" value="${v.weeklyPrice}" required></div>
                    <div class="field-group"><label>Monthly Price (INR ₹) *</label><input type="number" id="vf-monthly" min="10000" value="${v.monthlyPrice}" required></div>
                    <div class="field-group"><label>Security Deposit (INR ₹) *</label><input type="number" id="vf-deposit" min="0" value="${v.securityDeposit}" required></div>
                </div>
                <div class="form-row-2">
                    <div class="field-group"><label>Pickup Locations (comma separated) *</label><input type="text" id="vf-locs" value="${UI.escapeHTML((v.locations || []).join(', '))}" required></div>
                    <div class="field-group"><label>Availability Status *</label><select id="vf-avail">${['Available', 'Rented', 'Maintenance'].map((s) => `<option ${v.availability === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
                </div>
                <div class="field-group"><label>${isBike ? 'Bike' : 'Vehicle'} Description *</label><textarea id="vf-desc" rows="2" required>${UI.escapeHTML(v.description)}</textarea></div>
                <div class="field-group"><label>Features (comma separated)</label><input type="text" id="vf-features" value="${UI.escapeHTML((v.features || []).join(', '))}" placeholder="Carbon Brakes, Apple CarPlay, Heated Seats"></div>

                <div class="field-group">
                    <label>Multiple Images (Upload Files or Add URL)</label>
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                        <input type="file" id="vf-img-files" accept="image/*" multiple style="flex:1;">
                        <input type="url" id="vf-img-url" placeholder="https://..." style="flex:1;">
                        <button type="button" class="btn-outline" id="vf-add-url-btn">Add URL</button>
                    </div>
                    <div id="vf-img-previews" class="image-preview-grid"></div>
                </div>

                <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.88rem;">
                    <input type="checkbox" id="vf-featured" ${v.featured ? 'checked' : ''}> Feature on Homepage
                </label>

                <button type="submit" class="btn-gold">${existing ? 'Save Vehicle Updates' : `Create ${isBike ? 'Bike' : 'Car'}`}</button>
            </form>
        `;

        UI.openUtilityModal(existing ? `Edit ${existing.name}` : `Add New ${isBike ? 'Bike' : 'Car'}`, html);

        function renderPreviews() {
            const box = document.getElementById('vf-img-previews');
            if (!box) return;
            box.innerHTML = uploadedImages.map((src, i) => `
                <div class="img-preview-item">
                    <img src="${UI.escapeHTML(src)}" alt="Preview ${i + 1}">
                    <button type="button" class="img-preview-remove" data-rm-img="${i}">×</button>
                </div>
            `).join('');
            box.querySelectorAll('[data-rm-img]').forEach((b) => {
                b.addEventListener('click', () => {
                    uploadedImages.splice(Number(b.dataset.rmImg), 1);
                    renderPreviews();
                });
            });
        }
        renderPreviews();

        document.getElementById('vf-img-files')?.addEventListener('change', (e) => {
            Array.from(e.target.files || []).forEach((file) => {
                const reader = new FileReader();
                reader.onload = () => {
                    if (reader.result) {
                        uploadedImages.push(reader.result);
                        renderPreviews();
                    }
                };
                reader.readAsDataURL(file);
            });
        });

        document.getElementById('vf-add-url-btn')?.addEventListener('click', () => {
            const inp = document.getElementById('vf-img-url');
            if (inp && inp.value.trim()) {
                uploadedImages.push(inp.value.trim());
                inp.value = '';
                renderPreviews();
            }
        });

        document.getElementById('vehicle-upsert-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const record = {
                id: existing?.id,
                type,
                brand: document.getElementById('vf-brand').value.trim(),
                model: document.getElementById('vf-model').value.trim(),
                name: document.getElementById('vf-name').value.trim(),
                year: Number(document.getElementById('vf-year').value),
                category: document.getElementById('vf-cat').value,
                registrationNumber: document.getElementById('vf-reg').value.trim(),
                fuelType: document.getElementById('vf-fuel').value,
                transmission: document.getElementById('vf-trans').value.trim(),
                seatingCapacity: Number(document.getElementById('vf-seats').value),
                mileage: document.getElementById('vf-mileage').value.trim(),
                dailyPrice: Number(document.getElementById('vf-daily').value),
                weeklyPrice: Number(document.getElementById('vf-weekly').value),
                monthlyPrice: Number(document.getElementById('vf-monthly').value),
                securityDeposit: Number(document.getElementById('vf-deposit').value),
                locations: document.getElementById('vf-locs').value.split(',').map((s) => s.trim()).filter(Boolean),
                availability: document.getElementById('vf-avail').value,
                description: document.getElementById('vf-desc').value.trim(),
                features: document.getElementById('vf-features').value.split(',').map((s) => s.trim()).filter(Boolean),
                images: uploadedImages.length ? uploadedImages : [D.getFallbackImage(document.getElementById('vf-name').value, type)],
                featured: document.getElementById('vf-featured').checked
            };

            if (isBike) {
                const cc = Number(document.getElementById('vf-engine-cc').value);
                record.engineCC = cc;
                record.engineCapacity = `${cc} cc`;
                record.bikeType = document.getElementById('vf-bike-type').value.trim();
                record.seatHeight = document.getElementById('vf-seat-height').value.trim();
                record.kerbWeight = document.getElementById('vf-kerb-weight').value.trim();
                record.absAvailability = document.getElementById('vf-abs').value.trim();
                record.fuelTankCapacity = document.getElementById('vf-tank').value.trim();
                record.helmetAvailability = document.getElementById('vf-helmet').value.trim();
                record.ridingMode = document.getElementById('vf-riding-mode').value.trim();
            } else {
                record.engineCapacity = document.getElementById('vf-engine-cap').value.trim();
                record.doors = Number(document.getElementById('vf-doors').value);
                record.bootSpace = document.getElementById('vf-boot').value.trim();
                record.driveType = document.getElementById('vf-drive').value.trim();
                record.airConditioning = document.getElementById('vf-ac').value.trim();
            }

            try {
                Store.upsertVehicle(record);
                UI.closeUtilityModal();
                window.DriveElite.Animations.toast(`${record.name} saved to inventory.`, 'success');
                render();
            } catch (err) {
                window.DriveElite.Animations.toast(err.message, 'error');
            }
        });
    }

    function renderCharts(state) {
        if (typeof window.Chart !== 'function') return;
        const m = computeMetrics(state);
        const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#687586';

        const makeChart = (canvasId, config) => {
            const el = document.getElementById(canvasId);
            if (!el) return;
            chartInstances.push(new window.Chart(el, config));
        };

        makeChart('chart-overview-rev', {
            type: 'bar',
            data: {
                labels: ['Pending', 'Confirmed', 'Active', 'Completed'],
                datasets: [{
                    label: 'Bookings',
                    data: [
                        state.bookings.filter((b) => b.status === 'Pending').length,
                        state.bookings.filter((b) => ['Approved', 'Confirmed'].includes(b.status)).length,
                        state.bookings.filter((b) => b.status === 'Active').length,
                        state.bookings.filter((b) => b.status === 'Completed').length
                    ],
                    backgroundColor: ['#B9A16B', '#244F7A', '#2D9B72', '#183B63'],
                    borderRadius: 8
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: textColor } }, y: { ticks: { color: textColor, stepSize: 1 } } } }
        });

        makeChart('chart-overview-split', {
            type: 'doughnut',
            data: {
                labels: ['Cars Revenue (INR)', 'Bikes Revenue (INR)'],
                datasets: [{
                    data: [Math.round(m.carRevenue), Math.round(m.bikeRevenue)],
                    backgroundColor: ['#183B63', '#B9A16B'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } } }
        });

        makeChart('chart-fin-monthly', {
            type: 'line',
            data: {
                labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                datasets: [{
                    label: 'Monthly Revenue (INR)',
                    data: [355000, 430000, 412000, 535000, 608000, Math.round(m.totalRevenue)],
                    borderColor: '#183B63',
                    backgroundColor: 'rgba(24, 59, 99, 0.14)',
                    fill: true,
                    tension: 0.35
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } }, scales: { x: { ticks: { color: textColor } }, y: { ticks: { color: textColor } } } }
        });

        makeChart('chart-fin-coupons', {
            type: 'bar',
            data: {
                labels: state.coupons.map((c) => c.code),
                datasets: [{
                    label: 'Redemptions',
                    data: state.coupons.map((c) => c.uses || 0),
                    backgroundColor: '#244F7A',
                    borderRadius: 8
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: textColor } }, y: { ticks: { color: textColor } } } }
        });
    }

    function bindEvents(root, state) {
        const Store = window.DriveElite.Store;
        const UI = window.DriveElite.UI;

        root.querySelectorAll('[data-admin-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                activeTab = btn.dataset.adminTab;
                render();
            });
        });

        document.getElementById('btn-add-car')?.addEventListener('click', () => openVehicleFormModal('car'));
        document.getElementById('btn-add-bike')?.addEventListener('click', () => openVehicleFormModal('bike'));

        document.getElementById('adm-v-search')?.addEventListener('input', (e) => {
            vehicleSearch = e.target.value;
            render();
        });
        document.getElementById('adm-v-avail')?.addEventListener('change', (e) => {
            vehicleAvailFilter = e.target.value;
            render();
        });

        root.querySelectorAll('[data-toggle-feat]').forEach((btn) => {
            btn.addEventListener('click', () => {
                Store.toggleVehicleFeatured(btn.dataset.toggleFeat);
                render();
            });
        });
        root.querySelectorAll('[data-v-status]').forEach((sel) => {
            sel.addEventListener('change', () => {
                Store.setVehicleStatus(sel.dataset.vStatus, sel.value);
                window.DriveElite.Animations.toast('Vehicle status updated.', 'success');
                render();
            });
        });
        root.querySelectorAll('[data-edit-v]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const v = state.vehicles.find((x) => x.id === btn.dataset.editV);
                if (v) openVehicleFormModal(v.type, v);
            });
        });
        root.querySelectorAll('[data-del-v]').forEach((btn) => {
            btn.addEventListener('click', () => {
                Store.deleteVehicle(btn.dataset.delV);
                window.DriveElite.Animations.toast('Vehicle removed from fleet.', 'info');
                render();
            });
        });

        // Booking Management Actions
        document.getElementById('adm-bk-filter')?.addEventListener('change', (e) => {
            bookingStatusFilter = e.target.value;
            render();
        });
        root.querySelectorAll('[data-bk-set]').forEach((btn) => {
            btn.addEventListener('click', () => {
                try {
                    Store.updateBookingStatus(btn.dataset.id, btn.dataset.bkSet);
                    window.DriveElite.Animations.toast(`Booking ${btn.dataset.id} -> ${btn.dataset.bkSet}`, 'success');
                    render();
                } catch (err) {
                    window.DriveElite.Animations.toast(err.message, 'error');
                }
            });
        });
        root.querySelectorAll('[data-ext-ok]').forEach((btn) => {
            btn.addEventListener('click', () => {
                try {
                    Store.resolveExtension(btn.dataset.extOk, true);
                    window.DriveElite.Animations.toast('Extension approved.', 'success');
                    render();
                } catch (err) {
                    window.DriveElite.Animations.toast(err.message, 'error');
                }
            });
        });
        root.querySelectorAll('[data-ext-no]').forEach((btn) => {
            btn.addEventListener('click', () => {
                Store.resolveExtension(btn.dataset.extNo, false);
                window.DriveElite.Animations.toast('Extension declined.', 'info');
                render();
            });
        });
        root.querySelectorAll('[data-assign-v]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const b = state.bookings.find((x) => x.id === btn.dataset.assignV);
                if (!b) return;
                UI.openUtilityModal(`Reassign Vehicle for ${b.id}`, `
                    <form id="assign-v-form" style="display:grid;gap:1rem;">
                        <select id="assign-v-sel">${state.vehicles.map((v) => `<option value="${UI.escapeHTML(v.id)}" ${v.id === b.vehicleId ? 'selected' : ''}>${UI.escapeHTML(v.name)} (${v.availability})</option>`).join('')}</select>
                        <button type="submit" class="btn-gold">Assign Vehicle</button>
                    </form>
                `);
                document.getElementById('assign-v-form')?.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const nv = state.vehicles.find((x) => x.id === document.getElementById('assign-v-sel').value);
                    if (!nv) return;
                    if (Store.hasBookingOverlap(nv.id, b.pickupDt, b.returnDt, b.id)) {
                        window.DriveElite.Animations.toast('Overlap conflict on target vehicle.', 'error');
                        return;
                    }
                    b.vehicleId = nv.id;
                    b.vehicleName = nv.name;
                    b.vehicleType = nv.type;
                    Store.logAudit('ASSIGN_VEHICLE', b.id, nv.name);
                    Store.save();
                    UI.closeUtilityModal();
                    render();
                });
            });
        });
        root.querySelectorAll('[data-refund-bk]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const b = state.bookings.find((x) => x.id === btn.dataset.refundBk);
                if (!b) return;
                b.paymentStatus = 'Deposit & Balance Refunded';
                Store.logAudit('PROCESS_REFUND', b.id, b.customerName);
                Store.save();
                window.DriveElite.Animations.toast(`Refund logged for ${b.id}.`, 'success');
                render();
            });
        });
        root.querySelectorAll('[data-adm-inv]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const b = state.bookings.find((x) => x.id === btn.dataset.admInv);
                if (b) UI.openInvoiceModal(b);
            });
        });

        // Customers
        document.getElementById('adm-cust-search')?.addEventListener('input', (e) => {
            customerSearch = e.target.value;
            render();
        });
        root.querySelectorAll('[data-verify-id]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const c = state.customers.find((x) => x.id === btn.dataset.verifyId);
                if (c) { c.identityVerified = !c.identityVerified; Store.save(); render(); }
            });
        });
        root.querySelectorAll('[data-verify-lic]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const c = state.customers.find((x) => x.id === btn.dataset.verifyLic);
                if (c) { c.licenceVerified = !c.licenceVerified; Store.save(); render(); }
            });
        });
        root.querySelectorAll('[data-toggle-block]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const c = state.customers.find((x) => x.id === btn.dataset.toggleBlock);
                if (c) { c.blocked = !c.blocked; Store.logAudit(c.blocked ? 'BLOCK_USER' : 'UNBLOCK_USER', c.id, c.email); Store.save(); render(); }
            });
        });
        root.querySelectorAll('[data-view-cust]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const c = state.customers.find((x) => x.id === btn.dataset.viewCust);
                if (!c) return;
                const hist = state.bookings.filter((b) => b.userId === c.id);
                UI.openUtilityModal(`Customer Profile: ${c.name}`, `
                    <p><strong>Email:</strong> ${UI.escapeHTML(c.email)} | <strong>Phone:</strong> ${UI.escapeHTML(c.phone)}</p>
                    <p style="margin:0.4rem 0 1rem;"><strong>Licence:</strong> ${UI.escapeHTML(c.licenceNumber || 'None')} | <strong>Loyalty:</strong> ${c.loyaltyPoints} pts</p>
                    <h4>Booking History (${hist.length})</h4>
                    ${hist.map((b) => `<div style="padding:0.5rem 0;border-bottom:1px solid var(--border-soft);">${UI.escapeHTML(b.id)} — ${UI.escapeHTML(b.vehicleName)} (${UI.formatINR(b.totalAmount, 2)}) • ${UI.escapeHTML(b.status)}</div>`).join('') || '<p class="text-muted">No bookings.</p>'}
                `);
            });
        });
        root.querySelectorAll('[data-reply-tkt]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const t = state.tickets.find((x) => x.id === btn.dataset.replyTkt);
                if (!t) return;
                UI.openUtilityModal(`Ticket ${t.id}`, `
                    <form id="reply-tkt-form" style="display:grid;gap:1rem;">
                        <p class="text-muted">${UI.escapeHTML(t.message)}</p>
                        <textarea id="tkt-reply-txt" rows="3" required>${UI.escapeHTML(t.adminReply || '')}</textarea>
                        <button type="submit" class="btn-gold">Mark Resolved &amp; Reply</button>
                    </form>
                `);
                document.getElementById('reply-tkt-form')?.addEventListener('submit', (e) => {
                    e.preventDefault();
                    t.adminReply = document.getElementById('tkt-reply-txt').value.trim();
                    t.status = 'Resolved';
                    Store.save();
                    UI.closeUtilityModal();
                    render();
                });
            });
        });

        // Financial CSV & PDF Reports
        document.getElementById('adm-export-csv')?.addEventListener('click', () => {
            Store.downloadCSV(
                'drive-elite-financial-report.csv',
                ['Booking ID', 'Client', 'Vehicle', 'Type', 'Duration Days', 'Base Price (INR)', 'Discount (INR)', 'Taxes (INR)', 'Deposit (INR)', 'Total (INR)', 'Status'],
                state.bookings.map((b) => [b.id, b.customerName, b.vehicleName, b.vehicleType, b.durationDays, b.basePrice, b.discountAmount, b.taxes, b.securityDeposit, b.totalAmount, b.status])
            );
            window.DriveElite.Animations.toast('CSV Financial Report downloaded.', 'success');
        });
        document.getElementById('adm-export-pdf')?.addEventListener('click', () => {
            const m = computeMetrics(state);
            UI.openUtilityModal('Executive Financial Summary Report', `
                <div style="display:grid;gap:1rem;">
                    <p><strong>Total Gross Revenue (INR):</strong> ${UI.formatINR(m.totalRevenue, 2)}</p>
                    <p><strong>Cars Revenue (INR):</strong> ${UI.formatINR(m.carRevenue, 2)} | <strong>Bikes Revenue (INR):</strong> ${UI.formatINR(m.bikeRevenue, 2)}</p>
                    <p><strong>Total Bookings:</strong> ${state.bookings.length} (${m.confirmedBookings} Active/Confirmed)</p>
                    <button type="button" class="btn-gold no-print" onclick="window.print()"><i class="ri-printer-line"></i> Print / Save as PDF</button>
                </div>
            `);
        });

        // Operations
        document.getElementById('btn-add-maint')?.addEventListener('click', () => {
            UI.openUtilityModal('Schedule Vehicle Maintenance', `
                <form id="maint-form" style="display:grid;gap:0.9rem;">
                    <select id="mt-veh">${state.vehicles.map((v) => `<option value="${UI.escapeHTML(v.id)}">${UI.escapeHTML(v.name)}</option>`).join('')}</select>
                    <input type="text" id="mt-srv" required placeholder="Service description (e.g., Brake Pad & Fluid Flush)">
                    <div class="form-row-2"><input type="date" id="mt-date" required><input type="number" id="mt-cost" placeholder="Estimated Cost (INR ₹)" required></div>
                    <button type="submit" class="btn-gold">Save Schedule</button>
                </form>
            `);
            document.getElementById('maint-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const vid = document.getElementById('mt-veh').value;
                const v = state.vehicles.find((x) => x.id === vid);
                state.maintenance.unshift({
                    id: Store.generateId('MNT'),
                    vehicleId: vid,
                    vehicleName: v?.name || vid,
                    serviceType: document.getElementById('mt-srv').value.trim(),
                    scheduledDate: document.getElementById('mt-date').value,
                    cost: Number(document.getElementById('mt-cost').value),
                    status: 'Scheduled'
                });
                Store.save();
                UI.closeUtilityModal();
                render();
            });
        });

        document.getElementById('btn-add-damage')?.addEventListener('click', () => {
            UI.openUtilityModal('Log Damage / Return Inspection', `
                <form id="dmg-form" style="display:grid;gap:0.9rem;">
                    <select id="dm-veh">${state.vehicles.map((v) => `<option value="${UI.escapeHTML(v.id)}">${UI.escapeHTML(v.name)}</option>`).join('')}</select>
                    <select id="dm-sev"><option>None</option><option>Minor</option><option>Moderate</option><option>Major</option></select>
                    <textarea id="dm-sum" rows="2" required placeholder="Inspection notes..."></textarea>
                    <input type="number" id="dm-cost" value="0" min="0" placeholder="Estimated Repair Cost (INR ₹)">
                    <button type="submit" class="btn-gold">Save Report</button>
                </form>
            `);
            document.getElementById('dmg-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const vid = document.getElementById('dm-veh').value;
                const v = state.vehicles.find((x) => x.id === vid);
                state.damageReports.unshift({
                    id: Store.generateId('DMG'),
                    vehicleId: vid,
                    vehicleName: v?.name || vid,
                    severity: document.getElementById('dm-sev').value,
                    summary: document.getElementById('dm-sum').value.trim(),
                    estimatedCost: Number(document.getElementById('dm-cost').value),
                    reportedAt: new Date().toISOString().slice(0, 10)
                });
                Store.save();
                UI.closeUtilityModal();
                render();
            });
        });

        document.getElementById('btn-add-coupon')?.addEventListener('click', () => {
            UI.openUtilityModal('Create Promo Coupon', `
                <form id="cp-form" style="display:grid;gap:0.9rem;">
                    <input type="text" id="cp-code" required placeholder="CODE (e.g., VIP25)">
                    <input type="text" id="cp-title" required placeholder="Offer Title">
                    <div class="form-row-2"><input type="number" id="cp-pct" min="5" max="75" value="15" required><input type="date" id="cp-exp" value="2026-12-31" required></div>
                    <button type="submit" class="btn-gold">Create Coupon</button>
                </form>
            `);
            document.getElementById('cp-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                state.coupons.unshift({
                    code: document.getElementById('cp-code').value.trim().toUpperCase(),
                    title: document.getElementById('cp-title').value.trim(),
                    discountPercent: Number(document.getElementById('cp-pct').value),
                    minDays: 1,
                    active: true,
                    uses: 0,
                    expires: document.getElementById('cp-exp').value,
                    desc: 'Exclusive Admin Promotional Offer'
                });
                Store.save();
                UI.closeUtilityModal();
                render();
            });
        });

        root.querySelectorAll('[data-toggle-loc]').forEach((b) => {
            b.addEventListener('click', () => {
                const l = state.locations.find((x) => x.id === b.dataset.toggleLoc);
                if (l) { l.active = !l.active; Store.save(); render(); }
            });
        });
        root.querySelectorAll('[data-toggle-cp]').forEach((b) => {
            b.addEventListener('click', () => {
                const c = state.coupons.find((x) => x.code === b.dataset.toggleCp);
                if (c) { c.active = !c.active; Store.save(); render(); }
            });
        });
    }

    return { render };
})();
