/**
 * Chathura Printers — Future Payment Gateway Adapter
 * --------------------------------------------------------------------------
 * This static site is hosted on Vercel, which supports serverless functions
 * inside an `/api` folder whenever you are ready to accept online payments.
 *
 * Supported Sri Lankan & International options when enabling:
 *   - PayHere (recommended for Sri Lanka: LKR Visa, MasterCard, Frimi, Genie)
 *   - WebXPay / Genie Business
 *   - Stripe Checkout
 *
 * Keep `enabled: false` until your merchant account and `/api/create-payment`
 * serverless endpoint are configured. See PAYMENT_GATEWAY_GUIDE.md.
 */

window.ChathuraPayments = (function () {
  const CONFIG = {
    enabled: false,
    provider: 'payhere', // 'payhere' | 'stripe'
    currency: 'LKR',
    createSessionEndpoint: '/api/create-payment',
    buttonLabel: 'Pay Order Online',
  };

  /**
   * Starts an online payment session via a future Vercel serverless route.
   * Secret keys and PayHere MD5 hashes MUST stay on the server (`/api/*`),
   * never in browser JavaScript.
   */
  async function startCheckout(orderPayload) {
    if (!CONFIG.enabled) {
      return { ok: false, reason: 'Payment gateway is not enabled yet.' };
    }

    const res = await fetch(CONFIG.createSessionEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: CONFIG.provider,
        currency: CONFIG.currency,
        ...orderPayload,
      }),
    });

    if (!res.ok) {
      throw new Error('Could not initialize payment session.');
    }

    const data = await res.json();
    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    }
    return { ok: true, data };
  }

  /**
   * Automatically reveals the online payment button in the Payment Strip
   * once `CONFIG.enabled` is switched to `true`.
   */
  function mount(slotElement) {
    if (!CONFIG.enabled || !slotElement) return;

    slotElement.hidden = false;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary btn-sm';
    btn.textContent = CONFIG.buttonLabel;
    btn.addEventListener('click', () => {
      const orderId = window.prompt('Enter your Chathura Printers Bill / Quote Number:');
      if (!orderId) return;
      const amount = window.prompt('Enter amount to pay (LKR):');
      if (!amount || Number.isNaN(Number(amount))) return;

      startCheckout({ orderId: orderId.trim(), amount: Number(amount) }).catch((err) => {
        window.alert(err.message || 'Unable to start payment right now.');
      });
    });

    slotElement.appendChild(btn);
  }

  return {
    config: CONFIG,
    startCheckout,
    mount,
  };
})();
