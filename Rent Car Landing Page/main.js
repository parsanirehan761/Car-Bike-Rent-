/* ==========================================================================
   DRIVE ELITE — Application Bootstrapper, Router, Auth & Global Events
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.App = (function () {
    let currentView = 'landing';
    let deferredInstallPrompt = null;
    let authTabMode = 'signin';

    function initTheme() {
        const saved = localStorage.getItem('de_theme') || 'light';
        applyTheme(saved);
        document.getElementById('theme-toggle')?.addEventListener('click', () => {
            const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
            applyTheme(next);
        });
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('de_theme', theme);
        const icon = document.getElementById('theme-icon');
        if (icon) icon.className = theme === 'dark' ? 'ri-sun-line' : 'ri-moon-clear-line';
    }

    function initLanguage() {
        const sel = document.getElementById('language-select');
        const current = window.DriveElite.I18n.getLang();
        if (sel) {
            sel.value = current;
            sel.addEventListener('change', (e) => {
                window.DriveElite.I18n.apply(e.target.value);
                window.DriveElite.Animations.toast(`Language switched to ${e.target.value.toUpperCase()}`, 'info');
            });
        }
        window.DriveElite.I18n.apply(current);
    }

    function initPWA() {
        if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
        });

        const triggerInstall = async () => {
            if (deferredInstallPrompt) {
                deferredInstallPrompt.prompt();
                await deferredInstallPrompt.userChoice;
                deferredInstallPrompt = null;
            } else {
                window.DriveElite.UI.openUtilityModal('Install DRIVE ELITE App (PWA)', `
                    <p class="text-muted">Install DRIVE ELITE as a standalone luxury mobile or desktop app for offline access and instant concierge booking.</p>
                    <ul style="margin:1rem 0;display:grid;gap:0.5rem;font-size:0.9rem;">
                        <li><strong>Chrome / Edge (Desktop &amp; Android):</strong> Click the <em>Install App</em> icon in the browser address bar or menu.</li>
                        <li><strong>Safari (iPhone / iPad):</strong> Tap <em>Share</em> → <em>Add to Home Screen</em>.</li>
                    </ul>
                `);
            }
        };

        document.getElementById('pwa-install-btn')?.addEventListener('click', triggerInstall);
        document.getElementById('hero-ios-btn')?.addEventListener('click', triggerInstall);
        document.getElementById('hero-android-btn')?.addEventListener('click', triggerInstall);
    }

    function navigate(viewName, params = {}) {
        currentView = viewName;
        document.querySelectorAll('.app-view').forEach((v) => v.classList.remove('active'));
        const target = document.getElementById(`view-${viewName}`);
        if (target) target.classList.add('active');

        // Close mobile menu
        document.getElementById('menu-icon')?.classList.remove('bx-x');
        document.getElementById('primary-navbar')?.classList.remove('active');
        document.getElementById('user-dropdown')?.classList.add('hidden');

        if (viewName === 'landing') window.DriveElite.LandingUI.render();
        else if (viewName === 'catalog') window.DriveElite.CatalogUI.renderCatalog();
        else if (viewName === 'vehicle-details') window.DriveElite.CatalogUI.renderVehicleDetails(params.vehicleId);
        else if (viewName === 'compare') window.DriveElite.CatalogUI.renderCompare();
        else if (viewName === 'booking') window.DriveElite.BookingUI.render(params.vehicleId || null);
        else if (viewName === 'dashboard') window.DriveElite.DashboardUI.render();
        else if (viewName === 'admin') window.DriveElite.AdminUI.render();

        window.scrollTo({ top: 0, behavior: 'auto' });
        updateHeaderState();
    }

    function updateHeaderState() {
        const Store = window.DriveElite.Store;
        const user = Store.getCurrentUser();
        const state = Store.getState();

        const authBox = document.getElementById('header-auth-controls');
        const userBox = document.getElementById('header-user-controls');
        const adminLink = document.getElementById('dropdown-admin-link');

        if (user) {
            authBox?.classList.add('hidden');
            userBox?.classList.remove('hidden');
            const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
            document.getElementById('header-user-avatar').textContent = initials || 'DE';
            document.getElementById('header-user-name').textContent = user.name.split(' ')[0];
            document.getElementById('header-user-role').textContent = user.role === 'admin' ? 'Admin Director' : 'VIP Member';
            document.getElementById('dropdown-wishlist-count').textContent = (user.wishlist || []).length;
            adminLink?.classList.toggle('hidden', user.role !== 'admin');
        } else {
            authBox?.classList.remove('hidden');
            userBox?.classList.add('hidden');
        }

        // Compare badges
        const compCount = state.compareIds.length;
        const navBadge = document.getElementById('nav-compare-count');
        const dock = document.getElementById('compare-dock');
        const dockCount = document.getElementById('dock-compare-count');
        if (navBadge) navBadge.textContent = compCount;
        if (dockCount) dockCount.textContent = compCount;
        if (dock) dock.classList.toggle('hidden', compCount === 0 || currentView === 'compare');

        // Backend Mode Pill
        const isLive = window.DriveElite.SupabaseAdapter.isLive();
        const pill = document.getElementById('mode-indicator-btn');
        const label = document.getElementById('mode-indicator-label');
        if (pill) pill.classList.toggle('live', isLive);
        if (label) label.textContent = isLive ? 'Supabase Live' : 'Demo Mode';
    }

    function openAuthModal(mode = 'signin') {
        authTabMode = mode;
        const modal = document.getElementById('auth-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        renderAuthModalBody();
    }

    function closeAuthModal() {
        document.getElementById('auth-modal')?.classList.add('hidden');
    }

    function renderAuthModalBody() {
        const body = document.getElementById('auth-modal-body');
        if (!body) return;
        const isLive = window.DriveElite.SupabaseAdapter.isLive();

        document.querySelectorAll('#auth-mode-tabs [data-auth-tab]').forEach((b) => {
            b.classList.toggle('active', b.dataset.authTab === authTabMode);
        });

        const demoBanner = !isLive ? `
            <div style="margin-top:1rem;padding:0.85rem;border-radius:10px;background:var(--accent-soft);border:1px solid var(--border-subtle);">
                <small style="display:block;font-weight:700;color:var(--accent-secondary);margin-bottom:0.45rem;">DEMO SANDBOX SHORTCUTS (No real credentials stored)</small>
                <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                    <button type="button" class="btn-outline" style="padding:0.4rem 0.75rem;font-size:0.78rem;" id="auth-demo-cust">Demo Customer</button>
                    <button type="button" class="btn-outline" style="padding:0.4rem 0.75rem;font-size:0.78rem;" id="auth-demo-admin">Demo Admin</button>
                </div>
            </div>
        ` : '';

        if (authTabMode === 'signin' || authTabMode === 'admin') {
            const isAdminTab = authTabMode === 'admin';
            body.innerHTML = `
                <form id="auth-login-form" style="display:grid;gap:0.9rem;margin-top:1rem;">
                    <div class="field-group"><label for="login-email">${isAdminTab ? 'Administrator Email' : 'Email Address'}</label><input type="email" id="login-email" required placeholder="you@domain.com"></div>
                    <div class="field-group">
                        <label for="login-password">Password</label>
                        <div class="password-wrap">
                            <input type="password" id="login-password" required placeholder="••••••••">
                            <button type="button" class="toggle-pw-btn" data-toggle-pw="login-password" aria-label="Show/Hide Password"><i class="ri-eye-line"></i></button>
                        </div>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;">
                        <label style="display:flex;align-items:center;gap:0.4rem;"><input type="checkbox" id="login-remember" checked> Remember me</label>
                        <button type="button" class="text-link" id="go-forgot-pw">Forgot password?</button>
                    </div>
                    <button type="submit" class="btn-gold">${isAdminTab ? 'Sign In to Admin Center' : 'Sign In'}</button>
                </form>
                ${demoBanner}
            `;
        } else if (authTabMode === 'signup') {
            body.innerHTML = `
                <form id="auth-signup-form" style="display:grid;gap:0.85rem;margin-top:1rem;">
                    <div class="field-group"><label for="reg-name">Full Name</label><input type="text" id="reg-name" required placeholder="Elena Vance"></div>
                    <div class="form-row-2">
                        <div class="field-group"><label for="reg-email">Email</label><input type="email" id="reg-email" required placeholder="elena@domain.com"></div>
                        <div class="field-group"><label for="reg-phone">Phone</label><input type="tel" id="reg-phone" placeholder="+1 (555) 000-0000"></div>
                    </div>
                    <div class="field-group">
                        <label for="reg-password">Create Password (min 6 chars)</label>
                        <div class="password-wrap">
                            <input type="password" id="reg-password" minlength="6" required placeholder="••••••••">
                            <button type="button" class="toggle-pw-btn" data-toggle-pw="reg-password" aria-label="Show/Hide Password"><i class="ri-eye-line"></i></button>
                        </div>
                    </div>
                    <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.84rem;"><input type="checkbox" id="reg-remember" checked> Keep me signed in</label>
                    <button type="submit" class="btn-gold">Create Luxury Member Account</button>
                </form>
                ${demoBanner}
            `;
        } else {
            body.innerHTML = `
                <form id="auth-forgot-form" style="display:grid;gap:0.9rem;margin-top:1rem;">
                    <p class="text-muted" style="font-size:0.86rem;">${isLive ? 'Enter your email to receive a Supabase password reset link.' : 'Reset the password for your registered Demo Sandbox account.'}</p>
                    <div class="field-group"><label for="fp-email">Account Email</label><input type="email" id="fp-email" required placeholder="you@domain.com"></div>
                    ${!isLive ? `
                        <div class="field-group">
                            <label for="fp-new-pw">New Password</label>
                            <div class="password-wrap">
                                <input type="password" id="fp-new-pw" minlength="6" required placeholder="New password">
                                <button type="button" class="toggle-pw-btn" data-toggle-pw="fp-new-pw" aria-label="Show/Hide Password"><i class="ri-eye-line"></i></button>
                            </div>
                        </div>
                    ` : ''}
                    <button type="submit" class="btn-gold">Reset Password</button>
                </form>
            `;
        }

        // Show/Hide Password toggles
        body.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const inp = document.getElementById(btn.dataset.togglePw);
                if (!inp) return;
                const nextType = inp.type === 'password' ? 'text' : 'password';
                inp.type = nextType;
                btn.innerHTML = `<i class="${nextType === 'text' ? 'ri-eye-off-line' : 'ri-eye-line'}"></i>`;
            });
        });

        document.getElementById('go-forgot-pw')?.addEventListener('click', () => {
            authTabMode = 'forgot';
            renderAuthModalBody();
        });

        document.getElementById('auth-demo-cust')?.addEventListener('click', () => {
            window.DriveElite.Store.enterDemoSandbox('customer');
            closeAuthModal();
            window.DriveElite.Animations.toast('Signed into Demo Customer Sandbox.', 'success');
            if (currentView === 'admin') navigate('dashboard');
            else navigate(currentView);
        });

        document.getElementById('auth-demo-admin')?.addEventListener('click', () => {
            window.DriveElite.Store.enterDemoSandbox('admin');
            closeAuthModal();
            window.DriveElite.Animations.toast('Signed into Demo Admin Sandbox.', 'success');
            navigate('admin');
        });

        document.getElementById('auth-login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const user = await window.DriveElite.Store.loginUser({
                    email: document.getElementById('login-email').value,
                    password: document.getElementById('login-password').value,
                    remember: document.getElementById('login-remember').checked,
                    requireAdmin: authTabMode === 'admin'
                });
                closeAuthModal();
                window.DriveElite.Animations.toast(`Welcome back, ${user.name}!`, 'success');
                navigate(user.role === 'admin' ? 'admin' : currentView === 'landing' ? 'dashboard' : currentView);
            } catch (err) {
                window.DriveElite.Animations.toast(err.message, 'error');
            }
        });

        document.getElementById('auth-signup-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const user = await window.DriveElite.Store.registerUser({
                    name: document.getElementById('reg-name').value,
                    email: document.getElementById('reg-email').value,
                    phone: document.getElementById('reg-phone').value,
                    password: document.getElementById('reg-password').value,
                    remember: document.getElementById('reg-remember').checked
                });
                closeAuthModal();
                window.DriveElite.Animations.toast(`Welcome ${user.name}! Account created with 250 bonus points.`, 'success');
                navigate('dashboard');
            } catch (err) {
                window.DriveElite.Animations.toast(err.message, 'error');
            }
        });

        document.getElementById('auth-forgot-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const msg = await window.DriveElite.Store.resetDemoPassword(
                    document.getElementById('fp-email').value,
                    document.getElementById('fp-new-pw')?.value || ''
                );
                window.DriveElite.Animations.toast(msg, 'success');
                authTabMode = 'signin';
                renderAuthModalBody();
            } catch (err) {
                window.DriveElite.Animations.toast(err.message, 'error');
            }
        });
    }

    function openBackendModal() {
        const Adapter = window.DriveElite.SupabaseAdapter;
        const cfg = Adapter.getConfig();
        window.DriveElite.UI.openUtilityModal('Backend & Supabase Integration', `
            <p class="text-muted" style="font-size:0.9rem;margin-bottom:1rem;">
                By default, DRIVE ELITE runs in <strong>Demo Sandbox Mode</strong> using local browser persistence. To activate Production Mode with PostgreSQL RLS, run <code>supabase/schema.sql</code> in your Supabase project and connect your public URL &amp; Anon Key below.
            </p>
            <form id="supabase-cfg-form" style="display:grid;gap:0.9rem;">
                <div class="field-group"><label for="sb-url">Supabase Project URL</label><input type="url" id="sb-url" value="${window.DriveElite.UI.escapeHTML(cfg.url || '')}" placeholder="https://your-project.supabase.co" required></div>
                <div class="field-group"><label for="sb-key">Supabase Public Anon Key</label><input type="text" id="sb-key" value="${window.DriveElite.UI.escapeHTML(cfg.anonKey || '')}" placeholder="eyJhbGciOi..." required></div>
                <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                    <button type="submit" class="btn-gold">Connect Supabase Production</button>
                    ${cfg.enabled ? `<button type="button" class="btn-danger-sm" id="sb-disconnect">Disconnect &amp; Return to Demo Mode</button>` : ''}
                </div>
            </form>
        `);
        document.getElementById('supabase-cfg-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const ok = Adapter.configure(document.getElementById('sb-url').value, document.getElementById('sb-key').value);
            window.DriveElite.UI.closeUtilityModal();
            updateHeaderState();
            window.DriveElite.Animations.toast(ok ? 'Supabase Production Mode connected!' : 'Saved config (Supabase SDK offline).', ok ? 'success' : 'info');
        });
        document.getElementById('sb-disconnect')?.addEventListener('click', () => {
            Adapter.disconnect();
            window.DriveElite.UI.closeUtilityModal();
            updateHeaderState();
            window.DriveElite.Animations.toast('Returned to Demo Sandbox Mode.', 'info');
        });
    }

    function openEmergencyModal() {
        window.DriveElite.UI.openUtilityModal('24/7 Emergency Roadside & Concierge SOS', `
            <div style="display:grid;gap:1rem;">
                <div style="padding:1rem;border-radius:10px;background:rgba(224,82,82,0.14);border:1px solid rgba(224,82,82,0.4);">
                    <strong class="text-danger"><i class="ri-alarm-warning-fill"></i> Priority Dispatch Hotline: +1 (800) 555-ELITE</strong>
                    <p class="text-muted" style="font-size:0.86rem;margin-top:0.35rem;">GPS flatbed recovery, replacement supercar/bike dispatch, and medical coordination available 24/7.</p>
                </div>
                <form id="sos-dispatch-form" style="display:grid;gap:0.8rem;">
                    <div class="field-group"><label for="sos-loc">Current Location / Highway Marker</label><input type="text" id="sos-loc" required placeholder="e.g., Pacific Coast Highway Mile 28"></div>
                    <div class="field-group"><label for="sos-issue">Situation Details</label><textarea id="sos-issue" rows="2" required placeholder="Flat tire, battery assist, or replacement vehicle needed..."></textarea></div>
                    <button type="submit" class="btn-gold">Send Priority SOS Alert</button>
                </form>
            </div>
        `);
        document.getElementById('sos-dispatch-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const Store = window.DriveElite.Store;
            const user = Store.getCurrentUser();
            Store.getState().tickets.unshift({
                id: Store.generateId('SOS'),
                userId: user?.id || null,
                name: user?.name || 'Guest Driver',
                email: user?.email || 'sos@driveelite.luxury',
                topic: 'URGENT SOS DISPATCH',
                message: `${document.getElementById('sos-loc').value.trim()} — ${document.getElementById('sos-issue').value.trim()}`,
                status: 'Open',
                adminReply: '',
                createdAt: new Date().toISOString().slice(0, 10)
            });
            Store.logAudit('SOS_ALERT', 'Emergency', document.getElementById('sos-loc').value.trim());
            Store.save();
            window.DriveElite.UI.closeUtilityModal();
            window.DriveElite.Animations.toast('SOS alert logged with 24/7 Dispatch!', 'success');
        });
    }

    function bindGlobalEvents() {
        // Mobile Menu (preserving original #menu-icon & .navbar behavior)
        const menu = document.getElementById('menu-icon');
        const navbar = document.getElementById('primary-navbar');
        if (menu && navbar) {
            menu.addEventListener('click', () => {
                menu.classList.toggle('bx-x');
                navbar.classList.toggle('active');
            });
        }

        window.addEventListener('scroll', () => {
            document.getElementById('main-header')?.classList.toggle('scrolled', window.scrollY > 24);
            menu?.classList.remove('bx-x');
            navbar?.classList.remove('active');
        });

        // Header buttons
        document.getElementById('btn-open-signin')?.addEventListener('click', (e) => { e.preventDefault(); openAuthModal('signin'); });
        document.getElementById('btn-open-signup')?.addEventListener('click', (e) => { e.preventDefault(); openAuthModal('signup'); });
        document.getElementById('close-auth-modal')?.addEventListener('click', closeAuthModal);
        document.getElementById('close-utility-modal')?.addEventListener('click', window.DriveElite.UI.closeUtilityModal);
        document.getElementById('mode-indicator-btn')?.addEventListener('click', openBackendModal);
        document.getElementById('sos-trigger-btn')?.addEventListener('click', openEmergencyModal);
        document.getElementById('footer-sos-link')?.addEventListener('click', (e) => { e.preventDefault(); openEmergencyModal(); });
        document.getElementById('footer-backend-link')?.addEventListener('click', (e) => { e.preventDefault(); openBackendModal(); });
        document.getElementById('footer-admin-link')?.addEventListener('click', (e) => { e.preventDefault(); navigate('admin'); });

        document.getElementById('btn-user-menu')?.addEventListener('click', () => {
            document.getElementById('user-dropdown')?.classList.toggle('hidden');
        });
        document.getElementById('dropdown-wishlist-link')?.addEventListener('click', (e) => {
            e.preventDefault();
            window.DriveElite.DashboardUI.setTab('wishlist');
            navigate('dashboard');
        });
        document.getElementById('dropdown-bookings-link')?.addEventListener('click', (e) => {
            e.preventDefault();
            window.DriveElite.DashboardUI.setTab('bookings');
            navigate('dashboard');
        });
        document.getElementById('btn-backend-settings')?.addEventListener('click', openBackendModal);
        document.getElementById('btn-logout')?.addEventListener('click', () => {
            window.DriveElite.Store.logout();
            window.DriveElite.Animations.toast('Signed out cleanly.', 'info');
            navigate('landing');
        });

        document.querySelectorAll('#auth-mode-tabs [data-auth-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                authTabMode = btn.dataset.authTab;
                renderAuthModalBody();
            });
        });

        document.getElementById('dock-compare-clear')?.addEventListener('click', () => {
            window.DriveElite.Store.clearCompare();
            updateHeaderState();
        });
        document.getElementById('btn-clear-compare')?.addEventListener('click', () => {
            window.DriveElite.Store.clearCompare();
            window.DriveElite.CatalogUI.renderCompare();
            updateHeaderState();
        });

        // Global Delegated Routing & Vehicle Card Actions
        document.addEventListener('click', (e) => {
            const actionBtn = e.target.closest('[data-action]');
            if (actionBtn) {
                const action = actionBtn.dataset.action;
                const id = actionBtn.dataset.id;
                if (action === 'details') {
                    navigate('vehicle-details', { vehicleId: id });
                    return;
                }
                if (action === 'book') {
                    navigate('booking', { vehicleId: id });
                    return;
                }
                if (action === 'wishlist') {
                    const res = window.DriveElite.Store.toggleWishlist(id);
                    if (res.requiresAuth) {
                        window.DriveElite.Animations.toast('Sign in to save vehicles to your Wishlist.', 'info');
                        openAuthModal('signin');
                        return;
                    }
                    window.DriveElite.Animations.toast(res.added ? 'Saved to Wishlist.' : 'Removed from Wishlist.', 'success');
                    navigate(currentView, { vehicleId: window.DriveElite.CatalogUI.getCurrentDetailId() });
                    return;
                }
                if (action === 'compare') {
                    try {
                        const res = window.DriveElite.Store.toggleCompare(id);
                        window.DriveElite.Animations.toast(res.added ? 'Added to comparison.' : 'Removed from comparison.', 'info');
                        updateHeaderState();
                        navigate(currentView, { vehicleId: window.DriveElite.CatalogUI.getCurrentDetailId() });
                    } catch (err) {
                        window.DriveElite.Animations.toast(err.message, 'error');
                    }
                    return;
                }
            }

            const catFilterBtn = e.target.closest('[data-catalog-filter]');
            if (catFilterBtn) {
                e.preventDefault();
                window.DriveElite.CatalogUI.applyPresetFilter({ type: catFilterBtn.dataset.catalogFilter });
                navigate('catalog');
                return;
            }

            const catOnlyBtn = e.target.closest('[data-catalog-cat]');
            if (catOnlyBtn) {
                e.preventDefault();
                window.DriveElite.CatalogUI.applyPresetFilter({ category: catOnlyBtn.dataset.catalogCat });
                navigate('catalog');
                return;
            }

            const scrollBtn = e.target.closest('[data-scroll]');
            if (scrollBtn) {
                e.preventDefault();
                const sectionId = scrollBtn.dataset.scroll;
                if (currentView !== 'landing') navigate('landing');
                setTimeout(() => window.DriveElite.Animations.scrollToTarget(`#${sectionId}`), 60);
                return;
            }

            const routeBtn = e.target.closest('[data-route]');
            if (routeBtn) {
                e.preventDefault();
                navigate(routeBtn.dataset.route);
                return;
            }

            const socialBtn = e.target.closest('[data-social]');
            if (socialBtn) {
                e.preventDefault();
                window.DriveElite.Animations.toast(`Connected to DRIVE ELITE on ${socialBtn.dataset.social.toUpperCase()}.`, 'info');
            }
        });

        // Escape key closes modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeAuthModal();
                window.DriveElite.UI.closeUtilityModal();
            }
        });

        // Store subscription keeps header & active view reactive
        window.DriveElite.Store.subscribe(() => {
            updateHeaderState();
        });
    }

    function boot() {
        initTheme();
        initLanguage();
        initPWA();
        bindGlobalEvents();
        window.DriveElite.LandingUI.render();
        updateHeaderState();
        window.DriveElite.Animations.initAll();
    }

    return {
        boot,
        navigate,
        openAuthModal,
        openBackendModal,
        openEmergencyModal
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    window.DriveElite.App.boot();
});
