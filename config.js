// Config: environment-safe access and app constants
(function() {
    const DEFAULTS = {
        appName: 'CampusConnect',
        env: 'production',
        version: '1.0.0',
        features: {
            enablePWA: true,
            enableAudit: true,
            enableRBAC: true,
            enableI18n: true,
            enablePayments: false
        }
    };

    const publicConfig = Object.assign({}, DEFAULTS, window.__APP_CONFIG__ || {});

    const Config = {
        get(keyPath, fallback) {
            try {
                const keys = keyPath.split('.');
                let node = publicConfig;
                for (const k of keys) node = node[k];
                return node === undefined ? fallback : node;
            } catch (_) { return fallback; }
        },
        all() { return JSON.parse(JSON.stringify(publicConfig)); }
    };

    window.AppConfig = Config;
})();


