# Adding a Payment Gateway to Chathura Printers Website

Because this site is hosted on **Vercel**, you do not need to rebuild the website or move to another server when you are ready to accept online card payments.

## Recommended Gateways for Sri Lanka (LKR)
1. **PayHere** (most popular in Sri Lanka — supports Visa, MasterCard, Amex, Frimi, Genie, HelaPay)
2. **WebXPay** or **Commercial Bank / Sampath IPG**
3. **Stripe** (if billing international customers)

## How to Enable Online Payments Later (3 Steps)

1. **Add Vercel Serverless API Routes** inside `website/api/`:
   - `api/create-payment.js` — receives `{ orderId, amount }`, generates the secure gateway hash/checkout URL using your secret keys stored in **Vercel Environment Variables** (never put merchant secrets inside `js/payment-gateway.js`).
   - `api/payment-notify.js` — receives the webhook/IPN callback from PayHere or Stripe to verify payment completion (and optionally sync it with your Chathura Printers Cash Register API).

2. **Configure Environment Variables in Vercel Dashboard**:
   - Example for PayHere: `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `PAYHERE_SANDBOX=false`.

3. **Enable the Frontend Hook**:
   - Open `js/payment-gateway.js` and change:
     ```js
     enabled: true,
     ```
   - Redeploy with `vercel --prod`. The **"Pay Order Online"** button will automatically appear in the Payments strip.
