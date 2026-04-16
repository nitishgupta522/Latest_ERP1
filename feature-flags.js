// Feature Flags: simple remote-config compatible toggles
(function() {
    const LOCAL_STORAGE_KEY = 'featureFlags';

    const defaults = Object.assign({
        auditTrail: true,
        rbac: true,
        payments: false,
        i18n: true,
        pwa: true
    }, (window.AppConfig && window.AppConfig.get('features')) || {});

    const load = () => {
        try { return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY)) || {}; } catch (_) { return {}; }
    };

    const persisted = load();
    const flags = Object.assign({}, defaults, persisted);

    const api = {
        isEnabled(flag) { return !!flags[flag]; },
        getAll() { return Object.assign({}, flags); },
        set(flag, value) { flags[flag] = !!value; localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(flags)); },
        merge(newFlags) { Object.assign(flags, newFlags || {}); localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(flags)); }
    };

    window.FeatureFlags = api;
})();


