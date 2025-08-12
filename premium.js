(() => {
  const planId = 'YOUR_PAYPAL_PLAN_ID'; // replace after you share it
  const statusEl = document.getElementById('status');

  function setPremium(subId){
    localStorage.setItem('premium','1');
    if(subId) localStorage.setItem('paypalSubscriptionId', subId);
    statusEl.textContent = 'Premium unlocked on this device.';
    setTimeout(()=>location.href='index.html', 500);
  }

  // PayPal buttons
  if (window.paypal && paypal.Buttons) {
    try{
      paypal.Buttons({
        style: { label: 'subscribe' },
        createSubscription: function(data, actions) {
          return actions.subscription.create({ plan_id: planId });
        },
        onApprove: function(data, actions) {
          setPremium(data.subscriptionID);
        },
        onError: function(err){
          statusEl.textContent = 'Payment error. Please try again.';
        }
      }).render('#paypal-button-container');
    }catch(e){
      statusEl.textContent = 'Could not load PayPal buttons.';
    }
  } else {
    statusEl.textContent = 'Loading PayPal...';
  }

  // Restore flow (manual)
  document.getElementById('restoreBtn').addEventListener('click', () => {
    const id = document.getElementById('restoreId').value.trim();
    if(!id){ alert('Enter your PayPal Subscription ID.'); return; }
    setPremium(id);
  });
})();