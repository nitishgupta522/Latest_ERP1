// Audit Log: buffered client-side trail with export hooks
(function() {
    const STORAGE_KEY = 'auditLogBuffer';
    const MAX_ENTRIES = 500;

    function nowIso() { return new Date().toISOString(); }

    function load() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch (_) { return []; } }
    function save(entries) { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES))); }

    const Audit = {
        record(event) {
            if (!window.FeatureFlags?.isEnabled('auditTrail')) return;
            const entry = Object.assign({ ts: nowIso(), user: (window.currentUser?.id || null) }, event || {});
            const buf = load();
            buf.push(entry);
            save(buf);
        },
        list() { return load(); },
        clear() { localStorage.removeItem(STORAGE_KEY); },
        exportCSV(filename = 'audit-log.csv') {
            const data = load();
            if (!data.length) return;
            const headers = Object.keys(data[0]);
            const csv = [headers.join(','), ...data.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
        }
    };

    window.AuditLog = Audit;
})();


