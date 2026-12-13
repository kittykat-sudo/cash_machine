import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: '30mb' }));

const PORT = process.env.PORT || 3001;
const AUTH_DIR = process.env.AUTH_DIR || path.join(__dirname, 'auth_info_baileys');
const DEFAULT_SHOP_PHONE = process.env.SHOP_WHATSAPP_NUMBER || '0718865022';

if (!fs.existsSync(AUTH_DIR)) {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
}

const baileysLogger = pino({ level: 'silent' });

let sock = null;
let isConnected = false;
let connectedUser = null;
let latestQr = null;
let latestQrRaw = null;
let latestPairingCode = null;
let isConnecting = false;

function cleanPhone(rawPhone, defaultCountryCode = '94') {
  if (!rawPhone) return '';
  let cleaned = String(rawPhone).replace(/[\s\-\(\)\+]/g, '').trim();
  if (cleaned.startsWith('0')) {
    cleaned = defaultCountryCode + cleaned.slice(1);
  } else if (cleaned.length === 9 && !cleaned.startsWith(defaultCountryCode)) {
    cleaned = defaultCountryCode + cleaned;
  }
  return cleaned;
}

function clearAuthDir() {
  try {
    if (fs.existsSync(AUTH_DIR)) {
      const files = fs.readdirSync(AUTH_DIR);
      for (const file of files) {
        try {
          fs.rmSync(path.join(AUTH_DIR, file), { recursive: true, force: true });
        } catch (fileErr) {
          console.error(`Could not delete auth file ${file}:`, fileErr);
        }
      }
    }
  } catch (e) {
    console.error('Failed to clear auth dir contents:', e);
  }
}

async function connectToWhatsApp() {
  if (isConnecting) return;
  isConnecting = true;

  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version, isLatest } = await fetchLatestBaileysVersion().catch(() => ({
      version: [2, 3000, 1027934701],
      isLatest: false,
    }));
    console.log(`[WhatsApp Bridge] Initializing with WA Web v${version.join('.')} (isLatest=${isLatest})`);

    sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      logger: baileysLogger,
      browser: Browsers.ubuntu('Chrome'),
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      defaultQueryTimeoutMs: 60000,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        latestQrRaw = qr;
        try {
          latestQr = await QRCode.toDataURL(qr);
        } catch (err) {
          console.error('Failed to generate QR data URL:', err);
        }
      }

      if (connection === 'open') {
        isConnected = true;
        isConnecting = false;
        latestQr = null;
        latestQrRaw = null;
        latestPairingCode = null;
        connectedUser = sock.user;

        const userPhone = sock.user?.id ? sock.user.id.split(':')[0].split('@')[0] : DEFAULT_SHOP_PHONE;
        console.log(`[WhatsApp Bridge] Connected successfully as ${userPhone}`);
      }

      if (connection === 'close') {
        isConnected = false;
        isConnecting = false;
        connectedUser = null;

        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const reason = lastDisconnect?.error?.message || 'unknown';
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log(
          `[WhatsApp Bridge] Connection closed (code: ${statusCode}, reason: ${reason}). Reconnect: ${shouldReconnect}`
        );

        if (shouldReconnect) {
          setTimeout(() => {
            connectToWhatsApp().catch(console.error);
          }, 3000);
        } else {
          console.log('[WhatsApp Bridge] Logged out from WhatsApp. Resetting auth directory...');
          clearAuthDir();
          latestQr = null;
          latestQrRaw = null;
          latestPairingCode = null;
          setTimeout(() => {
            connectToWhatsApp().catch(console.error);
          }, 2000);
        }
      }
    });
  } catch (error) {
    console.error('[WhatsApp Bridge] Error initializing connection:', error);
    isConnecting = false;
    setTimeout(() => {
      connectToWhatsApp().catch(console.error);
    }, 5000);
  }
}

// Start connection on launch
connectToWhatsApp().catch(console.error);

// ----------------- API Endpoints -----------------

// 1. Status endpoint
app.get('/status', (req, res) => {
  let displayPhone = null;
  if (connectedUser?.id) {
    displayPhone = connectedUser.id.split(':')[0].split('@')[0];
  }

  res.json({
    connected: isConnected,
    phone: displayPhone || (isConnected ? DEFAULT_SHOP_PHONE : null),
    targetShopPhone: DEFAULT_SHOP_PHONE,
    qr: latestQr,
    qrRaw: latestQrRaw,
    pairingCode: latestPairingCode,
  });
});

// 2. Request 8-digit Pairing Code (link with phone number)
app.post('/pairing-code', async (req, res) => {
  try {
    if (isConnected) {
      return res.json({
        success: true,
        alreadyConnected: true,
        message: 'WhatsApp is already connected.',
      });
    }

    if (!sock) {
      return res.status(503).json({
        success: false,
        error: 'WhatsApp socket is initializing. Please try again in a few seconds.',
      });
    }

    const inputPhone = req.body?.phone || DEFAULT_SHOP_PHONE;
    const sanitized = cleanPhone(inputPhone);

    if (!sanitized || sanitized.length < 9) {
      return res.status(400).json({
        success: false,
        error: 'Invalid phone number for pairing code.',
      });
    }

    console.log(`[WhatsApp Bridge] Requesting pairing code for phone: ${sanitized}`);
    const code = await sock.requestPairingCode(sanitized);
    latestPairingCode = code;

    return res.json({
      success: true,
      phone: sanitized,
      pairingCode: code,
    });
  } catch (error) {
    console.error('[WhatsApp Bridge] Error requesting pairing code:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to request pairing code',
    });
  }
});

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

async function resolveWhatsAppJid(phone) {
  const cleaned = cleanPhone(phone);
  if (!cleaned || cleaned.length < 9) {
    return { error: `Invalid recipient phone number: ${phone}`, status: 400 };
  }

  let targetJid = `${cleaned}@s.whatsapp.net`;
  try {
    const results = await sock.onWhatsApp(cleaned);
    if (Array.isArray(results)) {
      const match = results.find((r) => r?.exists);
      if (!match) {
        return { error: `Phone number ${phone} is not registered on WhatsApp.`, status: 400 };
      }
      if (match.jid) {
        targetJid = match.jid;
      }
    }
  } catch (lookupErr) {
    console.warn(`[WhatsApp Bridge] onWhatsApp lookup skipped for ${cleaned}:`, lookupErr?.message || lookupErr);
  }

  return { cleaned, targetJid };
}

// 3. Send WhatsApp text message directly from the linked account
app.post('/send', async (req, res) => {
  const { phone, message } = req.body || {};

  if (!phone || !message) {
    return res.status(400).json({
      success: false,
      error: 'Both "phone" and "message" fields are required.',
    });
  }

  if (!isConnected || !sock) {
    return res.status(503).json({
      success: false,
      error: `WhatsApp account is not connected. Please scan the QR code to link your account (${DEFAULT_SHOP_PHONE}).`,
      requiresLinking: true,
    });
  }

  const resolved = await resolveWhatsAppJid(phone);
  if (resolved.error) {
    return res.status(resolved.status || 400).json({
      success: false,
      error: resolved.error,
    });
  }

  const { cleaned, targetJid } = resolved;

  try {
    console.log(`[WhatsApp Bridge] Sending message to ${targetJid}...`);
    const sent = await sock.sendMessage(targetJid, { text: message });

    console.log(`[WhatsApp Bridge] Successfully sent message ID: ${sent?.key?.id} to ${targetJid}`);
    return res.json({
      success: true,
      phone: cleaned,
      jid: targetJid,
      messageId: sent?.key?.id,
      timestamp: sent?.messageTimestamp,
    });
  } catch (error) {
    console.error(`[WhatsApp Bridge] Failed to send message to ${targetJid}:`, error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to deliver message via WhatsApp',
    });
  }
});

// 3b. Send WhatsApp image(s) (JPEG/PNG) with optional caption below, or text-only
app.post('/send-media', async (req, res) => {
  const { phone, caption = '', images = [] } = req.body || {};
  const trimmedCaption = typeof caption === 'string' ? caption.trim() : '';
  const imageList = Array.isArray(images) ? images : [];

  if (!phone) {
    return res.status(400).json({
      success: false,
      error: '"phone" field is required.',
    });
  }

  if (imageList.length === 0 && !trimmedCaption) {
    return res.status(400).json({
      success: false,
      error: 'Provide at least one image or a message caption to send.',
    });
  }

  if (!isConnected || !sock) {
    return res.status(503).json({
      success: false,
      error: `WhatsApp account is not connected. Please scan the QR code to link your account (${DEFAULT_SHOP_PHONE}).`,
      requiresLinking: true,
    });
  }

  const resolved = await resolveWhatsAppJid(phone);
  if (resolved.error) {
    return res.status(resolved.status || 400).json({
      success: false,
      error: resolved.error,
    });
  }

  const { cleaned, targetJid } = resolved;

  try {
    const messageIds = [];

    if (imageList.length === 0) {
      console.log(`[WhatsApp Bridge] Sending text broadcast to ${targetJid}...`);
      const sent = await sock.sendMessage(targetJid, { text: trimmedCaption });
      if (sent?.key?.id) messageIds.push(sent.key.id);
    } else {
      for (let i = 0; i < imageList.length; i++) {
        const img = imageList[i];
        if (!img || typeof img.data !== 'string' || !img.data.trim()) {
          return res.status(400).json({
            success: false,
            error: `Image #${i + 1} is missing base64 data.`,
          });
        }

        let rawMime = (img.mimetype || 'image/jpeg').toLowerCase().trim();
        let rawBase64 = img.data.trim();
        const dataUrlMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/i);
        if (dataUrlMatch) {
          rawMime = dataUrlMatch[1].toLowerCase().trim();
          rawBase64 = dataUrlMatch[2];
        }

        if (!ALLOWED_IMAGE_MIMES.has(rawMime)) {
          return res.status(400).json({
            success: false,
            error: `Unsupported image type "${rawMime}". Please attach JPEG or PNG images.`,
          });
        }

        const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
        const imgBuffer = Buffer.from(rawBase64, 'base64');
        if (!imgBuffer.length) {
          return res.status(400).json({
            success: false,
            error: `Image #${i + 1} is empty or invalid.`,
          });
        }

        // Attach caption to the last image so the text renders directly below the image(s)
        const isLastImage = i === imageList.length - 1;
        const payload = {
          image: imgBuffer,
          mimetype: normalizedMime,
        };
        if (isLastImage && trimmedCaption) {
          payload.caption = trimmedCaption;
        }

        console.log(
          `[WhatsApp Bridge] Sending image ${i + 1}/${imageList.length} (${normalizedMime}, ${imgBuffer.length} bytes) to ${targetJid}...`
        );
        const sent = await sock.sendMessage(targetJid, payload);
        if (sent?.key?.id) messageIds.push(sent.key.id);

        if (!isLastImage) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    }

    console.log(`[WhatsApp Bridge] Media send succeeded to ${targetJid} (${messageIds.length} msg)`);
    return res.json({
      success: true,
      phone: cleaned,
      jid: targetJid,
      messageId: messageIds[messageIds.length - 1] || null,
      messageIds,
      count: messageIds.length,
    });
  } catch (error) {
    console.error(`[WhatsApp Bridge] Failed to send media to ${targetJid}:`, error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to deliver media via WhatsApp',
    });
  }
});

// 4. Disconnect / Logout endpoint
app.post('/logout', async (req, res) => {
  try {
    if (sock) {
      await sock.logout().catch(() => {});
    }
    clearAuthDir();
    isConnected = false;
    connectedUser = null;
    latestQr = null;
    latestQrRaw = null;
    latestPairingCode = null;

    setTimeout(() => {
      connectToWhatsApp().catch(console.error);
    }, 1000);

    return res.json({ success: true, message: 'Disconnected and reset session.' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[WhatsApp Bridge] Listening on port ${PORT}`);
  console.log(`[WhatsApp Bridge] Default shop number: ${DEFAULT_SHOP_PHONE}`);
});
