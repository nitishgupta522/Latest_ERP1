// i18n: minimal runtime translations
(function() {
    const STORAGE_KEY = 'lang';
    const DEFAULT_LANG = 'en';
    const dictionaries = {
        en: {
            login_title: 'Login to CampusConnect',
            get_started: 'Get Started',
            watch_demo: 'Watch Demo'
        },
        hi: {
            login_title: 'कैंपसकनेक्ट में लॉगिन करें',
            get_started: 'शुरू करें',
            watch_demo: 'डेमो देखें'
        }
    };

    const api = {
        t(key) { const lang = this.getLang(); return (dictionaries[lang] && dictionaries[lang][key]) || (dictionaries[DEFAULT_LANG][key]) || key; },
        getLang() { return localStorage.getItem(STORAGE_KEY) || DEFAULT_LANG; },
        setLang(lang) { localStorage.setItem(STORAGE_KEY, lang); this.apply(); },
        apply() {
            document.querySelectorAll('[data-i18n]').forEach(node => {
                const key = node.getAttribute('data-i18n');
                node.textContent = api.t(key);
            });
        }
    };

    window.I18n = api;
    document.addEventListener('DOMContentLoaded', () => api.apply());
})();


