// Validators: simple schema checks for forms and data
(function() {
    function required(value) { return value !== undefined && value !== null && String(value).trim() !== ''; }
    function email(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value)); }
    function minLength(value, n) { return String(value || '').length >= n; }

    function validate(schema, data) {
        const errors = {};
        Object.keys(schema).forEach((field) => {
            const rules = schema[field];
            const val = data[field];
            for (const rule of rules) {
                const [type, arg, message] = rule;
                let ok = true;
                if (type === 'required') ok = required(val);
                else if (type === 'email') ok = email(val);
                else if (type === 'minLength') ok = minLength(val, arg);
                if (!ok) { errors[field] = message || `${field} invalid`; break; }
            }
        });
        return { valid: Object.keys(errors).length === 0, errors };
    }

    const Schemas = {
        login: {
            username: [['required', null, 'Email/username required']],
            roleIdentifier: [['required', null, 'Role ID required']],
            password: [['required', null, 'Password required'], ['minLength', 6, 'Min 6 characters']]
        }
    };

    window.Validators = { validate, Schemas };
})();


