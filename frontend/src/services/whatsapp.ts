import { Sale, OrderStatus } from '../types';

export const DEFAULT_SHOP_NAME = 'Chathura Printers';
export const DEFAULT_SHOP_ADDRESS = 'No.6A, Sri Hemananda Mw, Joolgaha, Galle.';
export const DEFAULT_SHOP_WHATSAPP = '0718865022';
export const DEFAULT_SHOP_TEL = '0778683088';
export const DEFAULT_SHOP_PHONE = '0718865022 / 0778683088';
export const GOOGLE_REVIEW_URL = 'https://share.google/ZArIhhfwWM4NLIZCy';
export const GOOGLE_REVIEW_SHORT_URL = 'share.google/ZArIhhfwWM4NLIZCy';

/**
 * Sanitizes phone number to international format without plus or symbols.
 * Handles local Sri Lanka formats (077..., 071..., 072..., etc.).
 */
export function sanitizeWhatsAppNumber(phone?: string | null, defaultCountry = '94'): string {
  if (!phone) return '';
  const cleaned = phone.replace(/[\s\-\(\)\+]/g, '');

  if (cleaned.startsWith('0')) {
    return defaultCountry + cleaned.slice(1);
  }
  if (cleaned.length === 9 && !cleaned.startsWith(defaultCountry)) {
    return defaultCountry + cleaned;
  }
  return cleaned;
}

/**
 * Formats a raw phone string into a friendly Sri Lankan display string (+94 77 123 4567).
 */
export function formatDisplayPhone(phone?: string | null): string {
  const sanitized = sanitizeWhatsAppNumber(phone);
  if (!sanitized) return '';

  if (sanitized.startsWith('94') && sanitized.length === 11) {
    const operator = sanitized.slice(2, 4);
    const part1 = sanitized.slice(4, 7);
    const part2 = sanitized.slice(7);
    return `+94 ${operator} ${part1} ${part2}`;
  }
  return `+${sanitized}`;
}

/**
 * Builds the WhatsApp bill receipt text.
 */
export function generateWhatsAppBillText(
  sale: Sale,
  shopName = DEFAULT_SHOP_NAME,
  shopAddress = DEFAULT_SHOP_ADDRESS,
  shopPhone = DEFAULT_SHOP_PHONE
): string {
  const lines: string[] = [
    `🖨️ *${shopName.toUpperCase()}*`,
    `📍 ${shopAddress}`,
    `📞 ${shopPhone}`,
    '────────────────────────',
    `🧾 *Bill Receipt:* #${sale.bill_number}`,
  ];

  if (sale.customer_name) {
    lines.push(`👤 *Customer:* ${sale.customer_name}`);
  }

  const dateStr = sale.created_at
    ? new Date(sale.created_at).toLocaleString('en-LK', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Today';

  lines.push(`📅 *Date:* ${dateStr}`);
  lines.push(`💳 *Payment:* ${sale.payment_method.toUpperCase()}`);
  lines.push('────────────────────────');
  lines.push('*ITEMS ORDERED:*');

  (sale.items || []).forEach((item) => {
    const qty = Number(item.quantity);
    const price = Number(item.unit_price).toFixed(2);
    const lineTot = Number(item.line_total).toFixed(2);
    lines.push(`• ${qty}x ${item.description} @ Rs. ${price} = *Rs. ${lineTot}*`);
  });

  lines.push('────────────────────────');
  lines.push(`Subtotal: Rs. ${Number(sale.subtotal).toFixed(2)}`);
  if (Number(sale.discount || 0) > 0) {
    lines.push(`Discount: - Rs. ${Number(sale.discount).toFixed(2)}`);
  }
  if (Number(sale.tax_amount || 0) > 0) {
    lines.push(`Tax: Rs. ${Number(sale.tax_amount).toFixed(2)}`);
  }
  lines.push(`*TOTAL AMOUNT: Rs. ${Number(sale.total).toFixed(2)}*`);
  const advAmt = Number(sale.advance_paid || 0);
  const paidAmt = sale.paid_amount !== undefined && sale.paid_amount !== null ? Number(sale.paid_amount) : Number(sale.total);
  const balAmt = Number(sale.balance_due || 0);
  const tenderedAmt =
    sale.tendered_amount !== undefined && sale.tendered_amount !== null
      ? Number(sale.tendered_amount)
      : null;
  const changeAmt = Number(sale.change_amount || 0);
  if (balAmt > 0) {
    lines.push(`Advance / Paid: Rs. ${paidAmt.toFixed(2)}`);
    if (tenderedAmt !== null && tenderedAmt > paidAmt && changeAmt > 0) {
      lines.push(`Customer Paid: Rs. ${tenderedAmt.toFixed(2)}`);
      lines.push(`Balance Returned: Rs. ${changeAmt.toFixed(2)}`);
    }
    lines.push(`💰 *BALANCE DUE: Rs. ${balAmt.toFixed(2)}*`);
  } else if (advAmt > 0) {
    lines.push(`Advance Paid: Rs. ${advAmt.toFixed(2)}`);
    lines.push(`Total Paid: Rs. ${paidAmt.toFixed(2)} (Paid in Full ✅)`);
    if (tenderedAmt !== null && tenderedAmt > paidAmt && changeAmt > 0) {
      lines.push(`Customer Paid: Rs. ${tenderedAmt.toFixed(2)}`);
      lines.push(`Balance Returned: Rs. ${changeAmt.toFixed(2)}`);
    }
  } else if (tenderedAmt !== null && changeAmt > 0) {
    lines.push(`Customer Paid: Rs. ${tenderedAmt.toFixed(2)}`);
    lines.push(`Balance Returned: Rs. ${changeAmt.toFixed(2)}`);
  }
  lines.push('────────────────────────');
  lines.push('🙏 *Thank you for your business!*');
  lines.push(`For inquiries, please WhatsApp ${DEFAULT_SHOP_WHATSAPP} or call ${DEFAULT_SHOP_PHONE}.`);
  lines.push('');
  lines.push('⭐ *Enjoyed our service?* Please leave us a quick Google review:');
  lines.push(GOOGLE_REVIEW_URL);

  return lines.join('\n');
}

function formatRs(amount: number): string {
  return `Rs. ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Builds clean, human-sounding progress status update text for WhatsApp.
 */
export function generateWhatsAppStatusText(
  sale: Sale,
  status: OrderStatus,
  customNote?: string,
  shopName = DEFAULT_SHOP_NAME,
  shopAddress = DEFAULT_SHOP_ADDRESS,
  _shopPhone = DEFAULT_SHOP_PHONE
): string {
  const greetingName = sale.customer_name?.trim() || 'there';
  const billNum = sale.bill_number;
  const totalAmt = Number(sale.total || 0);
  const paidAmt =
    sale.paid_amount !== undefined && sale.paid_amount !== null
      ? Number(sale.paid_amount)
      : totalAmt;
  const balAmt = Number(sale.balance_due || 0);

  const paragraphs: string[] = [`Hi ${greetingName},`];

  switch (status) {
    case 'pending': {
      paragraphs.push(
        `Thank you for your order with ${shopName}! We've received order *#${billNum}* (${formatRs(totalAmt)}) and added it to our printing queue.`
      );
      if (balAmt > 0) {
        const payLines: string[] = [];
        if (paidAmt > 0) payLines.push(`Advance paid: ${formatRs(paidAmt)}`);
        payLines.push(`Balance due: ${formatRs(balAmt)}`);
        paragraphs.push(payLines.join('\n'));
      }
      paragraphs.push(`We'll let you know as soon as we start working on it.`);
      break;
    }

    case 'in_progress': {
      paragraphs.push(`Quick update — we've started printing your order *#${billNum}*.`);
      paragraphs.push(`We'll message you as soon as it's ready for pickup!`);
      break;
    }

    case 'ready': {
      paragraphs.push(
        `Good news! Your order *#${billNum}* is ready for pickup at ${shopName}.`
      );
      if (balAmt > 0) {
        paragraphs.push(`Balance due: *${formatRs(balAmt)}*`);
      }
      paragraphs.push(
        `📍 ${shopAddress}\nFeel free to drop by anytime during shop hours. See you soon!`
      );
      break;
    }

    case 'completed': {
      paragraphs.push(
        `Thank you for picking up order *#${billNum}*! It was a pleasure serving you.`
      );
      paragraphs.push(
        `If you were happy with our work, we'd really appreciate a quick Google review:\n${GOOGLE_REVIEW_URL}`
      );
      paragraphs.push(`Hope to see you again soon!`);
      break;
    }

    case 'cancelled': {
      paragraphs.push(
        `Just letting you know that your order *#${billNum}* has been cancelled.`
      );
      paragraphs.push(
        `If you have any questions or would like to place a new order anytime, just reply here or call us on ${DEFAULT_SHOP_WHATSAPP}.`
      );
      break;
    }
  }

  if (customNote && customNote.trim()) {
    paragraphs.push(`Note: ${customNote.trim()}`);
  }

  return `${paragraphs.join('\n\n')}\n— ${shopName}`;
}

/**
 * Opens WhatsApp Web or native app with pre-filled text.
 */
export function openWhatsAppChat(phone: string, text: string): void {
  const sanitized = sanitizeWhatsAppNumber(phone);
  if (!sanitized) {
    alert('Please enter a valid WhatsApp phone number.');
    return;
  }
  const encoded = encodeURIComponent(text);
  const url = `https://wa.me/${sanitized}?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
