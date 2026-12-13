'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Sale } from '../types';
import { Printer, X, CheckCircle, Sliders, Type, Edit3, Wallet } from 'lucide-react';
import { WhatsAppActionModal } from './WhatsAppActionModal';
import { EditBillModal } from './EditBillModal';
import { CollectPaymentModal } from './CollectPaymentModal';
import {
  DEFAULT_SHOP_NAME,
  DEFAULT_SHOP_ADDRESS,
  DEFAULT_SHOP_WHATSAPP,
  DEFAULT_SHOP_TEL,
  GOOGLE_REVIEW_URL,
  GOOGLE_REVIEW_SHORT_URL,
} from '../services/whatsapp';

interface ReceiptModalProps {
  sale: Sale | null;
  onClose: () => void;
  onSaleUpdated?: (updated: Sale) => void;
}

type RollSize = '80mm' | '58mm';
export type ReceiptFontMode = 'dual' | 'poppins' | 'mono';

const FONT_A_POPPINS = "var(--font-poppins), 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const FONT_B_MONO = "'Consolas', 'Courier New', 'Courier', 'Lucida Console', Monaco, monospace";

const FONT_PRESETS: { id: ReceiptFontMode; label: string; desc: string }[] = [
  {
    id: 'dual',
    label: 'Poppins + Font B (Dual)',
    desc: 'Font A (Poppins bold for Store Name & Totals) + Font B (Thermal Mono for items & prices)',
  },
  {
    id: 'poppins',
    label: 'All Poppins',
    desc: 'Clean modern sans-serif typography across receipt',
  },
  {
    id: 'mono',
    label: 'Classic Thermal (Mono)',
    desc: 'Standard cash-register monospace layout',
  },
];

/** Extra paper fed after the footer so the auto-cutter does not cut through text. */
const CUT_FEED_MM = 4;
const PX_TO_MM = 25.4 / 96;

interface BodyProps {
  sale: Sale;
  formattedDate: string;
  rollSize: RollSize;
  fontMode: ReceiptFontMode;
  /** true = pure black, compact layout for the thermal print-out */
  print?: boolean;
}

const ReceiptBody: React.FC<BodyProps> = ({ sale, formattedDate, rollSize, fontMode, print }) => {
  const muted = print ? 'text-black' : 'text-slate-600';
  const soft = print ? 'text-black' : 'text-slate-700';
  const rule = print ? 'border-black' : 'border-slate-500';
  const solidRule = print ? 'border-black' : 'border-slate-800';
  const rowPad = print ? 'py-1' : 'py-1.5';
  const is58 = rollSize === '58mm';

  // Font A = Display & Highlights (Poppins); Font B = High-density thermal items & numbers (Monospace)
  const fontA = fontMode === 'mono' ? FONT_B_MONO : FONT_A_POPPINS;
  const fontB = fontMode === 'poppins' ? FONT_A_POPPINS : FONT_B_MONO;

  const totalAmt = Number(sale.total || 0);
  const advAmt = Number(sale.advance_paid || 0);
  const paidAmt =
    sale.paid_amount !== undefined && sale.paid_amount !== null
      ? Number(sale.paid_amount)
      : totalAmt;
  const balAmt = Number(sale.balance_due || 0);
  const tenderedAmt =
    sale.tendered_amount !== undefined && sale.tendered_amount !== null
      ? Number(sale.tendered_amount)
      : null;
  const changeAmt = Number(sale.change_amount || 0);
  const showAdvanceDetails = balAmt > 0 || advAmt > 0 || paidAmt < totalAmt;
  const showTenderedChange =
    tenderedAmt !== null && (tenderedAmt > 0 || changeAmt > 0);

  const qrBlock = (sizeMm: number, sizePx: number, captionPx: number) => {
    const inner = (
      <div
        className="flex flex-col items-center text-center"
        style={print ? { width: `${sizeMm}mm` } : { width: `${sizePx}px` }}
      >
        <img
          src="/google-review-qr.png"
          alt="Scan to leave a Google Review"
          loading="eager"
          decoding="sync"
          style={
            print
              ? {
                  width: `${sizeMm}mm`,
                  height: `${sizeMm}mm`,
                  display: 'block',
                  imageRendering: 'pixelated',
                }
              : {
                  width: sizePx,
                  height: sizePx,
                  display: 'block',
                  imageRendering: 'pixelated',
                }
          }
          className={print ? '' : 'bg-white'}
        />
        <p
          className={`mt-0.5 leading-[1.15] ${print ? 'text-black' : 'text-slate-700'}`}
          style={{ fontFamily: FONT_A_POPPINS, fontSize: `${captionPx}px` }}
        >
          Scan to leave us
          <br />a Google Review!
        </p>
      </div>
    );

    if (print) return inner;
    return (
      <a
        href={GOOGLE_REVIEW_URL}
        target="_blank"
        rel="noopener noreferrer"
        title={`Open Google Review (${GOOGLE_REVIEW_SHORT_URL})`}
        className="block hover:opacity-90 transition"
      >
        {inner}
      </a>
    );
  };

  return (
    <>
      {/* Header: QR + Review Caption (Left) | Shop Info + Bill/Customer Meta (Right) */}
      <div className={`pb-1.5 border-b border-dashed ${rule}`}>
        {is58 ? (
          <div className="space-y-1">
            <div className="flex items-start gap-1.5">
              <div className="shrink-0">{qrBlock(16.5, 62, print ? 7 : 7.5)}</div>
              <div className="flex-1 min-w-0 text-left">
                <h2
                  className={`font-bold leading-[1.1] tracking-tight ${print ? 'text-black' : 'text-slate-900'}`}
                  style={{ fontFamily: FONT_A_POPPINS, fontSize: print ? '12.5px' : '12.5px' }}
                >
                  {DEFAULT_SHOP_NAME}
                </h2>
                <p
                  className={`leading-tight mt-0.5 ${soft}`}
                  style={{ fontFamily: FONT_A_POPPINS, fontSize: print ? '7.2px' : '7.5px' }}
                >
                  {DEFAULT_SHOP_ADDRESS}
                </p>
                <div
                  className={`mt-1 flex flex-col gap-0.5 font-semibold leading-none ${print ? 'text-black' : 'text-slate-900'}`}
                  style={{ fontFamily: FONT_A_POPPINS, fontSize: print ? '8.5px' : '8.5px' }}
                >
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <svg className="w-[10px] h-[10px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21z" />
                      <path d="M9.5 8.5c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.6s1.1 3 1.3 3.2c.2.2 2.2 3.5 5.4 4.7 2.6 1 3.2.8 3.8.8.6-.1 1.9-.8 2.1-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4l-1.9-.9c-.3-.1-.5-.2-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2z" fill="currentColor" stroke="none" />
                    </svg>
                    <span>{DEFAULT_SHOP_WHATSAPP}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <svg className="w-[10px] h-[10px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9.5" />
                      <path d="M9.2 7.8c.3-.3.8-.3 1.1 0l1.1 1.1c.3.3.3.8 0 1.1l-.7.7c.6 1.2 1.5 2.1 2.7 2.7l.7-.7c.3-.3.8-.3 1.1 0l1.1 1.1c.3.3.3.8 0 1.1l-.6.6c-.8.8-2 1-3 .5-2.2-1.1-4.1-3-5.2-5.2-.5-1-.3-2.2.5-3l.6-.6z" />
                    </svg>
                    <span>{DEFAULT_SHOP_TEL}</span>
                  </span>
                </div>
              </div>
            </div>

            <div
              className={`pt-1 border-t border-dashed ${rule} text-[0.82em] leading-tight space-y-0.5`}
              style={{ fontFamily: fontB }}
            >
              <div className="flex justify-between items-baseline gap-1">
                <span className={muted}>Bill No:</span>
                <span className="font-bold whitespace-nowrap" style={{ fontFamily: fontA }}>
                  {sale.bill_number}
                </span>
              </div>
              {sale.customer_name && (
                <div className="flex justify-between items-baseline gap-1">
                  <span className={muted}>Customer:</span>
                  <span className="font-bold uppercase text-right break-words" style={{ fontFamily: fontA }}>
                    {sale.customer_name}
                  </span>
                </div>
              )}
              {sale.customer_phone && (
                <div className="flex justify-between items-baseline gap-1">
                  <span className={muted}>WhatsApp:</span>
                  <span className="font-bold whitespace-nowrap" style={{ fontFamily: fontB }}>
                    {sale.customer_phone}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            {/* Left Column: Crisp Google Review QR Code + Caption directly underneath */}
            <div className="shrink-0">{qrBlock(22.5, 86, print ? 7.8 : 8.5)}</div>

            {/* Right Column: Shop Info on top + dashed separator + Bill/Customer Meta below */}
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="text-left">
                <h2
                  className={`font-bold leading-[1.06] tracking-tight whitespace-nowrap ${
                    print ? 'text-black' : 'text-slate-900'
                  }`}
                  style={{
                    fontFamily: FONT_A_POPPINS,
                    fontSize: print ? '17.2px' : '18.5px',
                  }}
                >
                  {DEFAULT_SHOP_NAME}
                </h2>
                <p
                  className={`leading-tight mt-0.5 whitespace-nowrap ${
                    print ? 'text-black' : 'text-slate-700'
                  }`}
                  style={{
                    fontFamily: FONT_A_POPPINS,
                    fontSize: print ? '8.5px' : '9px',
                  }}
                >
                  {DEFAULT_SHOP_ADDRESS}
                </p>

                {/* WhatsApp & Tel row with crisp icons */}
                <div
                  className={`mt-1 flex items-center justify-between gap-1 font-semibold leading-none ${
                    print ? 'text-black' : 'text-slate-900'
                  }`}
                  style={{
                    fontFamily: FONT_A_POPPINS,
                    fontSize: print ? '11.2px' : '11.6px',
                  }}
                >
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <svg
                      style={{ width: print ? '12px' : '13px', height: print ? '12px' : '13px' }}
                      className="shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21z" />
                      <path
                        d="M9.5 8.5c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.6s1.1 3 1.3 3.2c.2.2 2.2 3.5 5.4 4.7 2.6 1 3.2.8 3.8.8.6-.1 1.9-.8 2.1-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4l-1.9-.9c-.3-.1-.5-.2-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2z"
                        fill="currentColor"
                        stroke="none"
                      />
                    </svg>
                    <span>{DEFAULT_SHOP_WHATSAPP}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <svg
                      style={{ width: print ? '12px' : '13px', height: print ? '12px' : '13px' }}
                      className="shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="9.5" />
                      <path d="M9.2 7.8c.3-.3.8-.3 1.1 0l1.1 1.1c.3.3.3.8 0 1.1l-.7.7c.6 1.2 1.5 2.1 2.7 2.7l.7-.7c.3-.3.8-.3 1.1 0l1.1 1.1c.3.3.3.8 0 1.1l-.6.6c-.8.8-2 1-3 .5-2.2-1.1-4.1-3-5.2-5.2-.5-1-.3-2.2.5-3l.6-.6z" />
                    </svg>
                    <span>{DEFAULT_SHOP_TEL}</span>
                  </span>
                </div>
              </div>

              {/* Dashed separator inside right column */}
              <div className={`my-1.5 border-t border-dashed ${rule}`} />

              {/* Bill No, Customer & WhatsApp compactly aligned beside the QR */}
              <div
                className="leading-tight space-y-[3px]"
                style={{ fontFamily: fontB, fontSize: print ? '11.2px' : '11.5px' }}
              >
                <div className="flex justify-between items-baseline gap-1">
                  <span className={`shrink-0 ${muted}`}>Bill No:</span>
                  <span
                    className={`font-bold whitespace-nowrap text-right ${print ? 'text-black' : 'text-slate-900'}`}
                    style={{ fontFamily: fontA, fontSize: print ? '11.6px' : '12px' }}
                  >
                    {sale.bill_number}
                  </span>
                </div>
                {sale.customer_name && (
                  <div className="flex justify-between items-baseline gap-1">
                    <span className={`shrink-0 ${muted}`}>Customer:</span>
                    <span
                      className={`font-bold uppercase tracking-tight text-right break-words min-w-0 ${
                        print ? 'text-black' : 'text-slate-900'
                      }`}
                      style={{ fontFamily: fontA, fontSize: print ? '12px' : '12.2px' }}
                    >
                      {sale.customer_name}
                    </span>
                  </div>
                )}
                {sale.customer_phone && (
                  <div className="flex justify-between items-baseline gap-1">
                    <span className={`shrink-0 ${muted}`}>WhatsApp:</span>
                    <span
                      className={`font-bold whitespace-nowrap text-right ${print ? 'text-black' : 'text-slate-900'}`}
                      style={{ fontFamily: fontB, fontSize: print ? '12px' : '12.2px' }}
                    >
                      {sale.customer_phone}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Receipt Title */}
      <div
        className={`text-center font-semibold py-1 border-b border-dashed ${rule} leading-tight ${
          print ? 'text-black' : 'text-slate-900'
        }`}
        style={{ fontFamily: fontA, fontSize: print ? '15.2px' : '15.5px' }}
      >
        {balAmt > 0 ? 'Advance / Order Bill' : 'Cash Receipt'}
      </div>

      {/* Date & Payment */}
      <div
        className={`py-1.5 border-b border-dashed ${rule} leading-snug space-y-0.5`}
        style={{ fontFamily: fontB, fontSize: print ? '13.8px' : '13.5px' }}
      >
        <div className="flex justify-between items-baseline gap-2">
          <span className={muted}>Date:</span>
          <span className="text-right">{formattedDate}</span>
        </div>
        <div className="flex justify-between items-baseline gap-2">
          <span className={muted}>Payment:</span>
          <span className="uppercase font-bold text-right">{sale.payment_method}</span>
        </div>
      </div>

      {/* Line items */}
      <div className={`py-1.5 border-b border-dashed ${rule}`}>
        {is58 ? (
          <div className="space-y-1.5">
            {sale.items.map((item, idx) => (
              <div key={idx} className="text-[0.9em] leading-tight">
                <div
                  className="font-bold text-[1.06em] break-words"
                  style={{ fontFamily: fontA }}
                >
                  {item.description}
                </div>
                <div
                  className="flex justify-between text-[0.88em]"
                  style={{ fontFamily: fontB, fontVariantNumeric: 'tabular-nums' }}
                >
                  <span>
                    {Number(item.quantity)} x {Number(item.unit_price).toFixed(2)}
                  </span>
                  <span className="font-bold">{Number(item.line_total).toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full text-left table-fixed border-collapse">
            <thead>
              <tr
                className={`border-b text-[0.84em] uppercase ${solidRule} ${
                  print ? 'text-black' : 'text-slate-800'
                }`}
                style={{ fontFamily: fontB }}
              >
                <th className="pb-1 w-[40%] text-left font-bold">Item</th>
                <th className="pb-1 w-[12%] text-center font-bold">Qty</th>
                <th className="pb-1 w-[23%] text-right pr-1.5 font-bold">Price</th>
                <th className="pb-1 w-[25%] text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item, idx) => (
                <tr key={idx} className="align-top leading-snug">
                  <td
                    className={`${rowPad} pr-1 font-bold text-[0.88em] break-words`}
                    style={{ fontFamily: fontA }}
                  >
                    {item.description}
                  </td>
                  <td
                    className={`${rowPad} text-center text-[0.92em] whitespace-nowrap`}
                    style={{ fontFamily: fontB, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {Number(item.quantity)}
                  </td>
                  <td
                    className={`${rowPad} text-right pr-1.5 text-[0.92em] whitespace-nowrap`}
                    style={{ fontFamily: fontB, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {Number(item.unit_price).toFixed(2)}
                  </td>
                  <td
                    className={`${rowPad} text-right font-bold text-[0.92em] whitespace-nowrap`}
                    style={{ fontFamily: fontB, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {Number(item.line_total).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Totals */}
      <div className={`py-1.5 border-b border-dashed ${rule} text-[0.92em] leading-snug space-y-1`}>
        <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
          <span>Subtotal:</span>
          <span className="whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Rs. {Number(sale.subtotal).toFixed(2)}
          </span>
        </div>
        {Number(sale.discount) > 0 && (
          <div
            className={`flex justify-between ${print ? '' : 'text-emerald-700'}`}
            style={{ fontFamily: fontB }}
          >
            <span>Discount:</span>
            <span className="whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
              - Rs. {Number(sale.discount).toFixed(2)}
            </span>
          </div>
        )}
        {Number(sale.tax_amount) > 0 && (
          <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
            <span>Tax:</span>
            <span className="whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
              Rs. {Number(sale.tax_amount).toFixed(2)}
            </span>
          </div>
        )}
        <div
          className={`flex justify-between items-baseline font-black pt-1.5 mt-1 border-t ${solidRule}`}
          style={{ fontFamily: fontA }}
        >
          <span className="text-[0.98em] font-extrabold tracking-wide">NET TOTAL:</span>
          <span className="text-[1.45em] whitespace-nowrap font-extrabold leading-none">
            Rs. {totalAmt.toFixed(2)}
          </span>
        </div>
        {showAdvanceDetails ? (
          <div className={`pt-1.5 mt-1 space-y-0.5 border-t border-dashed ${rule}`}>
            {advAmt > 0 && paidAmt > advAmt ? (
              <>
                <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
                  <span>Advance Paid:</span>
                  <span className="whitespace-nowrap font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    Rs. {advAmt.toFixed(2)}
                  </span>
                </div>
                <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
                  <span>Total Paid:</span>
                  <span className="whitespace-nowrap font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    Rs. {paidAmt.toFixed(2)}
                  </span>
                </div>
              </>
            ) : (
              <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
                <span>{balAmt > 0 ? 'Advance Paid:' : 'Amount Paid:'}</span>
                <span className="whitespace-nowrap font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  Rs. {paidAmt.toFixed(2)}
                </span>
              </div>
            )}
            {tenderedAmt !== null && (tenderedAmt > paidAmt || changeAmt > 0) && (
              <>
                <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
                  <span>Customer Paid:</span>
                  <span className="whitespace-nowrap font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    Rs. {tenderedAmt.toFixed(2)}
                  </span>
                </div>
                <div className={`flex justify-between font-bold ${print ? 'text-black' : 'text-emerald-700'}`} style={{ fontFamily: fontA }}>
                  <span>Balance Return:</span>
                  <span className="whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    Rs. {changeAmt.toFixed(2)}
                  </span>
                </div>
              </>
            )}
            <div
              className={`flex justify-between items-baseline font-black text-[1.06em] ${
                print ? 'text-black' : balAmt > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
              style={{ fontFamily: fontA }}
            >
              <span>BALANCE DUE:</span>
              <span className="whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
                Rs. {balAmt.toFixed(2)}
              </span>
            </div>
          </div>
        ) : showTenderedChange ? (
          <div className={`pt-1.5 mt-1 space-y-0.5 border-t border-dashed ${rule}`}>
            <div className={`flex justify-between ${soft}`} style={{ fontFamily: fontB }}>
              <span>Customer Paid:</span>
              <span className="whitespace-nowrap font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                Rs. {tenderedAmt!.toFixed(2)}
              </span>
            </div>
            <div
              className={`flex justify-between items-baseline font-bold text-[1.02em] ${
                print ? 'text-black' : 'text-slate-900'
              }`}
              style={{ fontFamily: fontA }}
            >
              <span>Balance Return:</span>
              <span className="whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
                Rs. {changeAmt.toFixed(2)}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Footer */}
      <div className={`text-center pt-2 text-[0.84em] leading-snug space-y-0.5 ${muted}`}>
        <p className={`font-bold ${print ? 'text-black' : 'text-slate-900'}`} style={{ fontFamily: fontA }}>
          Thank you for your business!
        </p>
        <p style={{ fontFamily: fontB }}>Please retain receipt for exchanges within 7 days.</p>
      </div>
    </>
  );
};

interface PageSetting {
  width: number;
  /** 'auto' = fit height to the bill; otherwise fixed height in mm */
  height: 'auto' | number;
}

const DEFAULT_PAGE: PageSetting = { width: 80, height: 'auto' };
const PAGE_PRESETS: { label: string; value: PageSetting }[] = [
  { label: '80 × Auto', value: { width: 80, height: 'auto' } },
  { label: '80 × 90', value: { width: 80, height: 90 } },
  { label: '80 × 100', value: { width: 80, height: 100 } },
  { label: '80 × 60', value: { width: 80, height: 60 } },
  { label: '57 × Auto', value: { width: 57, height: 'auto' } },
  { label: '57 × 90', value: { width: 57, height: 90 } },
];
const STORAGE_KEY = 'chathura_pos_page';
const FONT_STORAGE_KEY = 'chathura_pos_receipt_font';

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, onClose, onSaleUpdated }) => {
  const [activeSale, setActiveSale] = useState<Sale | null>(sale);
  const [page, setPage] = useState<PageSetting>(DEFAULT_PAGE);
  const [fontMode, setFontMode] = useState<ReceiptFontMode>('dual');
  const [showCustom, setShowCustom] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [showEditBill, setShowEditBill] = useState(false);
  const [showCollectPayment, setShowCollectPayment] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveSale(sale);
  }, [sale]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved.width === 'number' && (saved.height === 'auto' || typeof saved.height === 'number')) {
        setPage(saved);
      }
      const savedFont = localStorage.getItem(FONT_STORAGE_KEY) as ReceiptFontMode;
      if (savedFont && ['dual', 'poppins', 'mono'].includes(savedFont)) {
        setFontMode(savedFont);
      }
    } catch {
      /* ignore corrupt value */
    }
  }, []);

  const updatePage = (next: PageSetting) => {
    setPage(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const updateFontMode = (mode: ReceiptFontMode) => {
    setFontMode(mode);
    localStorage.setItem(FONT_STORAGE_KEY, mode);
  };

  if (!activeSale) return null;

  const formattedDate = new Date(activeSale.created_at).toLocaleString('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const activeBalanceDue = Number(activeSale.balance_due || 0);

  const pageMm = Math.min(Math.max(page.width, 40), 120);
  const compact = pageMm < 65;
  const rollSize: RollSize = compact ? '58mm' : '80mm';
  // Thermal heads can't print the full paper width, so keep the text centered with a small margin.
  const widthMm = pageMm - 6;
  const isFixed = page.height !== 'auto';
  const rotateRisk = isFixed && (page.height as number) <= pageMm;

  const handlePrint = () => {
    const executePrint = () => {
      const el = printRef.current;
      // Measure the real receipt height (the print copy is laid out off-screen at its true mm width).
      const measuredMm = el
        ? Math.ceil(el.getBoundingClientRect().height * PX_TO_MM) + CUT_FEED_MM
        : 100;
      // Auto: page must stay taller than wide, otherwise Chrome/driver rotates it 90°.
      // Fixed: use the chosen height, but never shorter than the bill (would spill to a 2nd sheet).
      const heightMm = isFixed
        ? Math.max(page.height as number, measuredMm)
        : Math.max(measuredMm, pageMm + 2);

      const existing = document.getElementById('dynamic-page-size');
      if (existing) existing.remove();

      const style = document.createElement('style');
      style.id = 'dynamic-page-size';
      style.textContent = `@page { size: ${pageMm}mm ${heightMm}mm; margin: 0; }`;
      document.head.appendChild(style);

      const cleanup = () => {
        style.remove();
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.print();
    };

    const imgs = Array.from(printRef.current?.querySelectorAll('img') || []);
    const pending = imgs.filter((img) => !img.complete);
    if (pending.length === 0) {
      executePrint();
      return;
    }

    Promise.all(
      pending.map(
        (img) =>
          new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          })
      )
    ).then(executePrint);
  };

  const printCopy =
    typeof document !== 'undefined'
      ? createPortal(
          <div id="print-root" style={{ width: `${pageMm}mm` }}>
            <div
              id="printable-receipt"
              ref={printRef}
              style={{
                width: `${widthMm}mm`,
                margin: '0 auto',
                padding: '1mm 0',
                boxSizing: 'border-box',
                fontFamily: fontMode === 'mono' ? FONT_B_MONO : FONT_A_POPPINS,
                fontSize: compact ? '13px' : '15px',
                lineHeight: 1.2,
                color: '#000',
                background: '#fff',
              }}
            >
              <ReceiptBody
                sale={activeSale}
                formattedDate={formattedDate}
                rollSize={rollSize}
                fontMode={fontMode}
                print
              />
            </div>
          </div>,
          document.body
        )
      : null;

  const isActive = (v: PageSetting) => v.width === page.width && v.height === page.height;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[90vh]">
          {/* Modal Top Bar */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-base">
                {activeBalanceDue > 0 ? 'Advance Bill Receipt' : 'Sale Completed'}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowEditBill(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
                title="Edit items, discount, or advance payment"
              >
                <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Edit Bill</span>
              </button>
              <button
                onClick={onClose}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Page size and Font pickers (saved in localStorage) */}
          <div className="px-6 py-2.5 bg-slate-100 border-b border-slate-200 text-xs space-y-2.5">
            {/* Page Size Row */}
            <div>
              <div className="flex items-center gap-1.5 text-slate-600 font-semibold mb-1">
                <Sliders className="w-3.5 h-3.5 text-slate-500" />
                <span>Page size (mm) — width × height</span>
              </div>
              <div className="flex flex-wrap gap-1.5 font-semibold text-[11px]">
                {PAGE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => {
                      setShowCustom(false);
                      updatePage(p.value);
                    }}
                    className={`px-2.5 py-1 rounded-md transition ${
                      !showCustom && isActive(p.value)
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  onClick={() => setShowCustom(true)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    showCustom
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Custom…
                </button>
              </div>
              {showCustom && (
                <div className="flex items-center gap-2 text-slate-700 mt-1.5">
                  <input
                    type="number"
                    min={40}
                    max={120}
                    value={page.width}
                    onChange={(e) => updatePage({ ...page, width: Number(e.target.value) || 80 })}
                    className="w-16 px-2 py-1 rounded border border-slate-300 bg-white select-text"
                  />
                  <span>×</span>
                  <input
                    type="number"
                    min={30}
                    max={600}
                    placeholder="auto"
                    value={page.height === 'auto' ? '' : page.height}
                    onChange={(e) =>
                      updatePage({
                        ...page,
                        height: e.target.value === '' ? 'auto' : Number(e.target.value),
                      })
                    }
                    className="w-16 px-2 py-1 rounded border border-slate-300 bg-white select-text"
                  />
                  <span className="text-slate-500">mm (empty height = auto)</span>
                </div>
              )}
            </div>

            {/* Font Hierarchy Picker (Font A & Font B) */}
            <div className="pt-2 border-t border-slate-200/80">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5 text-slate-600 font-semibold text-[11px]">
                  <Type className="w-3.5 h-3.5 text-slate-500" />
                  <span>Receipt Font (Font A & Font B):</span>
                </div>
                <span className="text-[10px] text-slate-400 font-medium">
                  {fontMode === 'dual'
                    ? 'Poppins (Totals) + Mono (Items)'
                    : fontMode === 'poppins'
                    ? 'All Poppins'
                    : 'Classic Mono'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 font-semibold text-[11px]">
                {FONT_PRESETS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => updateFontMode(f.id)}
                    className={`px-2.5 py-1 rounded-md transition ${
                      fontMode === f.id
                        ? 'bg-slate-900 text-white shadow-sm ring-1 ring-slate-900'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {rotateRisk && (
              <p className="text-[11px] text-amber-700">
                Height is not taller than width: some drivers print this rotated 90°. Use a height above {pageMm} mm if that happens.
              </p>
            )}

            <div className="text-[10px] text-slate-500 bg-amber-50 border border-amber-200/60 rounded-lg p-2 leading-tight">
              <span className="font-bold text-amber-900">Print Dialog Tip:</span> In the Chrome print window, uncheck <b className="text-slate-800">Headers and footers</b> and set Margins to <b className="text-slate-800">None</b> for clean 80mm bills.
            </div>
          </div>

          {/* On-screen preview only (the print copy is rendered separately) */}
          <div className="p-6 overflow-y-auto flex-1 bg-slate-50">
            <div
              className={`bg-white rounded-xl border border-slate-200 shadow-sm text-slate-800 mx-auto leading-snug ${
                compact ? 'p-3.5 max-w-[240px] text-[13px]' : 'p-4 max-w-[372px] text-[15px]'
              }`}
              style={{
                fontFamily: fontMode === 'mono' ? FONT_B_MONO : FONT_A_POPPINS,
              }}
            >
              <ReceiptBody
                sale={activeSale}
                formattedDate={formattedDate}
                rollSize={rollSize}
                fontMode={fontMode}
              />
            </div>
          </div>

          {/* Modal Actions */}
          <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap gap-2">
            <button
              onClick={handlePrint}
              className="flex-1 min-w-[120px] flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 px-3.5 rounded-xl shadow transition text-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>

            <button
              onClick={() => setShowWhatsApp(true)}
              className="flex-1 min-w-[130px] flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-3.5 rounded-xl shadow-md transition text-sm"
              title="Send bill directly via WhatsApp"
            >
              {/* WhatsApp icon */}
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.529 1.831.815 2.791.815 3.182 0 5.768-2.586 5.768-5.767.001-3.18-2.585-5.766-5.768-5.766zm9.965 5.766c0 5.519-4.481 10-10 10-1.748 0-3.385-.45-4.819-1.238l-7.177 1.88 1.916-6.996c-.859-1.488-1.353-3.216-1.353-5.056 0-5.519 4.481-10 10-10 5.519 0 10 4.481 10 10z" />
              </svg>
              <span>WhatsApp Bill</span>
            </button>

            {activeBalanceDue > 0 && activeSale.order_status !== 'cancelled' && (
              <button
                onClick={() => setShowCollectPayment(true)}
                className="flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 px-3.5 rounded-xl shadow transition text-sm"
                title="Collect remaining balance due"
              >
                <Wallet className="w-4 h-4" />
                <span>Pay Balance</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 transition text-sm"
            >
              Done
            </button>
          </div>
        </div>
      </div>
      {printCopy}

      {/* WhatsApp Modal */}
      {showWhatsApp && (
        <WhatsAppActionModal
          isOpen={showWhatsApp}
          onClose={() => setShowWhatsApp(false)}
          sale={activeSale}
          initialMode="bill"
        />
      )}

      {/* Edit Bill Modal */}
      <EditBillModal
        isOpen={showEditBill}
        sale={activeSale}
        onClose={() => setShowEditBill(false)}
        onSaved={(updated) => {
          setActiveSale(updated);
          if (onSaleUpdated) onSaleUpdated(updated);
        }}
      />

      {/* Collect Balance Modal */}
      <CollectPaymentModal
        isOpen={showCollectPayment}
        sale={activeSale}
        onClose={() => setShowCollectPayment(false)}
        onPaymentCollected={(updated) => {
          setActiveSale(updated);
          if (onSaleUpdated) onSaleUpdated(updated);
        }}
      />
    </>
  );
};
