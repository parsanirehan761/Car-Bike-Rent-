/* ==========================================================================
   DRIVE ELITE — Production Supabase Adapter (Zero Hardcoded Secrets)
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.SupabaseAdapter = (function () {
    const CONFIG_KEY = 'de_supabase_config';
    let client = null;

    function getConfig() {
        try {
            const raw = localStorage.getItem(CONFIG_KEY);
            return raw ? JSON.parse(raw) : { url: '', anonKey: '', enabled: false };
        } catch {
            return { url: '', anonKey: '', enabled: false };
        }
    }

    function init() {
        const cfg = getConfig();
        if (cfg.enabled && cfg.url && cfg.anonKey && window.supabase && typeof window.supabase.createClient === 'function') {
            try {
                client = window.supabase.createClient(cfg.url.trim(), cfg.anonKey.trim());
                return true;
            } catch (err) {
                console.warn('Supabase init failed, falling back to Demo Sandbox:', err.message);
                client = null;
                return false;
            }
        }
        client = null;
        return false;
    }

    function configure(url, anonKey) {
        const cleanUrl = (url || '').trim();
        const cleanKey = (anonKey || '').trim();
        const enabled = Boolean(cleanUrl && cleanKey);
        localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey, enabled }));
        return init();
    }

    function disconnect() {
        localStorage.removeItem(CONFIG_KEY);
        client = null;
    }

    function isLive() {
        return Boolean(client);
    }

    function getClient() {
        return client;
    }

    async function signIn(email, password) {
        if (!client) throw new Error('Supabase is not connected.');
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const { data: profile } = await client
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .maybeSingle();
        return { user: data.user, profile };
    }

    async function signUp(email, password, fullName, phone) {
        if (!client) throw new Error('Supabase is not connected.');
        const { data, error } = await client.auth.signUp({
            email,
            password,
            options: { data: { full_name: fullName, phone } }
        });
        if (error) throw error;
        return data;
    }

    async function resetPassword(email) {
        if (!client) throw new Error('Supabase is not connected.');
        const { error } = await client.auth.resetPasswordForEmail(email);
        if (error) throw error;
        return true;
    }

    async function signOut() {
        if (!client) return;
        await client.auth.signOut();
    }

    init();

    return {
        getConfig,
        configure,
        disconnect,
        isLive,
        getClient,
        signIn,
        signUp,
        resetPassword,
        signOut
    };
})();
