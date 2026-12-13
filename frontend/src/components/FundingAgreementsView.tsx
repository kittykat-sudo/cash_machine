'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  Printer,
  Copy,
  Check,
  Building2,
  Calendar,
  User,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

export const FundingAgreementsView: React.FC = () => {
  const [selectedAgreement, setSelectedAgreement] = useState<'silva' | 'dissanayake_loan' | 'dissanayake_investor' | 'manager_employment'>('silva');
  const [copied, setCopied] = useState<boolean>(false);
  const [isClient, setIsClient] = useState<boolean>(false);

  // Form customizer fields
  const [executionDate, setExecutionDate] = useState<string>('1st February 2026');
  const [borrowerNic, setBorrowerNic] = useState<string>('');
  const [silvaNic, setSilvaNic] = useState<string>('');
  const [silvaAddress, setSilvaAddress] = useState<string>('Galle, Sri Lanka');
  const [cmmNic, setCmmNic] = useState<string>('');
  const [cmmAddress, setCmmAddress] = useState<string>('Galle, Sri Lanka');
  const [sdmNic, setSdmNic] = useState<string>('');
  const [sdmAddress, setSdmAddress] = useState<string>('Galle, Sri Lanka');
  const [tcmNic, setTcmNic] = useState<string>('');
  const [tcmAddress, setTcmAddress] = useState<string>('Galle, Sri Lanka');

  useEffect(() => {
    setIsClient(true);
  }, []);

  const getAgreementContent = () => {
    const bNic = borrowerNic.trim() || '_______________________';

    if (selectedAgreement === 'silva') {
      const sNic = silvaNic.trim() || '_______________________';
      const sAddr = silvaAddress.trim() || '__________________________________________________';
      return {
        title: 'FRIENDLY LOAN AGREEMENT (0% INTEREST)',
        parties: `BETWEEN: M. A. N. A. SILVA (NIC: ${sNic}) AND CHATHURA PRINTERS (NIC: ${bNic})`,
        amountText: 'LKR 1,000,000 (One Million Rupees / 10 Lakhs)',
        termsText: '0% Interest • LKR 70,000 min – LKR 100,000 max / month • ~10–15 months',
        text: `FRIENDLY LOAN AGREEMENT (INTEREST-FREE)

THIS FRIENDLY LOAN AGREEMENT is entered into on this ${executionDate} at Galle, Sri Lanka.

BETWEEN:
M. A. N. A. SILVA, holding National Identity Card (NIC) No: ${sNic}, residing at ${sAddr} (hereinafter referred to as the "Lender", which term shall where the context so requires include his/her heirs, executors, administrators, and assigns) of the ONE PART;

AND:
THE PROPRIETOR / AUTHORIZED SIGNATORY OF CHATHURA PRINTERS, holding NIC No: ${bNic}, carrying on business under the name and style of "CHATHURA PRINTERS" at No. 6A, Sri Hemananda Mawatha, Joolgaha, Galle (hereinafter referred to as the "Borrower", which term shall include his/her heirs, executors, administrators, and permitted assigns) of the OTHER PART.

WHEREAS:
A. The Borrower operates Chathura Printers, a commercial printing and copy center in Galle.
B. The Borrower requested a zero-interest financial accommodation of Sri Lankan Rupees One Million (LKR 1,000,000/-) (Ten Lakhs) for commercial printing machinery and working capital.
C. The Lender, on a friendly and commercial-interest-free basis, has agreed to advance the said sum of LKR 1,000,000/- subject to the terms and covenants stipulated hereunder.

NOW IT IS MUTUALLY AGREED AS FOLLOWS:

1. PRINCIPAL SUM & RECEIPT
1.1. The Lender provides and the Borrower acknowledges receipt of the full principal sum of Sri Lankan Rupees One Million (LKR 1,000,000/-).
1.2. Method of disbursement: Bank Transfer / Cash / Cheque.

2. ZERO INTEREST COVENANT
2.1. The Parties expressly agree that this is a zero-interest (0.0%) friendly loan. No interest, compounding charges, or hidden administrative fees shall accrue or become payable on the principal.

3. FLEXIBLE REPAYMENT SCHEDULE & MONTHLY RANGE
3.1. The Borrower agrees to repay the full Loan Principal through regular consecutive monthly installments within an agreed monthly band of:
   • Minimum Monthly Installment: Sri Lankan Rupees Seventy Thousand (LKR 70,000/-) per month.
   • Maximum Monthly Installment: Sri Lankan Rupees One Hundred Thousand (LKR 100,000/-) per month.
3.2. Repayments shall commence on or before the 5th day of each calendar month until the entire principal sum of LKR 1,000,000/- is fully settled.
3.3. Depending on the monthly installment remitted within the LKR 70,000/- to LKR 100,000/- range, full repayment will conclude in ten (10) months (at LKR 100,000/mo) to fifteen (15) months (at LKR 70,000/mo, with the final month settling the exact remaining balance).

4. EARLY REPAYMENT WITHOUT PENALTY
4.1. The Borrower reserves the absolute right to prepay any portion above LKR 100,000/- or settle the entire outstanding balance at any time without penalty or fee.

5. MODE OF PAYMENT
5.1. Repayments shall be remitted to the Lender's designated bank account or in cash against a signed written receipt.

6. GOVERNING LAW & JURISDICTION
6.1. This Agreement is governed by the laws of the Democratic Socialist Republic of Sri Lanka, with jurisdiction vested in the competent courts of Galle.

IN WITNESS WHEREOF, the Parties hereto have set their hands at Galle on the date first above written.

___________________________________             ___________________________________
M. A. N. A. SILVA                               CHATHURA PRINTERS / PROPRIETOR
(Lender)                                        (Borrower)
NIC No: ${sNic}                                NIC No: ${bNic}

WITNESSES:
1. Signature: _________________________         2. Signature: _________________________
   Name: ______________________________            Name: ______________________________
   NIC No: ____________________________            NIC No: ____________________________
   Address: ___________________________            Address: ___________________________`,
      };
    } else if (selectedAgreement === 'dissanayake_loan') {
      const cNic = cmmNic.trim() || '_______________________';
      const cAddr = cmmAddress.trim() || '__________________________________________________';
      return {
        title: 'FRIENDLY LOAN AGREEMENT (0% INTEREST)',
        parties: `BETWEEN: C. M. M. DISSANAYAKE (NIC: ${cNic}) AND CHATHURA PRINTERS (NIC: ${bNic})`,
        amountText: 'LKR 500,000 (Five Hundred Thousand Rupees / 5 Lakhs)',
        termsText: '0% Interest • LKR 20,000 / month • 25 monthly installments',
        text: `FRIENDLY LOAN AGREEMENT (INTEREST-FREE)

THIS FRIENDLY LOAN AGREEMENT is entered into on this ${executionDate} at Galle, Sri Lanka.

BETWEEN:
C. M. M. DISSANAYAKE, holding National Identity Card (NIC) No: ${cNic}, residing at ${cAddr} (hereinafter referred to as the "Lender", which term shall include his/her heirs, executors, administrators, and assigns) of the ONE PART;

AND:
THE PROPRIETOR / AUTHORIZED SIGNATORY OF CHATHURA PRINTERS, holding NIC No: ${bNic}, carrying on business under the name and style of "CHATHURA PRINTERS" at No. 6A, Sri Hemananda Mawatha, Joolgaha, Galle (hereinafter referred to as the "Borrower", which term shall include his/her heirs, executors, administrators, and permitted assigns) of the OTHER PART.

WHEREAS:
A. The Borrower operates commercial printing facilities under the name Chathura Printers at Galle.
B. The Lender has agreed to advance an interest-free friendly loan of Sri Lankan Rupees Five Hundred Thousand (LKR 500,000/-) (Five Lakhs) to the Borrower for equipment and shop operations.
C. The Parties wish to record the repayment schedule of LKR 20,000/- per month until the full principal of LKR 500,000/- is repaid.

NOW IT IS MUTUALLY AGREED AS FOLLOWS:

1. PRINCIPAL SUM & ACKNOWLEDGEMENT
1.1. The Lender advances and the Borrower acknowledges receipt of the total sum of Sri Lankan Rupees Five Hundred Thousand (LKR 500,000/-).

2. ZERO INTEREST
2.1. This loan is strictly granted on a zero-interest (0.0%) basis. No interest, administrative fee, or surcharge shall be charged.

3. REPAYMENT SCHEDULE (25 MONTHLY INSTALLMENTS)
3.1. The Borrower covenants to repay the full principal through twenty-five (25) equal and consecutive monthly installments of Sri Lankan Rupees Twenty Thousand (LKR 20,000/-) each (25 x LKR 20,000 = LKR 500,000) until the entire 5 Lakhs principal is fully settled.
3.2. The first installment shall be payable on or before the 5th day of the first calendar month following disbursement, and subsequent installments on or before the 5th day of each successive calendar month.

4. EARLY REPAYMENT PRIVILEGE
4.1. The Borrower shall be entitled at any time to accelerate settlement or prepay the entire outstanding balance without any penalty.

5. GOVERNING LAW
5.1. This Agreement is governed by the laws of Sri Lanka, with jurisdiction vested in the courts of Galle.

IN WITNESS WHEREOF, the Parties hereto have set their hands at Galle on the date first above written.

___________________________________             ___________________________________
C. M. M. DISSANAYAKE                            CHATHURA PRINTERS / PROPRIETOR
(Lender)                                        (Borrower)
NIC No: ${cNic}                                NIC No: ${bNic}

WITNESSES:
1. Signature: _________________________         2. Signature: _________________________
   Name: ______________________________            Name: ______________________________
   NIC No: ____________________________            NIC No: ____________________________
   Address: ___________________________            Address: ___________________________`,
      };
    } else if (selectedAgreement === 'dissanayake_investor') {
      const dNic = sdmNic.trim() || '_______________________';
      const dAddr = sdmAddress.trim() || '__________________________________________________';
      return {
        title: 'SILENT INVESTMENT & PROFIT-SHARING AGREEMENT',
        parties: `BETWEEN: S. D. M. DISSANAYAKE (NIC: ${dNic}) AND CHATHURA PRINTERS (NIC: ${bNic})`,
        amountText: 'LKR 500,000 (Five Hundred Thousand Rupees / 5 Lakhs)',
        termsText: '6-Month Loan-Priority Grace • 18.41% Profit Share (500k ÷ 2,716k) • 81.59% Owner / Business',
        text: `CAPITAL INVESTMENT AND PROFIT-SHARING AGREEMENT

THIS CAPITAL INVESTMENT AND PROFIT-SHARING AGREEMENT is entered into on this ${executionDate} at Galle, Sri Lanka.

BETWEEN:
S. D. M. DISSANAYAKE, holding National Identity Card (NIC) No: ${dNic}, residing at ${dAddr} (hereinafter referred to as the "Investor", which term shall include her heirs, executors, administrators, and assigns) of the ONE PART;

AND:
THE PROPRIETOR / FOUNDER OF CHATHURA PRINTERS, holding NIC No: ${bNic}, carrying on business under the name and style of "CHATHURA PRINTERS" at No. 6A, Sri Hemananda Mawatha, Joolgaha, Galle (hereinafter referred to as the "Managing Partner / Founder", which term shall include his/her heirs, executors, administrators, and permitted assigns) of the OTHER PART.

RECITALS:
A. The Managing Partner owns and actively operates Chathura Printers, a commercial printing and copy business in Galle.
B. The Total Capital Structure mobilized by the Managing Partner amounts to Sri Lankan Rupees Two Million Seven Hundred Sixteen Thousand (LKR 2,716,000/-), comprising:
   • Core Business Pool (LKR 2,366,000/-):
     - M. A. N. A. Silva (0% Loan): LKR 1,000,000/-
     - C. M. M. Dissanayake (0% Loan): LKR 500,000/-
     - S. D. M. Dissanayake (Equity Investment): LKR 500,000/-
     - Managing Founder Personal Capital: LKR 366,000/-
   • Separate Capital — Master Freight Agency: LKR 350,000/-
   • Combined Total Capital Base: LKR 2,716,000/- (LKR 2,366,000 + LKR 350,000).
C. The Investor contributes Sri Lankan Rupees Five Hundred Thousand (LKR 500,000/-) (Five Lakhs) as an equity investment in exchange for a proportional share of monthly net profits calculated strictly as 500,000 out of 2,716,000 (18.41%), subject to an initial six (6) month loan-repayment moratorium period.
D. The Parties wish to formally record the covenants and distribution ratios governing this investment.

NOW IT IS MUTUALLY AGREED AS FOLLOWS:

1. INVESTMENT CAPITAL & DESIGNATION
1.1. The Investor contributes the principal sum of Sri Lankan Rupees Five Hundred Thousand (LKR 500,000/-) (the "Investment Capital") into the capital fund of Chathura Printers.
1.2. Silent Investor Status: The Investor acts strictly as a financial investor (silent partner). The Investor shall NOT be responsible for day-to-day management, employee supervision, operational liabilities, supplier contracts, or third-party claims incurred by Chathura Printers.
1.3. The Managing Partner exercises complete operational control over business operations, pricing, machine purchasing, and fulfillment.

2. SIX (6) MONTH LOAN-REPAYMENT MORATORIUM (GESTATION PERIOD)
2.1. The Parties acknowledge that during the initial operating months, Chathura Printers must prioritize fixed monthly loan repayments (LKR 70,000/- to LKR 100,000/- per month to M. A. N. A. Silva and LKR 20,000/- per month to C. M. M. Dissanayake, totaling LKR 90,000/- to LKR 120,000/- per month) alongside machinery setup and working capital build-up.
2.2. Accordingly, there shall be a strict moratorium of six (6) consecutive calendar months commencing from the Effective Date (the "Gestation Period").
2.3. During Months 1 to 6, NO profit shares or dividends shall be declared or distributed to the Investor, as available operating surplus is allocated to servicing the loan obligations and stabilizing working capital.

3. PROFIT ALLOCATION RATIOS (COMMENCING MONTH 7)
3.1. Commencing from Month Seven (7) onwards, the audited monthly Net Profit of Chathura Printers shall be divided strictly in the capital ratio of LKR 2,716,000 (Total Capital Base = LKR 2,366,000 + LKR 350,000) to LKR 500,000 (Investor Capital):
   • S. D. M. DISSANAYAKE (Investor):  18.41%  (500,000 / 2,716,000 of Net Profit, paid monthly)
   • OWNER / CHATHURA PRINTERS POOL:  81.59%  (2,216,000 / 2,716,000 — Founder, Master Freight & Shop Reserve)
   • TOTAL:                          100.00%

4. DEFINITION OF "NET PROFIT"
4.1. "Net Profit" for each calendar month shall be calculated as:
   Net Profit = Gross Revenue - (Direct Material Costs + Utilities & Overhead + Staff Basic Wages + Machinery Depreciation Reserve + Monthly Loan Repayments).
4.2. Calculation shall be derived directly from the Chathura Printers Cashbook and verified POS system records at the end of each calendar month.

5. DISBURSEMENT OF INVESTOR PROFITS
5.1. The Investor's 18.41% (500,000 / 2,716,000) profit share shall be calculated within seven (7) days following the end of each calendar month and credited directly to the Investor's designated bank account on or before the 10th day of each calendar month starting at Month 7.

6. FINANCIAL TRANSPARENCY & INSPECTION RIGHTS
6.1. The Managing Partner shall maintain clear computerized financial records via the POS Cashbook system.
6.2. The Investor shall have the reasonable right, upon giving 48 hours' written notice, to inspect the monthly sales reports, expense ledgers, and bank statements of Chathura Printers.

7. EXIT & BUYOUT OPTION
7.1. At any time after eighteen (18) months from the Effective Date, the Managing Partner shall have the first right of option to repurchase the Investor's equity share and repay the full LKR 500,000/- capital to re-acquire 100% full unencumbered ownership of the business.

8. GOVERNING LAW
8.1. This Agreement is executed and governed under the laws of the Democratic Socialist Republic of Sri Lanka, with jurisdiction vested in the courts of Galle.

IN WITNESS WHEREOF, the Parties hereto have set their hands at Galle on the date first above written.

___________________________________             ___________________________________
S. D. M. DISSANAYAKE                            CHATHURA PRINTERS / FOUNDER
(Investor)                                      (Managing Partner)
NIC No: ${dNic}                                NIC No: ${bNic}

WITNESSES:
1. Signature: _________________________         2. Signature: _________________________
   Name: ______________________________            Name: ______________________________
   NIC No: ____________________________            NIC No: ____________________________
   Address: ___________________________            Address: ___________________________`,
      };
    } else {
      const mNic = tcmNic.trim() || '_______________________';
      const mAddr = tcmAddress.trim() || '__________________________________________________';
      return {
        title: 'EMPLOYMENT & PROFIT-SHARE AGREEMENT (SHOP MANAGER)',
        parties: `BETWEEN: CHATHURA PRINTERS (NIC: ${bNic}) AND T. C. M. DISSANAYAKE (NIC: ${mNic})`,
        amountText: 'Basic Salary: LKR 30,000 / month + 15% of Total Monthly Profit',
        termsText: 'Shop Manager • LKR 30,000 Fixed Basic + 15% Total Profit Incentive • Full-Time Operations',
        text: `EMPLOYMENT AND PROFIT-SHARE AGREEMENT (SHOP MANAGER)

THIS EMPLOYMENT AGREEMENT is entered into on this ${executionDate} at Galle, Sri Lanka.

BETWEEN:
THE PROPRIETOR / FOUNDER OF CHATHURA PRINTERS, holding National Identity Card (NIC) No: ${bNic}, carrying on business under the name and style of "CHATHURA PRINTERS" at No. 6A, Sri Hemananda Mawatha, Joolgaha, Galle (hereinafter referred to as the "Employer", which term shall where the context so requires include his/her successors and assigns) of the ONE PART;

AND:
T. C. M. DISSANAYAKE, holding National Identity Card (NIC) No: ${mNic}, residing at ${mAddr} (hereinafter referred to as the "Manager" or "Employee") of the OTHER PART.

WHEREAS:
A. The Employer operates Chathura Printers, a commercial printing, photocopying, lamination, binding, and stationery business in Galle.
B. The Employer desires to appoint the Employee as the Shop Manager of Chathura Printers, and the Employee agrees to serve in such capacity upon the compensation and profit-sharing terms stipulated herein.

NOW IT IS MUTUALLY AGREED AS FOLLOWS:

1. APPOINTMENT & POSITION
1.1. The Employer appoints T. C. M. Dissanayake as the full-time Shop Manager of Chathura Printers with effect from ${executionDate}.
1.2. The Manager shall report directly to the Proprietor / Managing Founder and oversee daily counter and production operations at No. 6A, Sri Hemananda Mawatha, Joolgaha, Galle.

2. REMUNERATION & ADDITIONAL PROFIT-SHARE PAYMENT
2.1. Fixed Basic Monthly Salary: The Employer shall pay the Manager a fixed basic salary of Sri Lankan Rupees Thirty Thousand (LKR 30,000/-) per completed calendar month, payable on or before the 5th day of the following month (or on the last working day of the month).
2.2. Additional Profit-Share Payment (15% of Total Profit): In addition to the fixed basic salary of LKR 30,000/-, the Manager shall be entitled to an additional monthly performance incentive equal to Fifteen Percent (15.0%) of the Total Monthly Profit of Chathura Printers.
2.3. Definition of Total Profit: For the purpose of calculating the Manager's 15% additional payment, "Total Monthly Profit" shall be computed from verified Chathura Printers POS Cashbook records at the end of each calendar month as:
   Total Monthly Profit = Gross Monthly Sales Revenue - (Direct Material & Production Costs + Fixed Operating Overheads including Basic Salary & Utilities).
2.4. Settlement of Profit Share: The 15% profit-share payment shall be audited and paid to the Manager within seven (7) days following the close of each calendar month. Where a calendar month records a net operating loss, no additional profit-share payment accrues for that month, while the basic salary of LKR 30,000/- remains guaranteed.

3. CORE DUTIES & RESPONSIBILITIES
3.1. The Manager shall diligently perform all duties required to run the shop efficiently, including:
   • Operating the POS Cash Register, issuing accurate customer bills, tracking advance payments and balances due, and updating job statuses;
   • Ensuring 100% accurate daily Cashbook reconciliation (cash in, expenses, and drawer balance);
   • Supervising printing, photocopying, lamination, and binding quality and turnaround times;
   • Managing paper, toner, ink, and stationery stock levels and notifying the Employer ahead of re-order thresholds;
   • Maintaining customer communication (including WhatsApp order updates) and shop cleanliness/security.

4. CASH HANDLING & FINANCIAL INTEGRITY
4.1. All sales, advance payments, and shop expenses must be recorded immediately in the Chathura Printers POS system and Cashbook.
4.2. The Manager shall be strictly accountable for daily physical cash drawer totals matching the POS Cashbook running balance. Unauthorized cash withdrawals or unrecorded credit sales are strictly prohibited.

5. WORKING HOURS & CONFIDENTIALITY
5.1. The Manager shall observe regular commercial operating hours (26 working days per month or such schedule agreed with the Employer).
5.2. The Manager shall keep confidential all customer artwork, client lists, supplier pricing, and business financial records during and after employment.

6. TERMINATION & NOTICE PERIOD
6.1. Either Party may terminate this Agreement by giving one (1) calendar month's prior notice in writing (or one month's basic salary in lieu of notice).
6.2. The Employer reserves the right to terminate employment immediately without notice in the event of gross misconduct, willful neglect of duties, or financial/cash dishonesty.

7. GOVERNING LAW & JURISDICTION
7.1. This Agreement is governed by the applicable labour and commercial laws of the Democratic Socialist Republic of Sri Lanka, with jurisdiction vested in the competent courts of Galle.

IN WITNESS WHEREOF, the Parties hereto have set their hands at Galle on the date first above written.

___________________________________             ___________________________________
CHATHURA PRINTERS / PROPRIETOR                  T. C. M. DISSANAYAKE
(Employer)                                      (Shop Manager / Employee)
NIC No: ${bNic}                                NIC No: ${mNic}

WITNESSES:
1. Signature: _________________________         2. Signature: _________________________
   Name: ______________________________            Name: ______________________________
   NIC No: ____________________________            NIC No: ____________________________
   Address: ___________________________            Address: ___________________________`,
      };
    }
  };

  const agreement = getAgreementContent();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(agreement.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('Could not copy automatically. Please select and copy text manually.');
    }
  };

  const handlePrint = () => {
    const style = document.createElement('style');
    style.id = 'dynamic-agreement-page-size';
    style.textContent = `@page { size: A4 portrait; margin: 15mm; }`;
    document.head.appendChild(style);

    const cleanup = () => {
      style.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  // Render printable portal copy directly into document.body inside #print-root
  const printablePortal =
    isClient && typeof document !== 'undefined'
      ? createPortal(
          <div id="print-root" style={{ width: '100%' }}>
            <div
              id="printable-agreement"
              className="p-2 font-serif text-[11pt] leading-relaxed text-black max-w-4xl mx-auto bg-white"
            >
              <div className="text-center border-b-2 border-black pb-3 mb-5 space-y-1">
                <div className="text-[9pt] font-sans font-bold tracking-widest uppercase">
                  Democratic Socialist Republic of Sri Lanka
                </div>
                <div className="font-sans font-black text-[14pt] uppercase tracking-wide">
                  {agreement.title}
                </div>
                <div className="text-[10pt] font-sans font-bold">{agreement.amountText}</div>
              </div>
              <pre className="font-serif whitespace-pre-wrap text-[10.5pt] leading-relaxed text-black font-normal">
                {agreement.text}
              </pre>
              <div className="mt-6 pt-3 border-t border-black font-sans text-[9pt] flex items-center justify-between">
                <span>Affix LKR 25/- or 50/- Revenue Stamp prior to signing</span>
                <span className="italic">Galle, Southern Province</span>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Agreement Selection Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
              Contract Center
            </span>
            <h3 className="text-lg font-black text-slate-900 mt-1">
              Select Agreement to Review, Customize & Sign
            </h3>
            <p className="text-xs text-slate-500">
              Legally drafted contracts under Sri Lankan commercial law with stamp duty placeholders.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition shadow-sm"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy Text</span>
                </>
              )}
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Agreement</span>
            </button>
          </div>
        </div>

        {/* Tabs for 4 agreements */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          <button
            onClick={() => setSelectedAgreement('silva')}
            className={`p-3 rounded-xl border text-left transition ${
              selectedAgreement === 'silva'
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20 shadow-sm'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">1. M. A. N. A. Silva</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded">
                0% Loan
              </span>
            </div>
            <div className="text-sm font-bold font-mono text-emerald-700 mt-1">Rs. 1,000,000</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Rs. 70k–100k / mo • 10–15 months</div>
          </button>

          <button
            onClick={() => setSelectedAgreement('dissanayake_loan')}
            className={`p-3 rounded-xl border text-left transition ${
              selectedAgreement === 'dissanayake_loan'
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20 shadow-sm'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">2. C. M. M. Dissanayake</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded">
                0% Loan
              </span>
            </div>
            <div className="text-sm font-bold font-mono text-emerald-700 mt-1">Rs. 500,000</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Rs. 20,000 / month • 25 months</div>
          </button>

          <button
            onClick={() => setSelectedAgreement('dissanayake_investor')}
            className={`p-3 rounded-xl border text-left transition ${
              selectedAgreement === 'dissanayake_investor'
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20 shadow-sm'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">3. S. D. M. Dissanayake</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-purple-100 text-purple-800 rounded">
                Investor
              </span>
            </div>
            <div className="text-sm font-bold font-mono text-purple-700 mt-1">Rs. 500,000</div>
            <div className="text-[11px] text-slate-500 mt-0.5">18.41% Share (5L / 27.16L) after Mo 6</div>
          </button>

          <button
            onClick={() => setSelectedAgreement('manager_employment')}
            className={`p-3 rounded-xl border text-left transition ${
              selectedAgreement === 'manager_employment'
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20 shadow-sm'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">4. T. C. M. Dissanayake</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded">
                Manager
              </span>
            </div>
            <div className="text-sm font-bold font-mono text-amber-700 mt-1">Rs. 30,000 + 15%</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Basic Salary + 15% Total Profit</div>
          </button>
        </div>
      </div>

      {/* Quick Customization Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <span className="text-xs font-bold text-slate-700 block">
          Contract Details (Fills in automatically before printing):
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-slate-500 block mb-1">Execution Date</label>
            <input
              type="text"
              value={executionDate}
              onChange={(e) => setExecutionDate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {['1st February 2026', '1st January 2026'].map((presetDate) => (
                <button
                  key={presetDate}
                  type="button"
                  onClick={() => setExecutionDate(presetDate)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                    executionDate === presetDate
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {presetDate}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-slate-500 block mb-1">Your (Borrower/Founder) NIC</label>
            <input
              type="text"
              placeholder="e.g. 199012345678 or 901234567V"
              value={borrowerNic}
              onChange={(e) => setBorrowerNic(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-medium"
            />
          </div>
          {selectedAgreement === 'silva' && (
            <>
              <div>
                <label className="text-slate-500 block mb-1">M. A. N. A. Silva's NIC</label>
                <input
                  type="text"
                  placeholder="Lender NIC number"
                  value={silvaNic}
                  onChange={(e) => setSilvaNic(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-medium"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-slate-500 block mb-1">M. A. N. A. Silva's Address</label>
                <input
                  type="text"
                  value={silvaAddress}
                  onChange={(e) => setSilvaAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                />
              </div>
            </>
          )}
          {selectedAgreement === 'dissanayake_loan' && (
            <>
              <div>
                <label className="text-slate-500 block mb-1">C. M. M. Dissanayake's NIC</label>
                <input
                  type="text"
                  placeholder="Lender NIC number"
                  value={cmmNic}
                  onChange={(e) => setCmmNic(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-medium"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-slate-500 block mb-1">C. M. M. Dissanayake's Address</label>
                <input
                  type="text"
                  value={cmmAddress}
                  onChange={(e) => setCmmAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                />
              </div>
            </>
          )}
          {selectedAgreement === 'dissanayake_investor' && (
            <>
              <div>
                <label className="text-slate-500 block mb-1">S. D. M. Dissanayake's NIC</label>
                <input
                  type="text"
                  placeholder="Investor NIC number"
                  value={sdmNic}
                  onChange={(e) => setSdmNic(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-medium"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-slate-500 block mb-1">S. D. M. Dissanayake's Address</label>
                <input
                  type="text"
                  value={sdmAddress}
                  onChange={(e) => setSdmAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                />
              </div>
            </>
          )}
          {selectedAgreement === 'manager_employment' && (
            <>
              <div>
                <label className="text-slate-500 block mb-1">T. C. M. Dissanayake's NIC</label>
                <input
                  type="text"
                  placeholder="Manager NIC number"
                  value={tcmNic}
                  onChange={(e) => setTcmNic(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-medium"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-slate-500 block mb-1">T. C. M. Dissanayake's Address</label>
                <input
                  type="text"
                  value={tcmAddress}
                  onChange={(e) => setTcmAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Contract Viewer Paper Box */}
      <div className="bg-slate-200/70 p-4 sm:p-8 rounded-3xl border border-slate-300 shadow-inner flex justify-center">
        <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-8 md:p-12 border border-slate-200 space-y-6 font-serif">
          {/* Header Seal */}
          <div className="text-center border-b-2 border-slate-900 pb-4 space-y-1">
            <span className="text-[10px] font-sans font-bold tracking-widest text-slate-500 uppercase">
              Democratic Socialist Republic of Sri Lanka
            </span>
            <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-wide font-sans">
              {agreement.title}
            </h2>
            <div className="text-xs font-sans text-emerald-800 font-bold">
              {agreement.amountText}
            </div>
            <div className="text-[11px] font-sans text-slate-500">
              {agreement.termsText}
            </div>
          </div>

          {/* Legal Text */}
          <pre className="font-serif whitespace-pre-wrap text-xs md:text-sm leading-relaxed text-slate-800 font-normal">
            {agreement.text}
          </pre>

          {/* Legal Stamp Notice */}
          <div className="pt-4 border-t border-slate-200 font-sans text-[11px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Affix LKR 25/- or 50/- Revenue Stamp prior to signing</span>
            </span>
            <span className="italic">Galle, Southern Province</span>
          </div>
        </div>
      </div>

      {printablePortal}
    </div>
  );
};
