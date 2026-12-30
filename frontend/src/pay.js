import PaystackPop from '@paystack/inline-js';
import { startPayment, verifyPayment } from './api';

// Resolves to { paid, reference, pickupCode }, or { paid: false, cancelled: true } if the popup is closed.
export async function payForOrder(order) {
  const { reference, accessCode } = await startPayment(order);

  return new Promise((resolve, reject) => {
    new PaystackPop().resumeTransaction(accessCode, {
      // The server confirms with Paystack. The popup's word alone is not proof.
      onSuccess: () => verifyPayment(reference).then(result => resolve({ reference, ...result }), reject),
      onCancel: () => resolve({ paid: false, cancelled: true, reference }),
      onError: error => reject(new Error(error.message || 'Could not open the payment window'))
    });
  });
}
