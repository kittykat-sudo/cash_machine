'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Customer, Sale } from '../types';
import {
  fetchCustomers,
  fetchSales,
  fetchWhatsAppStatus,
  saveCustomer,
  uploadWhatsAppMedia,
  deleteWhatsAppMedia,
  sendDirectWhatsAppMedia,
} from '../services/api';
import {
  DEFAULT_SHOP_NAME,
  DEFAULT_SHOP_WHATSAPP,
  formatDisplayPhone,
  sanitizeWhatsAppNumber,
} from '../services/whatsapp';
import { WhatsAppConnectModal } from './WhatsAppConnectModal';
import {
  ImagePlus,
  Upload,
  ClipboardPaste,
  Trash2,
  X,
  Search,
  Users,
  User,
  Phone,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Zap,
  QrCode,
  Sparkles,
  Megaphone,
  FileImage,
  Pause,
  Play,
  Square,
  RotateCcw,
  Plus,
  Clock,
  Eye,
  UserPlus,
} from 'lucide-react';

type StudioMode = 'proof' | 'bulk';

interface AttachedImage {
  id: string;
  file: File;
  previewUrl: string;
  filename: string;
  mimetype: string;
  size: number;
  mediaId?: string;
  uploading: boolean;
  error?: string;
}

interface RecipientItem {
  key: string; // normalized phone (e.g. 94771234567)
  name: string;
  phone: string;
  customerId?: number;
  source: 'directory' | 'order' | 'manual';
  billNumber?: string;
}

interface DeliveryRecord {
  key: string;
  name: string;
  phone: string;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  error?: string;
}

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

const PROOF_TEMPLATES = [
  {
    label: 'Proof for Approval',
    text: `Hi {name},\n\nHere is the design proof for your order. Please check all spelling, numbers, and details carefully and let us know if it's ready to print or if you'd like any changes.\n— ${DEFAULT_SHOP_NAME}`,
  },
  {
    label: 'Revised Proof',
    text: `Hi {name},\n\nHere is the updated design proof with your changes. Please review and confirm so we can go ahead with printing.\n— ${DEFAULT_SHOP_NAME}`,
  },
  {
    label: 'Sample Photo',
    text: `Hi {name},\n\nSharing a quick photo of your print sample for your review. Let us know how it looks!\n— ${DEFAULT_SHOP_NAME}`,
  },
];

const AD_TEMPLATES = [
  {
    label: 'Special Offer / Promo',
    text: `Hi {name},\n\nWe have a special offer running at ${DEFAULT_SHOP_NAME}! Check out the details above.\n\nReply here or call/WhatsApp ${DEFAULT_SHOP_WHATSAPP} to place your order.\n— ${DEFAULT_SHOP_NAME}`,
  },
  {
    label: 'Printing Services Ad',
    text: `Hi {name},\n\nNeed quality printing for your business? ${DEFAULT_SHOP_NAME} handles bill books, calendars, flyers, visiting cards, stickers & more at great prices.\n\nMessage us here or call ${DEFAULT_SHOP_WHATSAPP} for a quick quote!\n— ${DEFAULT_SHOP_NAME}`,
  },
  {
    label: 'Short Caption',
    text: `Hi {name}, check out our latest offer from ${DEFAULT_SHOP_NAME}! Message us here or call ${DEFAULT_SHOP_WHATSAPP} for details.`,
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function applyPersonalization(template: string, name?: string): string {
  const cleanName = (name || '').trim() || 'there';
  return template.replace(/\{name\}/gi, cleanName);
}

/**
 * Converts pasted non-JPEG/PNG images (e.g. BMP/WebP from clipboard) into lossless PNG
 * so pasted CorelDRAW / Snipping Tool screenshots always work reliably.
 */
async function normalizeImageFile(file: File, allowConvertFromClipboard = false): Promise<File> {
  const lowerType = (file.type || '').toLowerCase();
  const lowerName = (file.name || '').toLowerCase();

  const isJpeg =
    lowerType === 'image/jpeg' ||
    lowerType === 'image/jpg' ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg');
  const isPng = lowerType === 'image/png' || lowerName.endsWith('.png');

  if (isJpeg) {
    const safeName = file.name && file.name.trim() ? file.name : `image-${Date.now()}.jpg`;
    return new File([file], safeName, { type: 'image/jpeg' });
  }
  if (isPng) {
    const safeName = file.name && file.name.trim() ? file.name : `proof-${Date.now()}.png`;
    return new File([file], safeName, { type: 'image/png' });
  }

  if (allowConvertFromClipboard && lowerType.startsWith('image/')) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read pasted image'));
      reader.readAsDataURL(file);
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode pasted image'));
      el.src = dataUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable to convert image');
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('Could not convert clipboard image to PNG');
    return new File([pngBlob], `pasted-proof-${Date.now()}.png`, { type: 'image/png' });
  }

  throw new Error(`"${file.name || 'File'}" is not a JPEG or PNG image.`);
}

export const WhatsAppCampaignsView: React.FC = () => {
  const [mode, setMode] = useState<StudioMode>('proof');

  // WhatsApp connection state
  const [bridgeStatus, setBridgeStatus] = useState<any>(null);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  // Composer state
  const [attachments, setAttachments] = useState<AttachedImage[]>([]);
  const [caption, setCaption] = useState<string>(PROOF_TEMPLATES[0].text);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState<{ type: 'info' | 'error'; msg: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<AttachedImage | null>(null);

  // Customers & recent orders
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [recentOrders, setRecentOrders] = useState<Sale[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [customerSearch, setCustomerSearch] = useState('');

  // Single Proof recipient state
  const [proofPickerTab, setProofPickerTab] = useState<'customers' | 'orders' | 'manual'>('customers');
  const [selectedProofRecipient, setSelectedProofRecipient] = useState<RecipientItem | null>(null);
  const [manualSingleName, setManualSingleName] = useState('');
  const [manualSinglePhone, setManualSinglePhone] = useState('');
  const [saveManualCustomer, setSaveManualCustomer] = useState(true);
  const [sendingSingle, setSendingSingle] = useState(false);
  const [singleResult, setSingleResult] = useState<{ success: boolean; msg: string } | null>(null);

  // Bulk Advertisement recipients & campaign runner state
  const [selectedBulkMap, setSelectedBulkMap] = useState<Record<string, RecipientItem>>({});
  const [showManualBulkBox, setShowManualBulkBox] = useState(false);
  const [manualBulkInput, setManualBulkInput] = useState('');
  const [delaySeconds, setDelaySeconds] = useState<number>(3);
  const [bulkQueue, setBulkQueue] = useState<DeliveryRecord[]>([]);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [isBulkPaused, setIsBulkPaused] = useState(false);
  const [bulkBanner, setBulkBanner] = useState<{ type: 'success' | 'warn' | 'error'; msg: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const pauseRef = useRef(false);
  const stopRef = useRef(false);
  const attachmentsRef = useRef<AttachedImage[]>([]);
  attachmentsRef.current = attachments;

  const isConnected = !!bridgeStatus?.connected;
  const connectedPhone = bridgeStatus?.phone || DEFAULT_SHOP_WHATSAPP;

  const checkWhatsApp = useCallback(async () => {
    try {
      const res = await fetchWhatsAppStatus();
      setBridgeStatus(res);
    } catch {
      // silent
    }
  }, []);

  const loadDirectoryAndOrders = useCallback(async () => {
    try {
      setLoadingDirectory(true);
      const [custRes, salesRes] = await Promise.all([
        fetchCustomers({ has_phone: true, page: 1, page_size: 500 }),
        fetchSales({ limit: 40 }).catch(() => [] as Sale[]),
      ]);
      setCustomers(custRes.items || []);
      setRecentOrders((salesRes || []).filter((s) => Boolean(s.customer_phone?.trim())));
    } catch (err) {
      console.error('Failed to load customers/orders:', err);
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    checkWhatsApp();
    loadDirectoryAndOrders();
  }, [checkWhatsApp, loadDirectoryAndOrders]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      attachmentsRef.current.forEach((a) => URL.revokeObjectURL(a.previewUrl));
    };
  }, []);

  // Switch default starter template gently if user hasn't customized caption yet
  const handleSwitchMode = (nextMode: StudioMode) => {
    if (nextMode === mode) return;
    const isDefaultProof = PROOF_TEMPLATES.some((t) => t.text === caption);
    const isDefaultAd = AD_TEMPLATES.some((t) => t.text === caption);
    if (!caption.trim() || isDefaultProof || isDefaultAd) {
      setCaption(nextMode === 'proof' ? PROOF_TEMPLATES[0].text : AD_TEMPLATES[0].text);
    }
    setMode(nextMode);
    setSingleResult(null);
    setBulkBanner(null);
  };

  // Add and upload image file(s)
  const addImageFiles = useCallback(
    async (rawFiles: File[], fromClipboard = false) => {
      if (!rawFiles.length) return;
      setAttachmentNotice(null);

      const accepted: AttachedImage[] = [];
      const errors: string[] = [];

      for (const rawFile of rawFiles) {
        if (rawFile.size > MAX_IMAGE_BYTES) {
          errors.push(`"${rawFile.name || 'Image'}" is larger than 15 MB.`);
          continue;
        }
        try {
          const normalized = await normalizeImageFile(rawFile, fromClipboard);
          const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const previewUrl = URL.createObjectURL(normalized);
          accepted.push({
            id: localId,
            file: normalized,
            previewUrl,
            filename: normalized.name,
            mimetype: normalized.type,
            size: normalized.size,
            uploading: true,
          });
        } catch (err: any) {
          errors.push(err?.message || 'Unsupported image file. Please attach JPEG or PNG.');
        }
      }

      if (errors.length > 0) {
        setAttachmentNotice({ type: 'error', msg: errors.join(' ') });
      } else if (fromClipboard && accepted.length > 0) {
        setAttachmentNotice({
          type: 'info',
          msg: `Pasted ${accepted.length} image${accepted.length > 1 ? 's' : ''} from clipboard!`,
        });
      }

      if (!accepted.length) return;

      setAttachments((prev) => [...prev, ...accepted]);

      // Upload each image once in the background so sending is instant
      for (const item of accepted) {
        try {
          const uploaded = await uploadWhatsAppMedia(item.file);
          setAttachments((prev) =>
            prev.map((a) =>
              a.id === item.id
                ? {
                    ...a,
                    mediaId: uploaded.media_id,
                    mimetype: uploaded.mimetype,
                    uploading: false,
                    error: undefined,
                  }
                : a
            )
          );
        } catch (err: any) {
          setAttachments((prev) =>
            prev.map((a) =>
              a.id === item.id
                ? {
                    ...a,
                    uploading: false,
                    error: err?.message || 'Upload failed',
                  }
                : a
            )
          );
        }
      }
    },
    []
  );

  // Global Ctrl+V clipboard image paste listener!
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === 'file' && it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) imageFiles.push(f);
        }
      }

      if (imageFiles.length > 0) {
        // Intercept only when clipboard contains image(s), leaving normal text paste untouched
        e.preventDefault();
        addImageFiles(imageFiles, true);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [addImageFiles]);

  // Button-triggered clipboard read (for mouse-only paste)
  const handlePasteButtonClick = async () => {
    setAttachmentNotice(null);
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      setAttachmentNotice({
        type: 'info',
        msg: 'Press Ctrl+V anywhere on this page to paste a copied image from CorelDRAW or Snipping Tool.',
      });
      return;
    }

    try {
      const clipItems = await navigator.clipboard.read();
      const files: File[] = [];
      for (const clipItem of clipItems) {
        const imgType = clipItem.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await clipItem.getType(imgType);
          const ext = imgType.includes('jpeg') ? 'jpg' : 'png';
          files.push(new File([blob], `pasted-${Date.now()}.${ext}`, { type: imgType }));
        }
      }
      if (files.length === 0) {
        setAttachmentNotice({
          type: 'info',
          msg: 'No image found on clipboard. Copy an image or take a screenshot first, then press Ctrl+V.',
        });
        return;
      }
      await addImageFiles(files, true);
    } catch {
      setAttachmentNotice({
        type: 'info',
        msg: 'Browser blocked direct clipboard button — simply press Ctrl+V on your keyboard to paste the image!',
      });
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        if (target.mediaId) deleteWhatsAppMedia(target.mediaId);
      }
      return prev.filter((a) => a.id !== id);
    });
  };

  const handleClearAttachments = () => {
    attachments.forEach((a) => {
      URL.revokeObjectURL(a.previewUrl);
      if (a.mediaId) deleteWhatsAppMedia(a.mediaId);
    });
    setAttachments([]);
    setAttachmentNotice(null);
  };

  // Ensure every attached image has a fresh media_id before sending
  const ensureUploadedMediaIds = async (): Promise<string[]> => {
    const ids: string[] = [];
    for (const item of attachmentsRef.current) {
      if (item.mediaId && !item.error) {
        ids.push(item.mediaId);
        continue;
      }
      setAttachments((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, uploading: true, error: undefined } : a))
      );
      const uploaded = await uploadWhatsAppMedia(item.file);
      setAttachments((prev) =>
        prev.map((a) =>
          a.id === item.id
            ? { ...a, mediaId: uploaded.media_id, uploading: false, error: undefined }
            : a
        )
      );
      ids.push(uploaded.media_id);
    }
    return ids;
  };

  // Normalized directory customers (deduped by sanitized phone)
  const directoryRecipients = useMemo<RecipientItem[]>(() => {
    const seen = new Set<string>();
    const list: RecipientItem[] = [];
    for (const c of customers) {
      const key = sanitizeWhatsAppNumber(c.phone);
      if (!key || key.length < 9 || seen.has(key)) continue;
      seen.add(key);
      list.push({
        key,
        name: (c.name || '').trim() || 'Customer',
        phone: c.phone || key,
        customerId: c.id,
        source: 'directory',
      });
    }
    return list;
  }, [customers]);

  const filteredDirectory = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return directoryRecipients;
    return directoryRecipients.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.key.includes(q.replace(/\D/g, '') || '__none__')
    );
  }, [directoryRecipients, customerSearch]);

  const filteredOrders = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return recentOrders;
    return recentOrders.filter(
      (s) =>
        (s.customer_name || '').toLowerCase().includes(q) ||
        (s.customer_phone || '').toLowerCase().includes(q) ||
        (s.bill_number || '').toLowerCase().includes(q)
    );
  }, [recentOrders, customerSearch]);

  const selectedBulkList = useMemo(() => Object.values(selectedBulkMap), [selectedBulkMap]);

  const toggleBulkRecipient = (r: RecipientItem) => {
    setSelectedBulkMap((prev) => {
      const next = { ...prev };
      if (next[r.key]) {
        delete next[r.key];
      } else {
        next[r.key] = r;
      }
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedBulkMap((prev) => {
      const next = { ...prev };
      filteredDirectory.forEach((r) => {
        next[r.key] = r;
      });
      return next;
    });
  };

  const handleSelectAllDirectory = () => {
    const next: Record<string, RecipientItem> = {};
    directoryRecipients.forEach((r) => {
      next[r.key] = r;
    });
    // Preserve any manually added numbers too
    selectedBulkList
      .filter((r) => r.source === 'manual')
      .forEach((r) => {
        next[r.key] = r;
      });
    setSelectedBulkMap(next);
  };

  const handleClearBulkSelection = () => {
    setSelectedBulkMap({});
  };

  const handleAddManualBulkNumbers = () => {
    const rawLines = manualBulkInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!rawLines.length) return;

    const added: RecipientItem[] = [];
    for (const token of rawLines) {
      // Support "Name - 0771234567" or just "0771234567"
      const parts = token.split(/\s*[-:]\s*/);
      let rawName = '';
      let rawPhone = token;
      if (parts.length >= 2 && /\d{7,}/.test(parts[parts.length - 1])) {
        rawPhone = parts[parts.length - 1];
        rawName = parts.slice(0, -1).join(' - ').trim();
      }
      const key = sanitizeWhatsAppNumber(rawPhone);
      if (key.length >= 9) {
        added.push({
          key,
          name: rawName || formatDisplayPhone(key),
          phone: rawPhone,
          source: 'manual',
        });
      }
    }

    if (added.length > 0) {
      setSelectedBulkMap((prev) => {
        const next = { ...prev };
        added.forEach((r) => {
          if (!next[r.key]) next[r.key] = r;
        });
        return next;
      });
      setManualBulkInput('');
      setShowManualBulkBox(false);
    }
  };

  const insertNameToken = () => {
    const el = captionRef.current;
    if (!el) {
      setCaption((prev) => `${prev}{name}`);
      return;
    }
    const start = el.selectionStart ?? caption.length;
    const end = el.selectionEnd ?? caption.length;
    const next = caption.slice(0, start) + '{name}' + caption.slice(end);
    setCaption(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + 6, start + 6);
    }, 0);
  };

  // Effective recipient for single proof mode
  const effectiveSingleRecipient = useMemo<RecipientItem | null>(() => {
    if (proofPickerTab === 'manual') {
      const key = sanitizeWhatsAppNumber(manualSinglePhone);
      if (key.length < 9) return null;
      return {
        key,
        name: manualSingleName.trim() || 'Customer',
        phone: manualSinglePhone.trim(),
        source: 'manual',
      };
    }
    return selectedProofRecipient;
  }, [proofPickerTab, manualSingleName, manualSinglePhone, selectedProofRecipient]);

  const previewSampleName =
    mode === 'proof'
      ? effectiveSingleRecipient?.name || 'Customer'
      : selectedBulkList[0]?.name || 'Customer';

  const previewCaptionText = useMemo(
    () => applyPersonalization(caption, previewSampleName).trim(),
    [caption, previewSampleName]
  );

  const canSendContent = attachments.length > 0 || caption.trim().length > 0;
  const anyUploading = attachments.some((a) => a.uploading);

  // Send single proof
  const handleSendSingleProof = async () => {
    if (!effectiveSingleRecipient) {
      setSingleResult({ success: false, msg: 'Please select a customer or enter a valid WhatsApp number.' });
      return;
    }
    if (!canSendContent) {
      setSingleResult({ success: false, msg: 'Attach a JPEG/PNG proof image or enter a message first.' });
      return;
    }
    if (!isConnected) {
      setIsConnectModalOpen(true);
      return;
    }

    try {
      setSendingSingle(true);
      setSingleResult(null);

      if (proofPickerTab === 'manual' && saveManualCustomer) {
        try {
          await saveCustomer({
            name: manualSingleName.trim() || null,
            phone: manualSinglePhone.trim(),
          });
          loadDirectoryAndOrders();
        } catch {
          // non-blocking
        }
      }

      const mediaIds = await ensureUploadedMediaIds();
      const personalized = applyPersonalization(caption, effectiveSingleRecipient.name).trim();

      await sendDirectWhatsAppMedia({
        phone: effectiveSingleRecipient.key,
        caption: personalized,
        media_ids: mediaIds,
      });

      setSingleResult({
        success: true,
        msg: `Sent to ${effectiveSingleRecipient.name} (${formatDisplayPhone(effectiveSingleRecipient.key)}) via WhatsApp!`,
      });
    } catch (err: any) {
      setSingleResult({
        success: false,
        msg: err?.message || 'Failed to send proof via WhatsApp.',
      });
    } finally {
      setSendingSingle(false);
    }
  };

  // Run bulk advertisement campaign sequentially with safe delay, pause, resume, stop
  const runBulkDelivery = async (targets: RecipientItem[]) => {
    if (!targets.length) {
      setBulkBanner({ type: 'error', msg: 'Select at least one customer to send the advertisement.' });
      return;
    }
    if (!canSendContent) {
      setBulkBanner({ type: 'error', msg: 'Attach a JPEG/PNG image or type your advertisement message first.' });
      return;
    }
    if (!isConnected) {
      setIsConnectModalOpen(true);
      return;
    }

    setBulkBanner(null);
    pauseRef.current = false;
    stopRef.current = false;
    setIsBulkPaused(false);
    setIsBulkRunning(true);

    const initialRecords: DeliveryRecord[] = targets.map((t) => ({
      key: t.key,
      name: t.name,
      phone: t.phone,
      status: 'queued',
    }));
    setBulkQueue(initialRecords);

    let mediaIds: string[] = [];
    try {
      mediaIds = await ensureUploadedMediaIds();
    } catch (err: any) {
      setBulkBanner({ type: 'error', msg: err?.message || 'Failed preparing attached image(s).' });
      setIsBulkRunning(false);
      return;
    }

    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < targets.length; i++) {
      // Wait while paused
      while (pauseRef.current && !stopRef.current) {
        await new Promise((r) => setTimeout(r, 250));
      }
      if (stopRef.current) break;

      const target = targets[i];
      setBulkQueue((prev) =>
        prev.map((rec) => (rec.key === target.key ? { ...rec, status: 'sending', error: undefined } : rec))
      );

      try {
        const personalized = applyPersonalization(caption, target.name).trim();
        await sendDirectWhatsAppMedia({
          phone: target.key,
          caption: personalized,
          media_ids: mediaIds,
        });
        sentCount++;
        setBulkQueue((prev) =>
          prev.map((rec) => (rec.key === target.key ? { ...rec, status: 'sent', error: undefined } : rec))
        );
      } catch (err: any) {
        failedCount++;
        setBulkQueue((prev) =>
          prev.map((rec) =>
            rec.key === target.key
              ? { ...rec, status: 'failed', error: err?.message || 'Delivery failed' }
              : rec
          )
        );
      }

      // Safe spacing delay between recipients (skips wait after last recipient)
      if (i < targets.length - 1 && !stopRef.current) {
        const waitMs = Math.max(1000, delaySeconds * 1000);
        const step = 250;
        for (let elapsed = 0; elapsed < waitMs; elapsed += step) {
          if (stopRef.current) break;
          while (pauseRef.current && !stopRef.current) {
            await new Promise((r) => setTimeout(r, 250));
          }
          await new Promise((r) => setTimeout(r, Math.min(step, waitMs - elapsed)));
        }
      }
    }

    setIsBulkRunning(false);
    setIsBulkPaused(false);

    if (stopRef.current) {
      setBulkBanner({
        type: 'warn',
        msg: `Campaign stopped. Sent: ${sentCount}, Failed: ${failedCount}.`,
      });
    } else if (failedCount === 0) {
      setBulkBanner({
        type: 'success',
        msg: `All ${sentCount} advertisement message${sentCount === 1 ? '' : 's'} delivered via WhatsApp!`,
      });
    } else {
      setBulkBanner({
        type: 'warn',
        msg: `Finished sending: ${sentCount} delivered, ${failedCount} failed. You can retry failed recipients below.`,
      });
    }
  };

  const handleTogglePause = () => {
    pauseRef.current = !pauseRef.current;
    setIsBulkPaused(pauseRef.current);
  };

  const handleStopBulk = () => {
    stopRef.current = true;
    pauseRef.current = false;
    setIsBulkPaused(false);
  };

  const handleRetryFailed = () => {
    const failedTargets: RecipientItem[] = bulkQueue
      .filter((r) => r.status === 'failed')
      .map((r) => ({
        key: r.key,
        name: r.name,
        phone: r.phone,
        source: 'directory',
      }));
    if (failedTargets.length > 0) {
      runBulkDelivery(failedTargets);
    }
  };

  const bulkStats = useMemo(() => {
    let sent = 0;
    let failed = 0;
    let remaining = 0;
    bulkQueue.forEach((r) => {
      if (r.status === 'sent') sent++;
      else if (r.status === 'failed') failed++;
      else remaining++;
    });
    const total = bulkQueue.length;
    const pct = total > 0 ? Math.round(((sent + failed) / total) * 100) : 0;
    return { sent, failed, remaining, total, pct };
  }, [bulkQueue]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
            <ImagePlus className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
              <span>WhatsApp Proofs &amp; Bulk Advertisements</span>
              <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold">
                Ctrl+V Paste Ready
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Copy-paste or upload JPEG/PNG proofs for customers, or send illustrated advertisements to bulk customers with text below.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setIsConnectModalOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition shadow-sm border ${
              isConnected
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 ring-2 ring-amber-400/40'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>{isConnected ? `WhatsApp: ${connectedPhone}` : `Link WhatsApp (${DEFAULT_SHOP_WHATSAPP})`}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleSwitchMode('proof')}
          disabled={isBulkRunning}
          className={`flex items-center gap-3.5 p-4 rounded-2xl border-2 text-left transition shadow-sm ${
            mode === 'proof'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-emerald-600/20'
              : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40'
          } disabled:opacity-60`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              mode === 'proof' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <FileImage className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-sm">Send Design Proof (Single Customer)</div>
            <div className={`text-xs mt-0.5 ${mode === 'proof' ? 'text-emerald-100' : 'text-slate-500'}`}>
              Copy-paste (Ctrl+V) or upload proof images &amp; send straight to one customer.
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchMode('bulk')}
          disabled={isBulkRunning}
          className={`flex items-center gap-3.5 p-4 rounded-2xl border-2 text-left transition shadow-sm ${
            mode === 'bulk'
              ? 'bg-slate-900 text-white border-slate-900 shadow-slate-900/20'
              : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
          } disabled:opacity-60`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              mode === 'bulk' ? 'bg-emerald-500/25 text-emerald-300' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-sm">Bulk Advertisement Broadcast</div>
            <div className={`text-xs mt-0.5 ${mode === 'bulk' ? 'text-slate-300' : 'text-slate-500'}`}>
              Attach JPEG/PNG poster + type ad message below, then send to multiple customers.
            </div>
          </div>
        </button>
      </div>

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Image Attachment + Caption + Live WhatsApp Preview */}
        <div className="lg:col-span-7 space-y-4">
          {/* Step 1: Image Attachment Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center font-bold">
                    1
                  </span>
                  <span>
                    {mode === 'proof'
                      ? 'Attach Proof Image(s) — Paste or Upload'
                      : 'Attach Advertisement Image (JPEG / PNG)'}
                  </span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Copy a screenshot or artwork (CorelDRAW / Snipping Tool) and press <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px] font-bold text-slate-700">Ctrl+V</kbd>, or drop/upload JPEG or PNG files.
                </p>
              </div>
              {attachments.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAttachments}
                  disabled={isBulkRunning}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition disabled:opacity-50"
                >
                  Clear All ({attachments.length})
                </button>
              )}
            </div>

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                if (isBulkRunning) return;
                const dropped = Array.from(e.dataTransfer.files || []);
                addImageFiles(dropped, false);
              }}
              className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
                isDraggingOver
                  ? 'border-emerald-500 bg-emerald-50/80'
                  : 'border-slate-300 bg-slate-50/80 hover:border-emerald-400'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                multiple
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  addImageFiles(files, false);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <div className="flex flex-col items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-emerald-600">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-xs text-slate-600 font-medium">
                  Drag &amp; drop JPEG / PNG here, or use the buttons below
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={isBulkRunning}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload JPEG / PNG</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBulkRunning}
                    onClick={handlePasteButtonClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold transition disabled:opacity-50"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste from Clipboard (Ctrl+V)</span>
                  </button>
                </div>
              </div>
            </div>

            {attachmentNotice && (
              <div
                className={`p-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 ${
                  attachmentNotice.type === 'error'
                    ? 'bg-rose-50 border border-rose-200 text-rose-800'
                    : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  {attachmentNotice.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  )}
                  <span>{attachmentNotice.msg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachmentNotice(null)}
                  className="p-0.5 rounded hover:bg-black/5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Attached Thumbnails */}
            {attachments.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                {attachments.map((img, idx) => (
                  <div
                    key={img.id}
                    className="group relative bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm"
                  >
                    <div
                      onClick={() => setLightboxImage(img)}
                      className="aspect-[4/3] bg-slate-100 cursor-pointer overflow-hidden relative"
                      title="Click to preview full size"
                    >
                      <img
                        src={img.previewUrl}
                        alt={img.filename}
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 bg-white/95 text-slate-900 px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 shadow">
                          <Eye className="w-3 h-3" />
                          Preview
                        </span>
                      </div>
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-bold">
                        #{idx + 1} • {img.mimetype === 'image/png' ? 'PNG' : 'JPEG'}
                      </span>
                    </div>

                    <div className="p-2 flex items-center justify-between gap-1.5 bg-white">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-slate-800 truncate">
                          {img.filename}
                        </div>
                        <div className="text-[10px] flex items-center gap-1.5">
                          <span className="text-slate-400 font-mono">{formatBytes(img.size)}</span>
                          {img.uploading ? (
                            <span className="text-amber-600 font-semibold inline-flex items-center gap-0.5">
                              <Loader2 className="w-2.5 h-2.5 animate-spin" />
                              Uploading
                            </span>
                          ) : img.error ? (
                            <span className="text-rose-600 font-semibold truncate">{img.error}</span>
                          ) : (
                            <span className="text-emerald-600 font-bold">Ready</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBulkRunning}
                        onClick={() => handleRemoveAttachment(img.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 disabled:opacity-40"
                        title="Remove image"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Typed Message / Advertisement Below Image */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center font-bold">
                  2
                </span>
                <span>
                  {mode === 'proof'
                    ? 'Message Typed Below Proof Image'
                    : 'Advertisement Text Typed Below Image'}
                </span>
              </h2>
              <button
                type="button"
                onClick={insertNameToken}
                disabled={isBulkRunning}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold transition"
                title="Automatically inserts each customer's name when sending"
              >
                <Plus className="w-3 h-3" />
                <span>Insert {'{name}'}</span>
              </button>
            </div>

            {/* Quick Template Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 font-semibold mr-1">Quick templates:</span>
              {(mode === 'proof' ? PROOF_TEMPLATES : AD_TEMPLATES).map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  disabled={isBulkRunning}
                  onClick={() => setCaption(tpl.text)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 border border-slate-200 text-[11px] font-semibold text-slate-700 transition"
                >
                  {tpl.label}
                </button>
              ))}
              {caption.trim() && (
                <button
                  type="button"
                  disabled={isBulkRunning}
                  onClick={() => setCaption('')}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition"
                >
                  Clear text
                </button>
              )}
            </div>

            <textarea
              ref={captionRef}
              rows={5}
              disabled={isBulkRunning}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                mode === 'proof'
                  ? 'Type your proof message to appear below the image (e.g. "Hi {name}, please check this proof and confirm...")'
                  : 'Type your advertisement text here — it will be sent directly below the attached JPEG/PNG image...'
              }
              className="w-full px-3.5 py-2.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-xl text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 select-text"
            />

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Tip: Use <code className="px-1 py-0.5 rounded bg-slate-100 font-mono text-slate-700">{'{name}'}</code> to greet each customer by name automatically.
              </span>
              <span className="font-mono">{caption.length} chars</span>
            </div>
          </div>

          {/* Live WhatsApp Bubble Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>WhatsApp Preview (as customer sees it)</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Sample: <b className="text-slate-600">{previewSampleName}</b>
              </span>
            </div>

            <div className="bg-[#EFEAE2] p-4 rounded-2xl border border-slate-300/80">
              <div className="max-w-sm ml-auto bg-[#D9FDD3] rounded-2xl rounded-tr-sm shadow-sm overflow-hidden border border-emerald-200/80">
                {attachments.length > 0 && (
                  <div className="p-1.5 space-y-1">
                    {attachments.map((img) => (
                      <div key={img.id} className="rounded-xl overflow-hidden bg-white/80">
                        <img
                          src={img.previewUrl}
                          alt={img.filename}
                          className="w-full max-h-60 object-contain"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {previewCaptionText ? (
                  <div className="px-3 py-2 text-xs text-slate-900 whitespace-pre-line leading-relaxed">
                    {previewCaptionText}
                  </div>
                ) : attachments.length === 0 ? (
                  <div className="px-3 py-4 text-xs text-slate-500 italic text-center">
                    Attach an image or type a message above to preview it here.
                  </div>
                ) : null}

                <div className="px-3 pb-1.5 flex items-center justify-end gap-1 text-[10px] text-emerald-900/60">
                  <span>Now</span>
                  <span>✓✓</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Customer Selection & Delivery Controls */}
        <div className="lg:col-span-5 space-y-4">
          {!isConnected && (
            <div className="bg-amber-50 border border-amber-300 p-4 rounded-2xl flex items-center justify-between gap-3 text-xs text-amber-950 shadow-sm">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">WhatsApp {DEFAULT_SHOP_WHATSAPP} not linked</div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Link your shop WhatsApp once to send proofs &amp; bulk ads automatically.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConnectModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 flex items-center gap-1 transition"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Link</span>
              </button>
            </div>
          )}

          {/* SINGLE CUSTOMER PROOF SELECTOR */}
          {mode === 'proof' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center font-bold">
                    3
                  </span>
                  <span>Select Customer for Proof</span>
                </h2>
                <button
                  type="button"
                  onClick={loadDirectoryAndOrders}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  Refresh
                </button>
              </div>

              {/* Sub-tabs: Saved Customers | Recent Orders | Manual Number */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setProofPickerTab('customers')}
                  className={`py-1.5 rounded-lg transition ${
                    proofPickerTab === 'customers'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Customers ({directoryRecipients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProofPickerTab('orders')}
                  className={`py-1.5 rounded-lg transition ${
                    proofPickerTab === 'orders'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Recent Orders
                </button>
                <button
                  type="button"
                  onClick={() => setProofPickerTab('manual')}
                  className={`py-1.5 rounded-lg transition ${
                    proofPickerTab === 'manual'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  + New Number
                </button>
              </div>

              {proofPickerTab !== 'manual' ? (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder={
                        proofPickerTab === 'orders'
                          ? 'Search recent orders by bill #, name, or phone...'
                          : 'Search saved customers by name or WhatsApp...'
                      }
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 focus:bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {loadingDirectory ? (
                      <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        <span>Loading customers...</span>
                      </div>
                    ) : proofPickerTab === 'customers' ? (
                      filteredDirectory.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          No customers with WhatsApp numbers matched.
                        </div>
                      ) : (
                        filteredDirectory.map((cust) => {
                          const isSelected = selectedProofRecipient?.key === cust.key;
                          return (
                            <button
                              key={cust.key}
                              type="button"
                              onClick={() => {
                                setSelectedProofRecipient(cust);
                                setSingleResult(null);
                              }}
                              className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition ${
                                isSelected
                                  ? 'bg-emerald-50 text-emerald-950'
                                  : 'bg-white hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate flex items-center gap-1.5">
                                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate">{cust.name}</span>
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 mt-0.5 pl-5">
                                  {formatDisplayPhone(cust.phone)}
                                </div>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                                  isSelected
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                              </div>
                            </button>
                          );
                        })
                      )
                    ) : filteredOrders.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        No recent orders with customer phone numbers found.
                      </div>
                    ) : (
                      filteredOrders.map((sale) => {
                        const key = sanitizeWhatsAppNumber(sale.customer_phone);
                        const isSelected =
                          selectedProofRecipient?.key === key &&
                          selectedProofRecipient?.billNumber === sale.bill_number;
                        return (
                          <button
                            key={sale.id}
                            type="button"
                            onClick={() => {
                              setSelectedProofRecipient({
                                key,
                                name: (sale.customer_name || '').trim() || 'Customer',
                                phone: sale.customer_phone || key,
                                source: 'order',
                                billNumber: sale.bill_number,
                              });
                              setSingleResult(null);
                            }}
                            className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition ${
                              isSelected
                                ? 'bg-emerald-50 text-emerald-950'
                                : 'bg-white hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">
                                {sale.customer_name || 'Walk-in Customer'}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                <span className="font-mono font-semibold text-emerald-700">
                                  #{sale.bill_number}
                                </span>
                                <span className="font-mono">{formatDisplayPhone(sale.customer_phone)}</span>
                              </div>
                              {(sale.items || []).length > 0 && (
                                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                  {(sale.items || []).map((i) => i.description).join(', ')}
                                </div>
                              )}
                            </div>
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                                isSelected
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Customer Name (optional)
                    </label>
                    <input
                      type="text"
                      value={manualSingleName}
                      onChange={(e) => setManualSingleName(e.target.value)}
                      placeholder="e.g. Dilshan Hardware"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      WhatsApp Number
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        value={manualSinglePhone}
                        onChange={(e) => setManualSinglePhone(e.target.value)}
                        placeholder="e.g. 077 8683088"
                        className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveManualCustomer}
                      onChange={(e) => setSaveManualCustomer(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Save this customer to directory automatically</span>
                  </label>
                </div>
              )}

              {/* Selected Customer Summary Pill */}
              {effectiveSingleRecipient && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">
                      Sending Proof To
                    </div>
                    <div className="font-extrabold text-emerald-950 truncate">
                      {effectiveSingleRecipient.name}
                    </div>
                    <div className="font-mono text-[11px] text-emerald-800">
                      {formatDisplayPhone(effectiveSingleRecipient.key)}
                      {effectiveSingleRecipient.billNumber
                        ? ` • #${effectiveSingleRecipient.billNumber}`
                        : ''}
                    </div>
                  </div>
                  {proofPickerTab !== 'manual' && (
                    <button
                      type="button"
                      onClick={() => setSelectedProofRecipient(null)}
                      className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {singleResult && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                    singleResult.success
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {singleResult.success ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                  )}
                  <span>{singleResult.msg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={sendingSingle || anyUploading || !effectiveSingleRecipient || !canSendContent}
                onClick={handleSendSingleProof}
                className={`w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-bold text-sm shadow-md transition ${
                  sendingSingle || anyUploading || !effectiveSingleRecipient || !canSendContent
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25'
                }`}
              >
                {sendingSingle ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Proof via WhatsApp...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                    <span>
                      Send Proof{attachments.length > 0 ? ` (${attachments.length} image${attachments.length > 1 ? 's' : ''})` : ''} via WhatsApp
                    </span>
                  </>
                )}
              </button>
            </div>
          ) : (
            /* BULK ADVERTISEMENT CUSTOMER SELECTOR & CAMPAIGN RUNNER */
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] flex items-center justify-center font-bold">
                    3
                  </span>
                  <span>Select Customers (Bulk)</span>
                </h2>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                  {selectedBulkList.length} selected
                </span>
              </div>

              {/* Search & Selection Toolbar */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    disabled={isBulkRunning}
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Filter customers by name or phone..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 focus:bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  <button
                    type="button"
                    disabled={isBulkRunning || directoryRecipients.length === 0}
                    onClick={handleSelectAllDirectory}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition disabled:opacity-40"
                  >
                    Select All ({directoryRecipients.length})
                  </button>
                  {customerSearch.trim() && (
                    <button
                      type="button"
                      disabled={isBulkRunning || filteredDirectory.length === 0}
                      onClick={handleSelectAllFiltered}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition disabled:opacity-40"
                    >
                      Select Filtered ({filteredDirectory.length})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBulkRunning}
                    onClick={() => setShowManualBulkBox((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Numbers</span>
                  </button>
                  {selectedBulkList.length > 0 && (
                    <button
                      type="button"
                      disabled={isBulkRunning}
                      onClick={handleClearBulkSelection}
                      className="ml-auto px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Manual Extra Numbers Drawer */}
              {showManualBulkBox && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Paste extra phone numbers (comma or new line; optional &quot;Name - 077...&quot;):
                  </label>
                  <textarea
                    rows={3}
                    value={manualBulkInput}
                    onChange={(e) => setManualBulkInput(e.target.value)}
                    placeholder={'0771234567, 0719876543\nNimal Traders - 0765554433'}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 select-text"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowManualBulkBox(false)}
                      className="px-2.5 py-1 rounded-lg text-xs text-slate-600 hover:bg-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleAddManualBulkNumbers}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Add to List
                    </button>
                  </div>
                </div>
              )}

              {/* Multi-Select Directory List */}
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {loadingDirectory ? (
                  <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>Loading saved customers...</span>
                  </div>
                ) : filteredDirectory.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No saved customers with phone numbers found. Use &quot;Add Numbers&quot; above.
                  </div>
                ) : (
                  filteredDirectory.map((cust) => {
                    const checked = Boolean(selectedBulkMap[cust.key]);
                    return (
                      <button
                        key={cust.key}
                        type="button"
                        disabled={isBulkRunning}
                        onClick={() => toggleBulkRecipient(cust)}
                        className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition ${
                          checked ? 'bg-emerald-50/80 text-emerald-950' : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {cust.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {formatDisplayPhone(cust.phone)}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Manual additions pills if any */}
              {selectedBulkList.some((r) => r.source === 'manual') && (
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Manually Added Recipients
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedBulkList
                      .filter((r) => r.source === 'manual')
                      .map((r) => (
                        <span
                          key={r.key}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700"
                        >
                          <span>{r.name}</span>
                          <button
                            type="button"
                            disabled={isBulkRunning}
                            onClick={() => toggleBulkRecipient(r)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                  </div>
                </div>
              )}

              {/* Delay selector (anti-spam safety) */}
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Gap between sends:</span>
                </div>
                <div className="flex items-center gap-1">
                  {[
                    { sec: 2, label: '2s' },
                    { sec: 3, label: '3s (Safe)' },
                    { sec: 5, label: '5s' },
                  ].map((opt) => (
                    <button
                      key={opt.sec}
                      type="button"
                      disabled={isBulkRunning}
                      onClick={() => setDelaySeconds(opt.sec)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                        delaySeconds === opt.sec
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {bulkBanner && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                    bulkBanner.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                      : bulkBanner.type === 'warn'
                      ? 'bg-amber-50 border border-amber-200 text-amber-900'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {bulkBanner.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{bulkBanner.msg}</span>
                </div>
              )}

              {/* Action Controls */}
              {!isBulkRunning ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={anyUploading || selectedBulkList.length === 0 || !canSendContent}
                    onClick={() => runBulkDelivery(selectedBulkList)}
                    className={`w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-bold text-sm shadow-md transition ${
                      anyUploading || selectedBulkList.length === 0 || !canSendContent
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      Send Advertisement to {selectedBulkList.length} Customer
                      {selectedBulkList.length === 1 ? '' : 's'}
                    </span>
                  </button>

                  {bulkStats.failed > 0 && (
                    <button
                      type="button"
                      onClick={handleRetryFailed}
                      className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retry Failed ({bulkStats.failed})</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="flex-1 flex items-center justify-center gap-1.5 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition"
                  >
                    {isBulkPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                    <span>{isBulkPaused ? 'Resume' : 'Pause'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStopBulk}
                    className="flex-1 flex items-center justify-center gap-1.5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop Campaign</span>
                  </button>
                </div>
              )}

              {/* Live Bulk Delivery Log */}
              {bulkQueue.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Delivery Progress ({bulkStats.pct}%)</span>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-emerald-700">✓ {bulkStats.sent}</span>
                      {bulkStats.failed > 0 && (
                        <span className="text-rose-600">✗ {bulkStats.failed}</span>
                      )}
                      {bulkStats.remaining > 0 && (
                        <span className="text-slate-500">… {bulkStats.remaining}</span>
                      )}
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${bulkStats.pct}%` }}
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl text-xs">
                    {bulkQueue.map((rec) => (
                      <div key={rec.key} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{rec.name}</div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {formatDisplayPhone(rec.phone)}
                          </div>
                          {rec.error && (
                            <div className="text-[10px] text-rose-600 truncate mt-0.5">
                              {rec.error}
                            </div>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            rec.status === 'sent'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rec.status === 'failed'
                              ? 'bg-rose-100 text-rose-800'
                              : rec.status === 'sending'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {rec.status === 'sending'
                            ? 'Sending...'
                            : rec.status === 'sent'
                            ? 'Sent ✓'
                            : rec.status === 'failed'
                            ? 'Failed'
                            : 'Queued'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between text-xs">
              <span className="font-bold truncate">
                {lightboxImage.filename} ({formatBytes(lightboxImage.size)})
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[80vh] overflow-auto">
              <img
                src={lightboxImage.previewUrl}
                alt={lightboxImage.filename}
                className="max-w-full max-h-[72vh] object-contain rounded-lg shadow"
              />
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp QR Connect Modal */}
      <WhatsAppConnectModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onConnected={() => {
          checkWhatsApp();
        }}
      />
    </div>
  );
};
