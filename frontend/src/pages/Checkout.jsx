import { useState, useContext, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { clearCart } from '../redux/cartSlice';
import { evaluatePromo } from '../utils/promo';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const Checkout = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const cartItems = useSelector((state) => state?.cart?.cartItems || []);
  const promoCode = useSelector((state) => state?.cart?.promoCode || null);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [address, setAddress] = useState({
    fullName: '', street: '', city: '', postalCode: '', country: ''
  });
  const [loading, setLoading] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  useEffect(() => {
    if (!user) {
      showToast('Please login or signup to proceed to checkout.', 'warning');
      navigate('/login');
    }
  }, [user, navigate, showToast]);

  if (!user) return null;

  const subtotal = cartItems.reduce(
    (acc, item) => acc + (Number(item.price) || 0) * (Number(item.qty) || 1),
    0
  );
  const promoResult = promoCode ? evaluatePromo(promoCode, subtotal) : { valid: false, discountAmount: 0, finalTotal: subtotal };
  const totalPrice = promoResult.valid ? promoResult.finalTotal : subtotal;

  const handlePayment = async () => {
    setLoading(true);
    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        showToast('Razorpay SDK failed to load. Please check your internet connection.', 'error');
        setLoading(false);
        return;
      }

      // Send item IDs and quantities so the server securely calculates real pricing and checks stock
      const orderRes = await fetch('/api/payment/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({
          items: cartItems.map((item) => ({
            productId: item._id || item.productId,
            qty: Number(item.qty) || 1
          })),
          promoCode: promoResult.valid ? promoCode : undefined
        })
      });

      const orderData = await orderRes.json();

      if (!orderRes.ok) {
        showToast(orderData.message || 'Payment initialization failed on server.', 'error');
        setLoading(false);
        return;
      }

      const options = {
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'ShopNext',
        description: 'Order Payment',
        order_id: orderData.id,
        handler: async function (response) {
          try {
            // Secure order placement with cryptographic signature and payment ID
            const saveOrderRes = await fetch('/api/orders', {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                Authorization: `Bearer ${user.token}`
              },
              body: JSON.stringify({
                items: cartItems.map((item) => ({
                  productId: item._id || item.productId,
                  qty: Number(item.qty) || 1
                })),
                promoCode: promoResult.valid ? promoCode : undefined,
                address,
                paymentId: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature
              })
            });

            const savedOrderData = await saveOrderRes.json();

            if (saveOrderRes.ok) {
              dispatch(clearCart());
              navigate('/ordersuccess', {
                state: {
                  orderId: savedOrderData?._id,
                  amount: typeof savedOrderData?.totalAmount === 'number' ? savedOrderData.totalAmount : totalPrice,
                  date: savedOrderData?.createdAt || new Date().toISOString(),
                  cardHolder: address.fullName || user?.name || 'ShopNext Customer',
                  barcodeValue: savedOrderData?.paymentId || savedOrderData?._id,
                },
              });
            } else {
              showToast(savedOrderData.message || 'Order confirmation failed. Please contact support.', 'error');
            }
          } catch (err) {
            console.error('Order Save Error:', err);
            showToast('Error processing order confirmation.', 'error');
          } finally {
            setLoading(false);
          }
        },
        prefill: {
          name: user ? user.name : '',
          email: user ? user.email : '',
          contact: ''
        },
        theme: {
          color: '#f97316'
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          }
        }
      };

      const rzp1 = new window.Razorpay(options);
      rzp1.on('payment.failed', function (resp) {
        showToast('Payment failed: ' + (resp?.error?.description || 'Transaction unsuccessful'), 'error');
        setLoading(false);
      });
      rzp1.open();
    } catch (error) {
      console.error(error);
      showToast('Error initiating checkout: ' + error.message, 'error');
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!user) {
      showToast("Please login first to complete your purchase", "warning");
      navigate('/login');
      return;
    }
    if (cartItems.length === 0) {
      showToast("Your cart is empty!", "warning");
      navigate('/shop');
      return;
    }
    setShowReviewModal(true);
  };

  const handleConfirmPay = () => {
    setShowReviewModal(false);
    handlePayment();
  };

  return (
    <div className="checkout-container">
      <h2>Checkout</h2>
      <div className="checkout-content">
        <form onSubmit={handleSubmit} className="checkout-form">
          <h3>Shipping Address</h3>
          <input
            type="text"
            placeholder="Full Name"
            required
            value={address.fullName}
            onChange={(e) => setAddress({...address, fullName: e.target.value})}
          />
          <input
            type="text"
            placeholder="Street Address"
            required
            value={address.street}
            onChange={(e) => setAddress({...address, street: e.target.value})}
          />
          <input
            type="text"
            placeholder="City"
            required
            value={address.city}
            onChange={(e) => setAddress({...address, city: e.target.value})}
          />
          <input
            type="text"
            placeholder="Postal Code"
            required
            value={address.postalCode}
            onChange={(e) => setAddress({...address, postalCode: e.target.value})}
          />
          <input
            type="text"
            placeholder="Country"
            required
            value={address.country}
            onChange={(e) => setAddress({...address, country: e.target.value})}
          />
          <div className="checkout-summary">
            {promoResult.valid && (
              <p className="text-sm text-[#059669] font-medium mb-1">
                Subtotal: ₹{subtotal.toFixed(2)} · Promo ({promoCode}): -₹{promoResult.discountAmount.toFixed(2)}
              </p>
            )}
            <h4>Total Payable: ₹{totalPrice.toFixed(2)}</h4>
            <button type="submit" className="btn" disabled={loading}>
              {loading ? 'Processing Payment...' : 'Proceed'}
            </button>
            <div className="mt-4 text-right">
              <p className="text-xs text-[#6b7280] leading-relaxed">
                By placing your order, you agree to ShopNext&apos;s{' '}
                <Link to="/return" className="text-[#ea580c] underline hover:text-[#c2410c]">
                  Return Policy
                </Link>{' '}
                and{' '}
                <Link to="/disclaimer" className="text-[#ea580c] underline hover:text-[#c2410c]">
                  Disclaimer
                </Link>.
              </p>
            </div>
          </div>
        </form>
      </div>

      {/* Order Review Popup Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-2xl text-[#111827]">
            <h3 className="text-xl font-bold text-[#111827] mb-4">Review Your Order</h3>

            {/* Cart Products List */}
            <div className="max-h-60 overflow-y-auto divide-y divide-[#e5e7eb] border-y border-[#e5e7eb] py-1">
              {cartItems.map((item) => {
                const itemId = item._id || item.productId;
                const itemQty = Number(item.qty) || 1;
                const lineTotal = (Number(item.price) || 0) * itemQty;
                return (
                  <div key={itemId} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="size-12 rounded-lg object-contain bg-[#f9fafb] border border-[#e5e7eb] p-1 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111827] truncate">{item.name}</p>
                        <p className="text-xs text-[#6b7280]">
                          Qty: {itemQty}
                          {item.size ? ` · Size: ${item.size}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#111827] shrink-0">
                      ₹{lineTotal.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bill Breakdown */}
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#4b5563]">
                <span>Subtotal</span>
                <span className="font-medium text-[#111827]">₹{subtotal.toFixed(2)}</span>
              </div>
              {promoResult.valid && (
                <div className="flex items-center justify-between text-[#059669]">
                  <span>Discount ({promoCode})</span>
                  <span className="font-semibold">- ₹{promoResult.discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-[#e5e7eb] pt-2.5 text-base font-bold text-[#111827]">
                <span>Final Amount to Pay</span>
                <span className="text-lg text-[#ea580c]">₹{totalPrice.toFixed(2)}</span>
              </div>
            </div>

            {/* Actions: Go Back (left) & Pay Now (right) */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="flex-1 rounded-lg border border-[#d1d5db] bg-white px-4 py-3 text-sm font-semibold text-[#111827] hover:bg-[#f9fafb] transition-colors cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleConfirmPay}
                disabled={loading}
                className="btn flex-1 py-3 text-sm"
              >
                {loading ? 'Processing...' : 'Pay Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Checkout;
