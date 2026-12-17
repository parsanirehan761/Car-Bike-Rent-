/* ==========================================================================
   DRIVE ELITE — Core State Store, Auth/RBAC, Booking Engine & Persistence
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.Store = (function () {
    const STORAGE_KEY = 'drive_elite_db_v2_inr';
    const SESSION_KEY = 'drive_elite_session_v1';

    const listeners = new Set();
    let state = null;
    let session = null;

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    async function hashPassword(password, salt) {
        const raw = `${salt}:${password}`;
        if (window.crypto && window.crypto.subtle) {
            const buf = new TextEncoder().encode(raw);
            const digest = await window.crypto.subtle.digest('SHA-256', buf);
            return Array.from(new Uint8Array(digest))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
        }
        // Fallback for non-HTTPS file:// environments without crypto.subtle
        let h = 2166136261;
        for (let i = 0; i < raw.length; i++) {
            h ^= raw.charCodeAt(i);
            h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
        }
        return ('00000000' + (h >>> 0).toString(16)).slice(-8);
    }

    function generateId(prefix) {
        return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    }

    function seedInitialState() {
        const D = window.DriveElite.Data;
        const now = new Date();
        const fmtDate = (offsetDays) => {
            const d = new Date(now.getTime() + offsetDays * 86400000);
            return d.toISOString().slice(0, 16);
        };

        const customers = [
            {
                id: 'usr-demo-customer',
                name: 'Elena Vance',
                email: 'elena.vance@demo.driveelite',
                phone: '+1 (310) 555-0148',
                role: 'customer',
                identityVerified: true,
                licenceVerified: true,
                licenceNumber: 'DL-CA-994821',
                blocked: false,
                loyaltyPoints: 1450,
                referralCode: 'ELENA-VIP26',
                referralsCount: 3,
                joinedAt: '2026-08-12',
                wishlist: ['car-porsche-gt4', 'bike-ducati-v4s']
            },
            {
                id: 'usr-demo-marcus',
                name: 'Marcus Sterling',
                email: 'marcus.sterling@demo.driveelite',
                phone: '+1 (212) 555-0192',
                role: 'customer',
                identityVerified: true,
                licenceVerified: false,
                licenceNumber: 'DL-NY-442108',
                blocked: false,
                loyaltyPoints: 620,
                referralCode: 'MARCUS-DE26',
                referralsCount: 1,
                joinedAt: '2026-10-04',
                wishlist: ['car-sclass-maybach']
            },
            {
                id: 'usr-demo-admin',
                name: 'Julian Mercer (Fleet Director)',
                email: 'director@demo.driveelite',
                phone: '+1 (800) 555-ELITE',
                role: 'admin',
                identityVerified: true,
                licenceVerified: true,
                licenceNumber: 'ADMIN-DIRECTOR',
                blocked: false,
                loyaltyPoints: 0,
                referralCode: 'DIRECTOR',
                referralsCount: 0,
                joinedAt: '2026-01-01',
                wishlist: []
            }
        ];

        const bookings = [
            {
                id: 'BK-9041',
                userId: 'usr-demo-customer',
                customerName: 'Elena Vance',
                customerEmail: 'elena.vance@demo.driveelite',
                vehicleId: 'car-porsche-gt4',
                vehicleName: 'Porsche Cayman GT4',
                vehicleType: 'car',
                pickupLocation: 'Beverly Hills Vault',
                pickupDt: fmtDate(-14),
                returnDt: fmtDate(-11),
                durationDays: 3,
                basePrice: 99000,
                additionalCharges: 0,
                discountAmount: 14850,
                couponCode: 'ELITE15',
                taxes: 8415,
                securityDeposit: 125000,
                totalAmount: 217565,
                status: 'Completed',
                paymentStatus: 'Demo Paid • Deposit Refunded',
                documentRef: 'PASSPORT-VERIFIED • DL-CA-994821',
                createdAt: fmtDate(-16)
            },
            {
                id: 'BK-9042',
                userId: 'usr-demo-customer',
                customerName: 'Elena Vance',
                customerEmail: 'elena.vance@demo.driveelite',
                vehicleId: 'bike-ducati-v4s',
                vehicleName: 'Ducati Panigale V4 S',
                vehicleType: 'bike',
                pickupLocation: 'Downtown Flagship Lounge',
                pickupDt: fmtDate(-1),
                returnDt: fmtDate(2),
                durationDays: 3,
                basePrice: 54000,
                additionalCharges: 3800,
                discountAmount: 10800,
                couponCode: 'SUPERBIKE20',
                taxes: 4700,
                securityDeposit: 85000,
                totalAmount: 136700,
                status: 'Active',
                paymentStatus: 'Demo Paid',
                documentRef: 'ID-VERIFIED • M1-ENDORSED',
                extensionRequest: null,
                createdAt: fmtDate(-3)
            },
            {
                id: 'BK-9043',
                userId: 'usr-demo-marcus',
                customerName: 'Marcus Sterling',
                customerEmail: 'marcus.sterling@demo.driveelite',
                vehicleId: 'car-sclass-maybach',
                vehicleName: 'Mercedes-Benz S-Class S580',
                vehicleType: 'car',
                pickupLocation: 'Downtown Flagship Lounge',
                pickupDt: fmtDate(4),
                returnDt: fmtDate(7),
                durationDays: 3,
                basePrice: 112500,
                additionalCharges: 0,
                discountAmount: 11250,
                couponCode: 'WEEKEND10',
                taxes: 10125,
                securityDeposit: 170000,
                totalAmount: 271375,
                status: 'Confirmed',
                paymentStatus: 'Demo Authorized',
                documentRef: 'ID-VERIFIED',
                createdAt: fmtDate(-1)
            },
            {
                id: 'BK-9044',
                userId: 'usr-demo-marcus',
                customerName: 'Marcus Sterling',
                customerEmail: 'marcus.sterling@demo.driveelite',
                vehicleId: 'bike-bmw-gs1300',
                vehicleName: 'BMW R 1300 GS Adventure',
                vehicleType: 'bike',
                pickupLocation: 'Airport Terminal VIP',
                pickupDt: fmtDate(8),
                returnDt: fmtDate(12),
                durationDays: 4,
                basePrice: 56000,
                additionalCharges: 0,
                discountAmount: 0,
                couponCode: '',
                taxes: 5600,
                securityDeposit: 65000,
                totalAmount: 126600,
                status: 'Pending',
                paymentStatus: 'Demo Pending',
                documentRef: 'DL-UPLOADED',
                createdAt: fmtDate(0)
            }
        ];

        const maintenance = [
            {
                id: 'MNT-101',
                vehicleId: 'car-bentley-gtc',
                vehicleName: 'Bentley Continental GTC',
                serviceType: '40-Point Concierge Inspection & Ceramic Coat',
                scheduledDate: fmtDate(10).slice(0, 10),
                cost: 40000,
                status: 'Scheduled',
                notes: 'Pre-summer roof seal calibration'
            },
            {
                id: 'MNT-102',
                vehicleId: 'bike-ducati-v4s',
                vehicleName: 'Ducati Panigale V4 S',
                serviceType: 'Ohlins Fork Fluid & Chain Tension Check',
                scheduledDate: fmtDate(-6).slice(0, 10),
                cost: 24500,
                status: 'Completed',
                notes: 'Passed track-grade spec'
            }
        ];

        const damageReports = [
            {
                id: 'DMG-301',
                bookingId: 'BK-9041',
                vehicleId: 'car-porsche-gt4',
                vehicleName: 'Porsche Cayman GT4',
                severity: 'None',
                summary: 'Zero exterior or wheel blemishes on return inspection.',
                estimatedCost: 0,
                resolved: true,
                reportedAt: fmtDate(-11).slice(0, 10)
            }
        ];

        const checklists = [
            {
                id: 'CHK-501',
                bookingId: 'BK-9042',
                stage: 'Pickup',
                fuelLevel: '100%',
                odometer: '1,420 km',
                items: ['Tire tread verified', 'Carbon helmet sanitized', 'ABS diagnostics clear', 'Keyless fob handed over'],
                signedBy: 'Concierge Hub #1',
                timestamp: fmtDate(-1)
            }
        ];

        const tickets = [
            {
                id: 'TKT-201',
                userId: 'usr-demo-customer',
                name: 'Elena Vance',
                email: 'elena.vance@demo.driveelite',
                topic: 'Bike Gear & Helmet',
                message: 'Could I have a size M carbon helmet + touring gloves prepped for my Ducati booking?',
                status: 'Resolved',
                adminReply: 'Confirmed! Size M AGV helmet & gloves packed in Downtown Lounge locker #4.',
                createdAt: fmtDate(-2).slice(0, 10)
            }
        ];

        const notifications = [
            {
                id: 'NTF-1',
                userId: 'usr-demo-customer',
                title: 'Active Rental: Ducati Panigale V4 S',
                message: 'Your pickup checklist is complete. Enjoy 24/7 roadside coverage.',
                read: false,
                createdAt: fmtDate(-1)
            },
            {
                id: 'NTF-2',
                userId: 'usr-demo-customer',
                title: 'Loyalty Milestone Unlocked',
                message: 'You have 1,450 Elite Points ready to redeem on your next booking.',
                read: false,
                createdAt: fmtDate(-5)
            }
        ];

        const auditLogs = [
            { id: 'AUD-1', actor: 'System Seed', action: 'INITIALIZE_DEMO_DB', entity: 'Platform', timestamp: now.toISOString(), detail: 'Loaded Drive Elite Demo Sandbox' },
            { id: 'AUD-2', actor: 'Julian Mercer', action: 'CONFIRM_BOOKING', entity: 'BK-9043', timestamp: fmtDate(-1), detail: 'Verified Mercedes S580 availability' }
        ];

        return {
            vehicles: clone(D.INITIAL_VEHICLES),
            locations: clone(D.DEFAULT_LOCATIONS),
            coupons: clone(D.INITIAL_COUPONS),
            reviews: clone(D.INITIAL_REVIEWS),
            customers,
            credentials: [],
            bookings,
            maintenance,
            damageReports,
            checklists,
            tickets,
            notifications,
            newsletter: [],
            auditLogs,
            compareIds: ['car-porsche-gt4', 'bike-ducati-v4s']
        };
    }

    function load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                state = JSON.parse(raw);
            } else {
                state = seedInitialState();
                save();
            }
        } catch {
            state = seedInitialState();
        }

        try {
            const sRaw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
            session = sRaw ? JSON.parse(sRaw) : null;
        } catch {
            session = null;
        }
    }

    function save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            console.warn('Could not persist state:', err);
        }
        notify();
    }

    function notify() {
        listeners.forEach((fn) => {
            try {
                fn(state, session);
            } catch (e) {
                console.error(e);
            }
        });
    }

    function subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    }

    function getState() {
        return state;
    }

    function getSession() {
        return session;
    }

    function getCurrentUser() {
        if (!session) return null;
        return state.customers.find((c) => c.id === session.userId) || null;
    }

    function isAdmin() {
        const u = getCurrentUser();
        return Boolean(u && u.role === 'admin' && !u.blocked);
    }

    function logAudit(action, entity, detail) {
        const u = getCurrentUser();
        state.auditLogs.unshift({
            id: generateId('AUD'),
            actor: u ? `${u.name} (${u.role})` : 'Guest',
            action,
            entity,
            detail: detail || '',
            timestamp: new Date().toISOString()
        });
        if (state.auditLogs.length > 120) state.auditLogs.length = 120;
    }

    // === AUTHENTICATION & SESSION ===
    function setSession(userObj, remember = true) {
        session = {
            userId: userObj.id,
            role: userObj.role,
            mode: window.DriveElite.SupabaseAdapter.isLive() ? 'supabase' : 'demo',
            loginAt: new Date().toISOString()
        };
        const serialized = JSON.stringify(session);
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        if (remember) localStorage.setItem(SESSION_KEY, serialized);
        else sessionStorage.setItem(SESSION_KEY, serialized);
        notify();
    }

    function logout() {
        logAudit('LOGOUT', 'Auth', 'User signed out');
        session = null;
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        if (window.DriveElite.SupabaseAdapter.isLive()) {
            window.DriveElite.SupabaseAdapter.signOut();
        }
        save();
    }

    async function registerUser({ name, email, phone, password, remember = true }) {
        const cleanEmail = email.trim().toLowerCase();
        if (!name || name.trim().length < 2) throw new Error('Please enter your full name.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
        if (!password || password.length < 6) throw new Error('Password must be at least 6 characters.');

        if (window.DriveElite.SupabaseAdapter.isLive()) {
            const res = await window.DriveElite.SupabaseAdapter.signUp(cleanEmail, password, name.trim(), phone);
            const newCustomer = {
                id: res.user?.id || generateId('usr'),
                name: name.trim(),
                email: cleanEmail,
                phone: phone || '',
                role: 'customer',
                identityVerified: false,
                licenceVerified: false,
                licenceNumber: '',
                blocked: false,
                loyaltyPoints: 250,
                referralCode: `${name.trim().slice(0, 5).toUpperCase().replace(/[^A-Z]/g, 'DE')}-${Math.floor(100 + Math.random() * 900)}`,
                referralsCount: 0,
                joinedAt: new Date().toISOString().slice(0, 10),
                wishlist: []
            };
            state.customers.push(newCustomer);
            setSession(newCustomer, remember);
            save();
            return newCustomer;
        }

        if (state.customers.some((c) => c.email.toLowerCase() === cleanEmail)) {
            throw new Error('An account with this email already exists.');
        }

        const salt = Math.random().toString(36).slice(2, 10);
        const hash = await hashPassword(password, salt);
        const newUser = {
            id: generateId('usr'),
            name: name.trim(),
            email: cleanEmail,
            phone: phone || '',
            role: 'customer',
            identityVerified: false,
            licenceVerified: false,
            licenceNumber: '',
            blocked: false,
            loyaltyPoints: 250,
            referralCode: `${name.trim().slice(0, 5).toUpperCase().replace(/[^A-Z]/g, 'DE')}-${Math.floor(100 + Math.random() * 900)}`,
            referralsCount: 0,
            joinedAt: new Date().toISOString().slice(0, 10),
            wishlist: []
        };
        state.customers.push(newUser);
        state.credentials.push({ userId: newUser.id, email: cleanEmail, salt, hash });
        state.notifications.unshift({
            id: generateId('NTF'),
            userId: newUser.id,
            title: 'Welcome to DRIVE ELITE',
            message: '250 Concierge Loyalty Points credited to your profile.',
            read: false,
            createdAt: new Date().toISOString().slice(0, 16)
        });
        logAudit('REGISTER_USER', newUser.id, cleanEmail);
        setSession(newUser, remember);
        save();
        return newUser;
    }

    async function loginUser({ email, password, remember = true, requireAdmin = false }) {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !password) throw new Error('Email and password are required.');

        if (window.DriveElite.SupabaseAdapter.isLive()) {
            const { user, profile } = await window.DriveElite.SupabaseAdapter.signIn(cleanEmail, password);
            if (requireAdmin && profile?.role !== 'admin') {
                await window.DriveElite.SupabaseAdapter.signOut();
                throw new Error('Access denied: Admin privileges required.');
            }
            if (profile?.is_blocked) {
                await window.DriveElite.SupabaseAdapter.signOut();
                throw new Error('Your account has been suspended by an administrator.');
            }
            let localProfile = state.customers.find((c) => c.email.toLowerCase() === cleanEmail);
            if (!localProfile) {
                localProfile = {
                    id: user.id,
                    name: profile?.full_name || cleanEmail.split('@')[0],
                    email: cleanEmail,
                    phone: profile?.phone || '',
                    role: profile?.role || 'customer',
                    identityVerified: Boolean(profile?.identity_verified),
                    licenceVerified: Boolean(profile?.licence_verified),
                    licenceNumber: profile?.licence_number || '',
                    blocked: Boolean(profile?.is_blocked),
                    loyaltyPoints: profile?.loyalty_points || 250,
                    referralCode: profile?.referral_code || 'ELITE-USER',
                    referralsCount: 0,
                    joinedAt: new Date().toISOString().slice(0, 10),
                    wishlist: []
                };
                state.customers.push(localProfile);
            }
            setSession(localProfile, remember);
            save();
            return localProfile;
        }

        // Demo Sandbox credential verification against registered salted SHA-256 hashes
        const cred = state.credentials.find((c) => c.email === cleanEmail);
        if (!cred) {
            throw new Error('Account not found in Demo Sandbox. Register first or use a Demo Sandbox Quick-Enter button.');
        }
        const candidateHash = await hashPassword(password, cred.salt);
        if (candidateHash !== cred.hash) {
            throw new Error('Invalid credentials.');
        }
        const user = state.customers.find((c) => c.id === cred.userId);
        if (!user) throw new Error('User profile missing.');
        if (user.blocked) throw new Error('This account is blocked. Contact Concierge Support.');
        if (requireAdmin && user.role !== 'admin') {
            throw new Error('Access denied: Admin role required.');
        }
        logAudit('LOGIN', user.id, `${user.role} signed in`);
        setSession(user, remember);
        save();
        return user;
    }

    function enterDemoSandbox(role = 'customer') {
        if (window.DriveElite.SupabaseAdapter.isLive()) {
            throw new Error('Demo Sandbox shortcuts are disabled while Supabase Production Mode is connected.');
        }
        const target = role === 'admin'
            ? state.customers.find((c) => c.id === 'usr-demo-admin')
            : state.customers.find((c) => c.id === 'usr-demo-customer');
        if (!target) throw new Error('Demo profile unavailable.');
        if (target.blocked) throw new Error('Demo profile is currently blocked.');
        logAudit('DEMO_SANDBOX_SESSION', target.id, `Entered ${role} sandbox`);
        setSession(target, true);
        save();
        return target;
    }

    async function resetDemoPassword(email, newPassword) {
        const cleanEmail = email.trim().toLowerCase();
        if (window.DriveElite.SupabaseAdapter.isLive()) {
            await window.DriveElite.SupabaseAdapter.resetPassword(cleanEmail);
            return 'Password reset instructions sent via Supabase Auth.';
        }
        const cred = state.credentials.find((c) => c.email === cleanEmail);
        if (!cred) {
            throw new Error('No registered user password found for that email in Demo Sandbox.');
        }
        if (!newPassword || newPassword.length < 6) {
            throw new Error('New password must be at least 6 characters.');
        }
        const salt = Math.random().toString(36).slice(2, 10);
        cred.salt = salt;
        cred.hash = await hashPassword(newPassword, salt);
        logAudit('PASSWORD_RESET', cred.userId, cleanEmail);
        save();
        return 'Password updated successfully. You may now sign in.';
    }

    // === BOOKING CONFLICT & PRICING ENGINE ===
    function hasBookingOverlap(vehicleId, pickupDt, returnDt, excludeBookingId = null) {
        const startA = new Date(pickupDt).getTime();
        const endA = new Date(returnDt).getTime();
        if (Number.isNaN(startA) || Number.isNaN(endA) || endA <= startA) return true;

        return state.bookings.some((b) => {
            if (b.vehicleId !== vehicleId) return false;
            if (excludeBookingId && b.id === excludeBookingId) return false;
            if (!['Pending', 'Approved', 'Confirmed', 'Active'].includes(b.status)) return false;
            const startB = new Date(b.pickupDt).getTime();
            const endB = new Date(b.returnDt).getTime();
            return startA < endB && endA > startB;
        });
    }

    function calculateDurationDays(pickupDt, returnDt) {
        const start = new Date(pickupDt).getTime();
        const end = new Date(returnDt).getTime();
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
        const hours = (end - start) / (1000 * 60 * 60);
        return Math.max(1, Math.ceil(hours / 24));
    }

    function calculateBookingQuote({ vehicleId, pickupDt, returnDt, couponCode = '', additionalCharges = 0, usePoints = false }) {
        const vehicle = state.vehicles.find((v) => v.id === vehicleId);
        if (!vehicle) return null;

        const days = calculateDurationDays(pickupDt, returnDt);
        if (days <= 0) return { valid: false, error: 'Return date & time must be after pickup date & time.' };

        // Tiered pricing: monthly (30d), weekly (7d), daily
        let remaining = days;
        const months = Math.floor(remaining / 30);
        remaining %= 30;
        const weeks = Math.floor(remaining / 7);
        remaining %= 7;

        const monthlySubtotal = months * (vehicle.monthlyPrice || vehicle.dailyPrice * 24);
        const weeklySubtotal = weeks * (vehicle.weeklyPrice || vehicle.dailyPrice * 6);
        const dailySubtotal = remaining * vehicle.dailyPrice;
        const basePrice = Number((monthlySubtotal + weeklySubtotal + dailySubtotal).toFixed(2));

        let discountAmount = 0;
        let appliedCoupon = null;
        if (couponCode && couponCode.trim()) {
            const codeUpper = couponCode.trim().toUpperCase();
            const c = state.coupons.find((cp) => cp.code === codeUpper && cp.active);
            if (c) {
                if (days < (c.minDays || 1)) {
                    appliedCoupon = { valid: false, reason: `Requires at least ${c.minDays} days.` };
                } else if (c.vehicleType && c.vehicleType !== vehicle.type) {
                    appliedCoupon = { valid: false, reason: `Valid only for ${c.vehicleType}s.` };
                } else {
                    discountAmount = Number(((basePrice * c.discountPercent) / 100).toFixed(2));
                    appliedCoupon = { valid: true, code: c.code, percent: c.discountPercent };
                }
            } else {
                appliedCoupon = { valid: false, reason: 'Invalid or expired promo code.' };
            }
        }

        const u = getCurrentUser();
        let pointsDiscount = 0;
        if (usePoints && u && u.loyaltyPoints >= 500) {
            pointsDiscount = Math.min(4250, Math.floor(u.loyaltyPoints / 100) * 425);
        }

        const extras = Number(additionalCharges) || 0;
        const taxableSubtotal = Math.max(0, basePrice + extras - discountAmount - pointsDiscount);
        const taxes = Number((taxableSubtotal * 0.1).toFixed(2)); // 10% Luxury Mobility Tax
        const securityDeposit = Number(vehicle.securityDeposit || 0);
        const totalAmount = Number((taxableSubtotal + taxes + securityDeposit).toFixed(2));

        return {
            valid: true,
            days,
            basePrice,
            extras,
            discountAmount,
            pointsDiscount,
            appliedCoupon,
            taxes,
            securityDeposit,
            totalAmount
        };
    }

    function createBooking(payload) {
        const u = getCurrentUser();
        if (!u) throw new Error('Please sign in to complete your booking.');
        if (u.blocked) throw new Error('Your account is currently suspended.');

        const vehicle = state.vehicles.find((v) => v.id === payload.vehicleId);
        if (!vehicle) throw new Error('Selected vehicle not found.');
        if (vehicle.availability === 'Maintenance') {
            throw new Error('This vehicle is currently under scheduled maintenance.');
        }

        if (hasBookingOverlap(vehicle.id, payload.pickupDt, payload.returnDt)) {
            throw new Error('Booking Conflict: This vehicle is already reserved for overlapping dates.');
        }

        const quote = calculateBookingQuote({
            vehicleId: vehicle.id,
            pickupDt: payload.pickupDt,
            returnDt: payload.returnDt,
            couponCode: payload.couponCode,
            additionalCharges: payload.additionalCharges,
            usePoints: payload.usePoints
        });
        if (!quote || !quote.valid) throw new Error(quote?.error || 'Invalid booking schedule.');

        const booking = {
            id: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
            userId: u.id,
            customerName: payload.customerName || u.name,
            customerEmail: payload.customerEmail || u.email,
            customerPhone: payload.customerPhone || u.phone,
            vehicleId: vehicle.id,
            vehicleName: vehicle.name,
            vehicleType: vehicle.type,
            pickupLocation: payload.pickupLocation,
            pickupDt: payload.pickupDt,
            returnDt: payload.returnDt,
            durationDays: quote.days,
            basePrice: quote.basePrice,
            additionalCharges: quote.extras,
            discountAmount: quote.discountAmount + quote.pointsDiscount,
            couponCode: quote.appliedCoupon?.valid ? quote.appliedCoupon.code : '',
            taxes: quote.taxes,
            securityDeposit: quote.securityDeposit,
            totalAmount: quote.totalAmount,
            status: 'Pending',
            paymentStatus: window.DriveElite.SupabaseAdapter.isLive() ? 'Authorized' : 'Demo Simulation Paid',
            documentRef: payload.documentRef || 'ID Verified',
            notes: payload.notes || '',
            extensionRequest: null,
            createdAt: new Date().toISOString().slice(0, 16)
        };

        if (quote.appliedCoupon?.valid) {
            const c = state.coupons.find((cp) => cp.code === quote.appliedCoupon.code);
            if (c) c.uses = (c.uses || 0) + 1;
        }

        u.loyaltyPoints = (u.loyaltyPoints || 0) + Math.round(quote.basePrice / 340) - (quote.pointsDiscount ? 500 : 0);
        if (payload.licenceNumber) u.licenceNumber = payload.licenceNumber;

        state.bookings.unshift(booking);
        state.notifications.unshift({
            id: generateId('NTF'),
            userId: u.id,
            title: `Booking Received: ${booking.id}`,
            message: `${vehicle.name} reserved from ${booking.pickupDt.replace('T', ' ')}. Pending Admin approval.`,
            read: false,
            createdAt: new Date().toISOString().slice(0, 16)
        });
        logAudit('CREATE_BOOKING', booking.id, `${vehicle.name} (${quote.days}d)`);
        save();
        return booking;
    }

    // === WISHLIST & COMPARE ===
    function toggleWishlist(vehicleId) {
        const u = getCurrentUser();
        if (!u) return { requiresAuth: true };
        u.wishlist = u.wishlist || [];
        const idx = u.wishlist.indexOf(vehicleId);
        let added = false;
        if (idx >= 0) u.wishlist.splice(idx, 1);
        else {
            u.wishlist.push(vehicleId);
            added = true;
        }
        save();
        return { added, count: u.wishlist.length };
    }

    function toggleCompare(vehicleId) {
        const idx = state.compareIds.indexOf(vehicleId);
        if (idx >= 0) {
            state.compareIds.splice(idx, 1);
            save();
            return { added: false, list: state.compareIds };
        }
        if (state.compareIds.length >= 3) {
            throw new Error('You can compare up to 3 vehicles at once.');
        }
        state.compareIds.push(vehicleId);
        save();
        return { added: true, list: state.compareIds };
    }

    function clearCompare() {
        state.compareIds = [];
        save();
    }

    // === ADMIN OPERATIONS (RBAC ENFORCED) ===
    function assertAdmin() {
        if (!isAdmin()) throw new Error('Unauthorized: Admin access required.');
    }

    function upsertVehicle(vehicleData) {
        assertAdmin();
        const idx = state.vehicles.findIndex((v) => v.id === vehicleData.id);
        if (idx >= 0) {
            state.vehicles[idx] = { ...state.vehicles[idx], ...vehicleData };
            logAudit('UPDATE_VEHICLE', vehicleData.id, vehicleData.name);
        } else {
            const newId = vehicleData.id || generateId(vehicleData.type === 'bike' ? 'bike' : 'car');
            state.vehicles.unshift({ ...vehicleData, id: newId, rating: vehicleData.rating || 4.9, popularity: vehicleData.popularity || 85 });
            logAudit('ADD_VEHICLE', newId, vehicleData.name);
        }
        save();
    }

    function deleteVehicle(vehicleId) {
        assertAdmin();
        const target = state.vehicles.find((v) => v.id === vehicleId);
        state.vehicles = state.vehicles.filter((v) => v.id !== vehicleId);
        state.compareIds = state.compareIds.filter((id) => id !== vehicleId);
        logAudit('DELETE_VEHICLE', vehicleId, target?.name || vehicleId);
        save();
    }

    function setVehicleStatus(vehicleId, availability) {
        assertAdmin();
        const v = state.vehicles.find((x) => x.id === vehicleId);
        if (!v) throw new Error('Vehicle not found.');
        v.availability = availability;
        logAudit('VEHICLE_STATUS', vehicleId, availability);
        save();
    }

    function toggleVehicleFeatured(vehicleId) {
        assertAdmin();
        const v = state.vehicles.find((x) => x.id === vehicleId);
        if (!v) throw new Error('Vehicle not found.');
        v.featured = !v.featured;
        logAudit('TOGGLE_FEATURED', vehicleId, String(v.featured));
        save();
    }

    function updateBookingStatus(bookingId, newStatus, extra = {}) {
        const b = state.bookings.find((x) => x.id === bookingId);
        if (!b) throw new Error('Booking not found.');

        const u = getCurrentUser();
        const allowUserCancel = u && u.id === b.userId && newStatus === 'Cancelled' && ['Pending', 'Approved'].includes(b.status);
        if (!allowUserCancel) assertAdmin();

        if (['Approved', 'Confirmed', 'Active'].includes(newStatus)) {
            if (hasBookingOverlap(b.vehicleId, b.pickupDt, b.returnDt, b.id)) {
                throw new Error('Cannot confirm/activate: overlaps another active booking.');
            }
        }

        b.status = newStatus;
        Object.assign(b, extra);

        const vehicle = state.vehicles.find((v) => v.id === b.vehicleId);
        if (vehicle) {
            if (newStatus === 'Active') vehicle.availability = 'Rented';
            else if (['Completed', 'Cancelled', 'Rejected'].includes(newStatus)) vehicle.availability = 'Available';
        }

        state.notifications.unshift({
            id: generateId('NTF'),
            userId: b.userId,
            title: `Booking ${b.id} — ${newStatus}`,
            message: `Your reservation for ${b.vehicleName} is now ${newStatus}.`,
            read: false,
            createdAt: new Date().toISOString().slice(0, 16)
        });
        logAudit(`BOOKING_${newStatus.toUpperCase()}`, b.id, b.vehicleName);
        save();
    }

    function requestBookingExtension(bookingId, newReturnDt) {
        const u = getCurrentUser();
        if (!u) throw new Error('Sign in required.');
        const b = state.bookings.find((x) => x.id === bookingId && x.userId === u.id);
        if (!b) throw new Error('Booking not found.');
        if (new Date(newReturnDt) <= new Date(b.returnDt)) {
            throw new Error('Extended return time must be later than current return time.');
        }
        if (hasBookingOverlap(b.vehicleId, b.pickupDt, newReturnDt, b.id)) {
            throw new Error('Extension unavailable: another guest has reserved this vehicle immediately after.');
        }
        b.extensionRequest = { requestedReturnDt: newReturnDt, status: 'Pending' };
        logAudit('EXTENSION_REQUEST', b.id, newReturnDt);
        save();
    }

    function resolveExtension(bookingId, approve) {
        assertAdmin();
        const b = state.bookings.find((x) => x.id === bookingId);
        if (!b || !b.extensionRequest) throw new Error('No pending extension request.');
        if (approve) {
            const nextReturn = b.extensionRequest.requestedReturnDt;
            if (hasBookingOverlap(b.vehicleId, b.pickupDt, nextReturn, b.id)) {
                throw new Error('Cannot approve: overlaps another booking.');
            }
            const oldDays = b.durationDays;
            const quote = calculateBookingQuote({
                vehicleId: b.vehicleId,
                pickupDt: b.pickupDt,
                returnDt: nextReturn,
                couponCode: b.couponCode,
                additionalCharges: b.additionalCharges
            });
            b.returnDt = nextReturn;
            b.durationDays = quote.days;
            b.basePrice = quote.basePrice;
            b.taxes = quote.taxes;
            b.totalAmount = quote.totalAmount;
            b.extensionRequest.status = 'Approved';
            logAudit('APPROVE_EXTENSION', b.id, `${oldDays}d -> ${quote.days}d`);
        } else {
            b.extensionRequest.status = 'Rejected';
            logAudit('REJECT_EXTENSION', b.id, 'Declined by admin');
        }
        save();
    }

    // === EXPORTS (CSV & PRINTABLE PDF INVOICE/REPORT) ===
    function downloadCSV(filename, headers, rows) {
        const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
        const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    // Initialize immediately
    load();

    return {
        getState,
        save,
        subscribe,
        generateId,
        getCurrentUser,
        getSession,
        isAdmin,
        registerUser,
        loginUser,
        enterDemoSandbox,
        resetDemoPassword,
        logout,
        hasBookingOverlap,
        calculateDurationDays,
        calculateBookingQuote,
        createBooking,
        toggleWishlist,
        toggleCompare,
        clearCompare,
        upsertVehicle,
        deleteVehicle,
        setVehicleStatus,
        toggleVehicleFeatured,
        updateBookingStatus,
        requestBookingExtension,
        resolveExtension,
        logAudit,
        downloadCSV
    };
})();
