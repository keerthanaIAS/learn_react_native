
import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';
import { router } from 'expo-router';

import {
  createPaymentOrder,
  verifyPayment,
} from '../../services/payment-service';

export default function PaymentScreen() {
  const [loading, setLoading] = useState(false);

  const handlePayment = async () => {
    try {
      setLoading(true);

      // 1. Create order through our backend.
      const order = await createPaymentOrder();

      // 2. Open Razorpay native checkout.
      const paymentResponse = await RazorpayCheckout.open({
        key: order.keyId,
        amount: Number(order.amount),
        currency: order.currency,
        name: 'Student Management',
        description: 'Test payment',
        order_id: order.orderId,
        prefill: {
          email: 'test@example.com',
          contact: '9876543210',
          name: 'Test User',
        },
        theme: {
          color: '#208AEF',
        },
      });

      console.log('[Razorpay] Checkout response:', paymentResponse);

      // 3. Verify payment on our backend.
      const verification = await verifyPayment({
        razorpay_order_id: paymentResponse.razorpay_order_id,
        razorpay_payment_id: paymentResponse.razorpay_payment_id,
        razorpay_signature: paymentResponse.razorpay_signature,
      });

      // 4. Navigate based on server-confirmed status.
      if (
        verification.verified &&
        verification.status === 'captured'
      ) {
        router.replace({
          pathname: '/payment/success',
          params: {
            paymentId: paymentResponse.razorpay_payment_id,
          },
        } as never);
      } else {
        router.replace('/payment/pending' as never);
      }

    } catch (error: any) {
      console.log('[Payment] Error:', error);
      console.log('[Payment] Response status:', error?.response?.status);
      console.log('[Payment] Response data:', error?.response?.data);
      console.log('[Payment] Request URL:', error?.config?.url);

      // Checkout cancellation/failure or verification error.
      Alert.alert(
        'Payment not completed',
        error?.description || error?.message ||
        'Payment could not be completed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Razorpay Payment Demo</Text>

      <Text style={styles.amount}>₹500</Text>

      <Pressable
        style={[styles.button, loading && styles.disabled]}
        onPress={handlePayment}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Pay Now</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  amount: {
    fontSize: 32,
    fontWeight: 'bold',
    marginVertical: 24,
  },
  button: {
    backgroundColor: '#208AEF',
    paddingVertical: 15,
    paddingHorizontal: 50,
    borderRadius: 8,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
