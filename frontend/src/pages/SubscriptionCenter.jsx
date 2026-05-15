import { useState, useEffect } from 'react';
import { CreditCard, CheckCircle, AlertCircle, Clock, Zap, Loader2, History, Download } from 'lucide-react';
import { Card, Button, Badge } from '../components/ui';
import { formatDateTime } from '../lib/utils';
import { api } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function SubscriptionCenter() {
  const { user } = useAuth();
  const [statusData, setStatusData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchData();
    loadRazorpayScript();
  }, []);

  const fetchData = async () => {
    try {
      const [statusRes, historyRes] = await Promise.all([
        api.get('/api/subscription/status'),
        api.get('/api/payment/history')
      ]);
      
      if (statusRes.success) setStatusData(statusRes.subscription);
      if (historyRes.success) setTransactions(historyRes.transactions);
    } catch (err) {
      console.error('Failed to fetch subscription data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (planType) => {
    setProcessing(true);

    const isScriptLoaded = await loadRazorpayScript();
    if (!isScriptLoaded) {
      alert("Failed to load Razorpay SDK. Please check your connection.");
      setProcessing(false);
      return;
    }

    try {
      // 1. Create order
      const orderRes = await api.post('/api/payment/create-order', { plan: planType });
      
      if (!orderRes.success) {
        throw new Error(orderRes.error || 'Failed to create order');
      }

      // 2. Open Razorpay Checkout
      const options = {
        key: orderRes.keyId,
        amount: orderRes.amount,
        currency: orderRes.currency,
        name: "BuildTrack AI",
        description: `${planType.toUpperCase()} Plan Subscription`,
        order_id: orderRes.orderId,
        handler: async function (response) {
          // 3. Verify payment on backend
          try {
            const verifyRes = await api.post('/api/payment/verify', {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyRes.success) {
              alert(verifyRes.message);
              fetchData();
            } else {
              alert(verifyRes.error || "Payment verification failed.");
            }
          } catch (verifyErr) {
            alert(verifyErr.error || verifyErr.message || "Payment verification failed.");
          }
        },
        prefill: {
          name: user?.name || '',
          contact: user?.phone || '',
        },
        theme: {
          color: "#f97316" // Orange-500
        }
      };

      const rzp = new window.Razorpay(options);
      
      rzp.on('payment.failed', function (response) {
        alert(`Payment Failed: ${response.error.description}`);
      });

      rzp.open();

    } catch (err) {
      alert(err.error || err.message || 'An error occurred during payment.');
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!window.confirm("Are you sure you want to cancel your subscription? You will lose premium access immediately.")) {
      return;
    }

    setProcessing(true);
    try {
      const res = await api.post('/api/subscription/cancel');
      if (res.success) {
        alert('Subscription successfully cancelled.');
        fetchData();
      } else {
        alert(res.error || 'Failed to cancel subscription.');
      }
    } catch (err) {
      alert(err.error || err.message || 'An error occurred while cancelling.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <Loader2 className="w-10 h-10 animate-spin text-orange-400" />
      </div>
    );
  }

  if (!statusData) {
    return (
      <div className="p-6">
        <Card className="text-center py-10">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-gray-900">Unable to load subscription data</h2>
        </Card>
      </div>
    );
  }

  const { subscriptionStatus, subscriptionPlan, trialStartDate, trialEndDate, daysRemaining, uploadAccess } = statusData;

  const getStatusBadge = () => {
    switch (subscriptionStatus) {
      case 'active': return <Badge status="active">Active Subscription</Badge>;
      case 'trialing': return <Badge status="delivered">Free Trial ({daysRemaining} days left)</Badge>;
      case 'expired': return <Badge status="inactive">Expired</Badge>;
      default: return <Badge>{subscriptionStatus}</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Subscription Center</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your billing, plans, and access limits securely.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        
        {/* Left Col: Current Plan & History */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Current Plan Card */}
          <Card className="border-l-4 border-l-orange-500">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  {subscriptionPlan === 'free' ? 'Basic Plan' : `${subscriptionPlan.toUpperCase()} Plan`}
                  {getStatusBadge()}
                </h2>
                <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                  <Clock className="w-4 h-4" /> 
                  {subscriptionStatus === 'trialing' ? `Trial started: ${formatDateTime(trialStartDate)}` : 'Active Billing'}
                </p>
              </div>
              {uploadAccess ? (
                <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" /> Uploads Enabled
                </div>
              ) : (
                <div className="bg-red-50 text-red-600 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Uploads Disabled
                </div>
              )}
            </div>

            <div className="mt-6 p-4 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Account Holder</p>
                <p className="text-sm font-medium text-gray-900 mt-1">{user?.name || user?.phone}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">
                  {subscriptionStatus === 'trialing' ? 'Trial Ends' : 'Billing Renews'}
                </p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {statusData.subscriptionEndDate ? formatDateTime(statusData.subscriptionEndDate) : (trialEndDate ? formatDateTime(trialEndDate) : 'N/A')}
                </p>
              </div>
            </div>

            {/* Cancel Subscription Button */}
            {(subscriptionStatus === 'active' || subscriptionStatus === 'trialing') && (
              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">
                <Button 
                  variant="ghost" 
                  className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={handleCancelSubscription}
                  disabled={processing}
                >
                  Cancel Subscription
                </Button>
              </div>
            )}
          </Card>

          {/* Billing History */}
          <Card className="p-0 overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <History className="w-5 h-5 text-gray-400" /> Billing History
              </h3>
            </div>
            
            {transactions.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-gray-500 text-sm">No transaction history found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50/50 text-xs text-gray-500 uppercase">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Date</th>
                      <th className="px-5 py-3 font-semibold">Plan</th>
                      <th className="px-5 py-3 font-semibold">Amount</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {transactions.map((tx) => (
                      <tr key={tx._id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3 text-gray-600">{formatDateTime(tx.createdAt)}</td>
                        <td className="px-5 py-3 font-medium capitalize">{tx.plan}</td>
                        <td className="px-5 py-3 text-gray-900 font-mono">₹{tx.amount}</td>
                        <td className="px-5 py-3">
                          <Badge status={tx.status === 'successful' ? 'active' : (tx.status === 'failed' ? 'inactive' : 'pending')}>
                            {tx.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button className="text-gray-400 hover:text-orange-500 transition-colors">
                            <Download className="w-4 h-4 inline-block" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Right Col: Plans */}
        <div className="space-y-6">
          <Card className="bg-gradient-to-br from-gray-900 to-gray-800 text-white border-none relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <Zap className="w-32 h-32" />
            </div>
            <div className="relative z-10">
              <h3 className="text-xl font-bold flex items-center gap-2 mb-1">
                <CreditCard className="w-5 h-5 text-orange-400" /> Premium Plan
              </h3>
              <div className="mb-6">
                <span className="text-3xl font-black">₹2,999</span>
                <span className="text-gray-400 text-sm"> / month</span>
              </div>
              
              <ul className="space-y-3 mb-8 text-sm text-gray-300">
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-orange-400" /> Unlimited AI Site Reports</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-orange-400" /> Full WhatsApp Broadcasting</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-orange-400" /> Permanent Data Retention</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-orange-400" /> Priority Support</li>
              </ul>
              
              <Button 
                className="w-full bg-orange-500 hover:bg-orange-600 border-none text-white shadow-lg shadow-orange-500/30 font-bold py-3" 
                onClick={() => handlePayment('premium')}
                loading={processing}
                disabled={processing || (subscriptionPlan === 'premium' && subscriptionStatus === 'active')}
              >
                {subscriptionPlan === 'premium' && subscriptionStatus === 'active' ? 'Current Plan' : 'Upgrade to Premium'}
              </Button>
            </div>
          </Card>

          <Card className="border border-gray-200">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-1 text-gray-900">
               Enterprise Plan
            </h3>
            <div className="mb-4">
              <span className="text-2xl font-black text-gray-900">₹9,999</span>
              <span className="text-gray-500 text-sm"> / month</span>
            </div>
            
            <ul className="space-y-2 mb-6 text-sm text-gray-600">
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-gray-400" /> Everything in Premium</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-gray-400" /> Custom AI Fine-tuning</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-gray-400" /> Dedicated Account Manager</li>
            </ul>
            
            <Button 
              variant="secondary"
              className="w-full" 
              onClick={() => handlePayment('enterprise')}
              loading={processing}
              disabled={processing || (subscriptionPlan === 'enterprise' && subscriptionStatus === 'active')}
            >
              {subscriptionPlan === 'enterprise' && subscriptionStatus === 'active' ? 'Current Plan' : 'Select Enterprise'}
            </Button>
          </Card>
        </div>

      </div>
    </div>
  );
}
