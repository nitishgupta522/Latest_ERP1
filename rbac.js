// RBAC/ABAC: role permissions and simple policies
(function() {
    const POLICIES = {
        admin: ['*'],
        faculty: ['assignments:*', 'attendance:*', 'results:read', 'profile:edit'],
        student: ['assignments:read', 'attendance:read', 'fees:read', 'profile:edit'],
        parent: ['student.performance:read', 'fees:read']
    };

    function isAllowed(role, action) {
        const list = POLICIES[role] || [];
        if (list.includes('*')) return true;
        if (list.includes(action)) return true;
        const [res, act] = action.split(':');
        return list.includes(res + ':*');
    }

    const RBAC = {
        can(role, action) { return isAllowed(role, action); },
        guard(role, action, onDeny) { if (!isAllowed(role, action)) { if (onDeny) onDeny(); return false; } return true; },
        getPolicies() { return JSON.parse(JSON.stringify(POLICIES)); }
    };

    window.RBAC = RBAC;
})();


