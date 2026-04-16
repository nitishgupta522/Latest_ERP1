// Payments: gateway abstraction (stubs for UPI/Cards)
(function() {
    const Payments = {
        async createOrder({ amount, currency = 'INR', metadata = {} }) {
            // In production, call backend to create order with gateway
            const id = 'ord_' + Math.random().toString(36).slice(2, 10);
            return { id, amount, currency, metadata, status: 'created' };
        },
        async capture({ orderId, method = 'upi', providerRef = null }) {
            // In production, verify via webhook and capture server-side
            return { orderId, status: 'captured', method, providerRef };
        },
        async refund({ orderId, amount }) {
            return { orderId, amount, status: 'refunded' };
        }
    };

    window.Payments = Payments;
})();


