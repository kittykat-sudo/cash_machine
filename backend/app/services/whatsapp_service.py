from __future__ import annotations
import base64
import json
import os
import re
import tempfile
import time
import urllib.parse
import uuid
import logging
import requests
from pathlib import Path
from typing import Optional, Dict, Any, List, TYPE_CHECKING
from app.config import settings

if TYPE_CHECKING:
    from app.models import Sale

logger = logging.getLogger("whatsapp_service")

TEMP_MEDIA_DIR = Path(tempfile.gettempdir()) / "chathura_wa_media"
TEMP_MEDIA_TTL_SECONDS = 2 * 60 * 60  # 2 hours
MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB per image
ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/jpg", "image/png"}


class WhatsAppService:
    @staticmethod
    def sanitize_phone(phone: Optional[str], default_country_code: str = "94") -> str:
        """
        Cleans and normalizes phone numbers into international format without '+'.
        Handles Sri Lankan local format (077XXXXXXX -> 9477XXXXXXX) as well as
        already internationalized numbers (+94... or 94...).
        """
        if not phone:
            return ""

        # Remove all whitespace, dashes, parens, and leading plus
        cleaned = re.sub(r"[\s\-\(\)\+]", "", phone.strip())

        # If starts with leading 0 (common in Sri Lanka: 077..., 071..., 072..., 011...)
        if cleaned.startswith("0"):
            cleaned = default_country_code + cleaned[1:]
        # If 9 digits entered without leading 0 (e.g. 771234567)
        elif len(cleaned) == 9 and not cleaned.startswith(default_country_code):
            cleaned = default_country_code + cleaned

        return cleaned

    @staticmethod
    def build_wa_link(phone: str, message: str) -> str:
        """Generates a wa.me direct Click-to-Chat URL."""
        cleaned_phone = WhatsAppService.sanitize_phone(phone, settings.WHATSAPP_DEFAULT_COUNTRY_CODE)
        encoded_message = urllib.parse.quote(message)
        return f"https://wa.me/{cleaned_phone}?text={encoded_message}"

    @staticmethod
    def build_bill_message(sale: Sale) -> str:
        """
        Generates a clear, beautifully formatted WhatsApp text receipt.
        """
        lines = [
            f"🖨️ *{settings.SHOP_NAME.upper()}*",
            f"📍 {settings.SHOP_ADDRESS}",
            f"📞 {settings.SHOP_PHONE}",
            "────────────────────────",
            f"🧾 *Bill Receipt:* #{sale.bill_number}",
        ]

        if sale.customer_name:
            lines.append(f"👤 *Customer:* {sale.customer_name}")

        created_str = sale.created_at.strftime("%d/%m/%Y %I:%M %p") if sale.created_at else "Today"
        lines.append(f"📅 *Date:* {created_str}")
        lines.append(f"💳 *Payment:* {sale.payment_method.upper()}")
        lines.append("────────────────────────")
        lines.append("*ITEMS ORDERED:*")

        for item in (sale.items or []):
            qty = f"{float(item.quantity):g}"
            unit_p = f"{float(item.unit_price):.2f}"
            l_tot = f"{float(item.line_total):.2f}"
            lines.append(f"• {qty}x {item.description} @ Rs. {unit_p} = *Rs. {l_tot}*")

        lines.append("────────────────────────")
        lines.append(f"Subtotal: Rs. {float(sale.subtotal):.2f}")
        if float(sale.discount or 0) > 0:
            lines.append(f"Discount: - Rs. {float(sale.discount):.2f}")
        if float(sale.tax_amount or 0) > 0:
            lines.append(f"Tax: Rs. {float(sale.tax_amount):.2f}")
        lines.append(f"*TOTAL AMOUNT: Rs. {float(sale.total):.2f}*")
        adv_amt = float(getattr(sale, "advance_paid", 0) or 0)
        paid_amt = float(
            getattr(sale, "paid_amount", None)
            if getattr(sale, "paid_amount", None) is not None
            else sale.total
        )
        bal_amt = float(getattr(sale, "balance_due", 0) or 0)
        tendered_amt = getattr(sale, "tendered_amount", None)
        change_amt = float(getattr(sale, "change_amount", 0) or 0)
        if bal_amt > 0:
            lines.append(f"Advance / Paid: Rs. {paid_amt:.2f}")
            if tendered_amt is not None and float(tendered_amt) > paid_amt and change_amt > 0:
                lines.append(f"Customer Paid: Rs. {float(tendered_amt):.2f}")
                lines.append(f"Balance Returned: Rs. {change_amt:.2f}")
            lines.append(f"💰 *BALANCE DUE: Rs. {bal_amt:.2f}*")
        elif adv_amt > 0:
            lines.append(f"Advance Paid: Rs. {adv_amt:.2f}")
            lines.append(f"Total Paid: Rs. {paid_amt:.2f} (Paid in Full ✅)")
            if tendered_amt is not None and float(tendered_amt) > paid_amt and change_amt > 0:
                lines.append(f"Customer Paid: Rs. {float(tendered_amt):.2f}")
                lines.append(f"Balance Returned: Rs. {change_amt:.2f}")
        elif tendered_amt is not None and change_amt > 0:
            lines.append(f"Customer Paid: Rs. {float(tendered_amt):.2f}")
            lines.append(f"Balance Returned: Rs. {change_amt:.2f}")
        lines.append("────────────────────────")
        lines.append("🙏 *Thank you for your business!*")
        lines.append(f"For inquiries, reply here or WhatsApp/call {settings.SHOP_WHATSAPP_NUMBER}.")
        if settings.SHOP_GOOGLE_REVIEW_URL:
            lines.append("")
            lines.append("⭐ *Enjoyed our service?* Please leave us a quick Google review:")
            lines.append(settings.SHOP_GOOGLE_REVIEW_URL)

        return "\n".join(lines)

    @staticmethod
    def _format_rs(amount: float) -> str:
        return f"Rs. {float(amount or 0):,.2f}"

    @staticmethod
    def build_progress_message(sale: Sale, status: str, custom_text: Optional[str] = None) -> str:
        """
        Generates a clean, human-sounding order progress update message for WhatsApp.
        """
        greeting_name = (sale.customer_name or "").strip() or "there"
        bill_num = sale.bill_number
        total_amt = float(sale.total or 0)
        paid_amt = float(
            getattr(sale, "paid_amount", None)
            if getattr(sale, "paid_amount", None) is not None
            else sale.total
        )
        bal_amt = float(getattr(sale, "balance_due", 0) or 0)
        shop_name = settings.SHOP_NAME

        status_lower = (status or "").strip().lower()
        paragraphs = [f"Hi {greeting_name},"]

        if status_lower in ["received", "pending"]:
            paragraphs.append(
                f"Thank you for your order with {shop_name}! We've received order *#{bill_num}* "
                f"({WhatsAppService._format_rs(total_amt)}) and added it to our printing queue."
            )
            if bal_amt > 0:
                pay_lines = []
                if paid_amt > 0:
                    pay_lines.append(f"Advance paid: {WhatsAppService._format_rs(paid_amt)}")
                pay_lines.append(f"Balance due: {WhatsAppService._format_rs(bal_amt)}")
                paragraphs.append("\n".join(pay_lines))
            paragraphs.append("We'll let you know as soon as we start working on it.")
        elif status_lower == "in_progress":
            paragraphs.append(f"Quick update — we've started printing your order *#{bill_num}*.")
            paragraphs.append("We'll message you as soon as it's ready for pickup!")
        elif status_lower == "ready":
            paragraphs.append(
                f"Good news! Your order *#{bill_num}* is ready for pickup at {shop_name}."
            )
            if bal_amt > 0:
                paragraphs.append(f"Balance due: *{WhatsAppService._format_rs(bal_amt)}*")
            paragraphs.append(
                f"📍 {settings.SHOP_ADDRESS}\nFeel free to drop by anytime during shop hours. See you soon!"
            )
        elif status_lower == "completed":
            paragraphs.append(
                f"Thank you for picking up order *#{bill_num}*! It was a pleasure serving you."
            )
            if settings.SHOP_GOOGLE_REVIEW_URL:
                paragraphs.append(
                    f"If you were happy with our work, we'd really appreciate a quick Google review:\n"
                    f"{settings.SHOP_GOOGLE_REVIEW_URL}"
                )
            paragraphs.append("Hope to see you again soon!")
        elif status_lower == "cancelled":
            paragraphs.append(
                f"Just letting you know that your order *#{bill_num}* has been cancelled."
            )
            paragraphs.append(
                f"If you have any questions or would like to place a new order anytime, "
                f"just reply here or call us on {settings.SHOP_WHATSAPP_NUMBER}."
            )
        else:
            paragraphs.append(
                f"Quick update on your order *#{bill_num}* — current status is *{status.title()}*."
            )

        if custom_text and custom_text.strip():
            paragraphs.append(f"Note: {custom_text.strip()}")

        return "\n\n".join(paragraphs) + f"\n— {shop_name}"

    @staticmethod
    def get_bridge_status() -> Dict[str, Any]:
        """
        Queries the WhatsApp bridge microservice for connection state, QR code, and linked phone.
        """
        bridge_url = settings.WHATSAPP_BRIDGE_URL.rstrip("/")
        try:
            resp = requests.get(f"{bridge_url}/status", timeout=4)
            if resp.status_code == 200:
                data = resp.json()
                return {
                    "available": True,
                    "connected": data.get("connected", False),
                    "phone": data.get("phone"),
                    "target_shop_phone": data.get("targetShopPhone") or settings.SHOP_WHATSAPP_NUMBER,
                    "qr": data.get("qr"),
                    "qr_raw": data.get("qrRaw"),
                    "pairing_code": data.get("pairingCode"),
                }
            else:
                return {
                    "available": False,
                    "connected": False,
                    "error": f"Bridge responded with HTTP {resp.status_code}",
                }
        except Exception as e:
            logger.debug(f"WhatsApp bridge not reachable: {e}")
            return {
                "available": False,
                "connected": False,
                "error": str(e),
                "target_shop_phone": settings.SHOP_WHATSAPP_NUMBER,
            }

    @staticmethod
    def request_bridge_pairing_code(phone: Optional[str] = None) -> Dict[str, Any]:
        """
        Requests an 8-character pairing code from Baileys for linking the shop WhatsApp account.
        """
        bridge_url = settings.WHATSAPP_BRIDGE_URL.rstrip("/")
        target = phone or settings.SHOP_WHATSAPP_NUMBER
        try:
            resp = requests.post(
                f"{bridge_url}/pairing-code",
                json={"phone": target},
                timeout=10,
            )
            return resp.json()
        except Exception as e:
            logger.error(f"Failed to request pairing code from bridge: {e}")
            return {"success": False, "error": str(e)}

    @staticmethod
    def send_via_bridge(phone: str, message: str) -> Dict[str, Any]:
        """
        Directly sends the WhatsApp message through the linked WhatsApp account (0718865022)
        via the WhatsApp bridge microservice.
        """
        bridge_url = settings.WHATSAPP_BRIDGE_URL.rstrip("/")
        cleaned_phone = WhatsAppService.sanitize_phone(phone, settings.WHATSAPP_DEFAULT_COUNTRY_CODE)
        if not cleaned_phone:
            return {"success": False, "error": "Invalid recipient phone number"}

        try:
            resp = requests.post(
                f"{bridge_url}/send",
                json={"phone": cleaned_phone, "message": message},
                timeout=30,
            )
            data = resp.json() if resp.content else {}
            if resp.status_code == 200 and data.get("success"):
                return {
                    "success": True,
                    "provider": "bridge",
                    "phone": cleaned_phone,
                    "message_id": data.get("messageId"),
                    "response": data,
                }
            else:
                err_msg = data.get("error") or f"Bridge HTTP {resp.status_code}"
                return {
                    "success": False,
                    "provider": "bridge",
                    "error": err_msg,
                    "requires_linking": data.get("requiresLinking", False),
                }
        except Exception as e:
            logger.error(f"WhatsApp bridge send error: {e}")
            return {"success": False, "provider": "bridge", "error": str(e)}

    @staticmethod
    def detect_image_mime(raw_bytes: bytes, declared_mime: Optional[str] = None) -> Optional[str]:
        """Verifies image magic bytes and returns canonical 'image/jpeg' or 'image/png'."""
        if not raw_bytes:
            return None
        if raw_bytes.startswith(b"\xff\xd8\xff"):
            return "image/jpeg"
        if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return "image/png"
        # Fallback only if declared mime is valid and header wasn't matched (reject invalid files)
        return None

    @staticmethod
    def cleanup_expired_media() -> None:
        try:
            if not TEMP_MEDIA_DIR.exists():
                return
            cutoff = time.time() - TEMP_MEDIA_TTL_SECONDS
            for entry in TEMP_MEDIA_DIR.iterdir():
                try:
                    if entry.stat().st_mtime < cutoff:
                        entry.unlink(missing_ok=True)
                except Exception:
                    pass
        except Exception as e:
            logger.debug(f"Temp media cleanup skipped: {e}")

    @staticmethod
    def save_temp_media(raw_bytes: bytes, filename: str, declared_mime: Optional[str] = None) -> Dict[str, Any]:
        """Validates JPEG/PNG bytes and persists temporarily so bulk sends reuse a single upload."""
        if not raw_bytes:
            raise ValueError("Uploaded image file is empty.")
        if len(raw_bytes) > MAX_IMAGE_BYTES:
            raise ValueError("Image exceeds 15 MB limit. Please use a smaller JPEG or PNG.")

        detected_mime = WhatsAppService.detect_image_mime(raw_bytes, declared_mime)
        if not detected_mime or detected_mime not in ALLOWED_IMAGE_MIMES:
            raise ValueError("Only JPEG (.jpg/.jpeg) and PNG (.png) images are supported.")

        WhatsAppService.cleanup_expired_media()
        TEMP_MEDIA_DIR.mkdir(parents=True, exist_ok=True)

        media_id = uuid.uuid4().hex
        ext = ".png" if detected_mime == "image/png" else ".jpg"
        safe_name = os.path.basename(filename or f"image{ext}")[:120]

        bin_path = TEMP_MEDIA_DIR / f"{media_id}.bin"
        meta_path = TEMP_MEDIA_DIR / f"{media_id}.json"
        bin_path.write_bytes(raw_bytes)
        meta = {
            "media_id": media_id,
            "filename": safe_name,
            "mimetype": detected_mime,
            "size": len(raw_bytes),
            "created_at": time.time(),
        }
        meta_path.write_text(json.dumps(meta), encoding="utf-8")
        return meta

    @staticmethod
    def load_temp_media(media_id: str) -> Optional[Dict[str, str]]:
        if not re.fullmatch(r"[0-9a-f]{32}", media_id or ""):
            return None
        bin_path = TEMP_MEDIA_DIR / f"{media_id}.bin"
        meta_path = TEMP_MEDIA_DIR / f"{media_id}.json"
        if not bin_path.exists() or not meta_path.exists():
            return None
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            raw_bytes = bin_path.read_bytes()
            return {
                "data": base64.b64encode(raw_bytes).decode("ascii"),
                "mimetype": meta.get("mimetype", "image/jpeg"),
                "filename": meta.get("filename", "image.jpg"),
            }
        except Exception as e:
            logger.warning(f"Failed loading temp media {media_id}: {e}")
            return None

    @staticmethod
    def delete_temp_media(media_id: str) -> bool:
        if not re.fullmatch(r"[0-9a-f]{32}", media_id or ""):
            return False
        removed = False
        for suffix in (".bin", ".json"):
            p = TEMP_MEDIA_DIR / f"{media_id}{suffix}"
            if p.exists():
                p.unlink(missing_ok=True)
                removed = True
        return removed

    @staticmethod
    def send_media_via_bridge(
        phone: str,
        caption: str = "",
        images: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """
        Sends one or more JPEG/PNG images (with optional caption below) or text-only
        directly through the linked WhatsApp account (0718865022).
        """
        bridge_url = settings.WHATSAPP_BRIDGE_URL.rstrip("/")
        cleaned_phone = WhatsAppService.sanitize_phone(phone, settings.WHATSAPP_DEFAULT_COUNTRY_CODE)
        if not cleaned_phone:
            return {"success": False, "error": "Invalid recipient phone number"}

        payload = {
            "phone": cleaned_phone,
            "caption": caption or "",
            "images": images or [],
        }

        try:
            resp = requests.post(
                f"{bridge_url}/send-media",
                json=payload,
                timeout=60,
            )
            data = resp.json() if resp.content else {}
            if resp.status_code == 200 and data.get("success"):
                return {
                    "success": True,
                    "provider": "bridge",
                    "phone": cleaned_phone,
                    "jid": data.get("jid"),
                    "message_id": data.get("messageId"),
                    "message_ids": data.get("messageIds", []),
                    "count": data.get("count", 1),
                    "response": data,
                }
            err_msg = data.get("error") or f"Bridge HTTP {resp.status_code}"
            return {
                "success": False,
                "provider": "bridge",
                "error": err_msg,
                "requires_linking": data.get("requiresLinking", False),
            }
        except Exception as e:
            logger.error(f"WhatsApp bridge media send error: {e}")
            return {"success": False, "provider": "bridge", "error": str(e)}

    @staticmethod
    def logout_bridge() -> Dict[str, Any]:
        """Logs out and resets WhatsApp bridge session."""
        bridge_url = settings.WHATSAPP_BRIDGE_URL.rstrip("/")
        try:
            resp = requests.post(f"{bridge_url}/logout", timeout=6)
            return resp.json() if resp.content else {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    def send_via_api(phone: str, message: str) -> Dict[str, Any]:
        """
        Sends the WhatsApp message directly via:
        1. WhatsApp Multi-Device Bridge (Linked account 0718865022) - Primary!
        2. Meta Cloud API (if configured)
        3. Twilio API (if configured)
        4. Fallback to click-to-chat
        """
        cleaned_phone = WhatsAppService.sanitize_phone(phone, settings.WHATSAPP_DEFAULT_COUNTRY_CODE)
        if not cleaned_phone:
            return {"success": False, "error": "Invalid or missing phone number"}

        mode = (settings.WHATSAPP_MODE or "bridge").lower()
        bridge_error = None

        # 1. Primary: WhatsApp Bridge (Sends natively from 0718865022)
        if mode in ("bridge", "baileys", "multidevice", "click_to_chat"):
            bridge_status = WhatsAppService.get_bridge_status()
            if bridge_status.get("available") and bridge_status.get("connected"):
                result = WhatsAppService.send_via_bridge(cleaned_phone, message)
                if result.get("success"):
                    return result
                bridge_error = result.get("error") or "Unknown WhatsApp delivery error"
                logger.warning(f"Bridge send failed, checking other providers: {bridge_error}")

        # 2. Meta WhatsApp Cloud API
        if mode == "cloud_api" and settings.WHATSAPP_API_TOKEN and settings.WHATSAPP_PHONE_NUMBER_ID:
            try:
                url = f"https://graph.facebook.com/v19.0/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
                headers = {
                    "Authorization": f"Bearer {settings.WHATSAPP_API_TOKEN}",
                    "Content-Type": "application/json",
                }
                payload = {
                    "messaging_product": "whatsapp",
                    "recipient_type": "individual",
                    "to": cleaned_phone,
                    "type": "text",
                    "text": {"preview_url": False, "body": message},
                }
                resp = requests.post(url, json=payload, headers=headers, timeout=10)
                if resp.status_code in (200, 201):
                    return {"success": True, "provider": "meta_cloud", "response": resp.json()}
                else:
                    logger.error(f"Meta Cloud API error: {resp.status_code} - {resp.text}")
                    return {"success": False, "provider": "meta_cloud", "error": resp.text}
            except Exception as e:
                logger.error(f"Failed to send via Meta Cloud API: {e}")
                return {"success": False, "provider": "meta_cloud", "error": str(e)}

        # 3. Twilio WhatsApp API
        elif mode == "twilio" and settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN:
            try:
                url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.TWILIO_ACCOUNT_SID}/Messages.json"
                from_num = settings.TWILIO_WHATSAPP_NUMBER
                if not from_num.startswith("whatsapp:"):
                    from_num = f"whatsapp:{from_num}"
                to_num = f"whatsapp:+{cleaned_phone}"
                data = {"From": from_num, "To": to_num, "Body": message}
                resp = requests.post(
                    url,
                    data=data,
                    auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
                    timeout=10,
                )
                if resp.status_code in (200, 201):
                    return {"success": True, "provider": "twilio", "response": resp.json()}
                else:
                    logger.error(f"Twilio API error: {resp.status_code} - {resp.text}")
                    return {"success": False, "provider": "twilio", "error": resp.text}
            except Exception as e:
                logger.error(f"Failed to send via Twilio API: {e}")
                return {"success": False, "provider": "twilio", "error": str(e)}

        # If bridge is reachable but not connected, return linking required info
        bridge_status = WhatsAppService.get_bridge_status()
        if bridge_status.get("available") and not bridge_status.get("connected"):
            return {
                "success": False,
                "provider": "bridge",
                "requires_linking": True,
                "error": f"WhatsApp ({settings.SHOP_WHATSAPP_NUMBER}) is not linked yet. Please scan the QR code to connect.",
            }

        # If bridge attempted to send and returned an error, surface it instead of a misleading fallback
        if bridge_error:
            return {
                "success": False,
                "provider": "bridge",
                "error": f"WhatsApp send failed: {bridge_error}",
            }

        # Default fallback: Click-to-chat
        return {
            "success": True,
            "provider": "click_to_chat",
            "info": "Direct send not ready; generated wa.me click-to-chat link.",
        }


whatsapp_service = WhatsAppService()
