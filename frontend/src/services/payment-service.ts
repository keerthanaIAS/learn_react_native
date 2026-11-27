
import api from './api';

export const createPaymentOrder = async () => {
    try {
        console.log('[createPaymentOrder] Requesting payment order');

        const response = await api.post('/create-payment-order');

        console.log('[createPaymentOrder] Response:', response.data);

        return response.data;
    } catch (error) {
        console.log('[createPaymentOrder] Error:', error);
        throw error;
    }
};

export const verifyPayment = async (paymentData: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}) => {
    const response = await api.post('/verify-payment', paymentData);
    console.log('[verifyPayment] response:', response.data);
    return response.data;
};
