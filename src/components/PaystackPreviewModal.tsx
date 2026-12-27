import { CreditCard, Landmark, ShieldCheck, X } from 'lucide-react';
import React, { useState } from 'react';
import type { PaymentCurrency } from '../types';
import { EJPHCM_MASTHEAD } from '../types';

interface PaystackPreviewModalProps {
  open: boolean;
  reference: string;
  displayAmount: string;
  currency: PaymentCurrency;
  authorEmail: string;
  articleTitle: string;
  onClose: () => void;
  onConfirmPayment: (channel: string) => Promise<void>;
}

export function PaystackPreviewModal({
  open,
  reference,
  displayAmount,
  currency,
  authorEmail,
  articleTitle,
  onClose,
  onConfirmPayment,
}: PaystackPreviewModalProps) {
  const [channel, setChannel] = useState<'card' | 'bank_transfer' | 'ussd'>('card');
  const [processing, setProcessing] = useState(false);

  if (!open) return null;

  const handlePay = async () => {
    setProcessing(true);
    try {
      await onConfirmPayment(channel);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/65 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paystack-modal-title"
    >
      <div className="w-full max-w-md border border-[#D6CEBE] bg-[#FCFBF8] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#D6CEBE] bg-[#1C1917] px-6 py-4 text-[#FCFBF8]">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#FDBA74]">
              Paystack Checkout (Test Preview)
            </p>
            <h3 id="paystack-modal-title" className="font-serif text-lg font-semibold">
              {EJPHCM_MASTHEAD.shortName} Publication Fee
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-1.5 text-[#D6CEBE] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-baseline justify-between border-b border-[#D6CEBE] pb-4">
            <div className="min-w-0 pr-4">
              <p className="text-xs text-[#57534E] truncate">{authorEmail}</p>
              <p className="mt-0.5 text-sm font-medium text-[#1C1917] line-clamp-1">
                {articleTitle}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#57534E]">{reference}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-[#57534E]">{currency}</p>
              <p className="font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                {displayAmount}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#1C1917] mb-2">Select Payment Channel</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setChannel('card')}
                className={`flex flex-col items-center gap-1.5 border p-3 text-xs font-medium transition-colors ${
                  channel === 'card'
                    ? 'border-[#9A3412] bg-[#9A3412]/5 text-[#9A3412]'
                    : 'border-[#D6CEBE] bg-[#F7F4EE] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>Card</span>
              </button>
              <button
                type="button"
                onClick={() => setChannel('bank_transfer')}
                className={`flex flex-col items-center gap-1.5 border p-3 text-xs font-medium transition-colors ${
                  channel === 'bank_transfer'
                    ? 'border-[#9A3412] bg-[#9A3412]/5 text-[#9A3412]'
                    : 'border-[#D6CEBE] bg-[#F7F4EE] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Landmark className="h-4 w-4" />
                <span>Transfer</span>
              </button>
              <button
                type="button"
                onClick={() => setChannel('ussd')}
                className={`flex flex-col items-center gap-1.5 border p-3 text-xs font-medium transition-colors ${
                  channel === 'ussd'
                    ? 'border-[#9A3412] bg-[#9A3412]/5 text-[#9A3412]'
                    : 'border-[#D6CEBE] bg-[#F7F4EE] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>USSD</span>
              </button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#57534E]">
            Supports Nigerian Naira cards, bank transfers, USSD, and international Visa/Mastercard.
            Set <span className="font-mono">PAYSTACK_SECRET_KEY</span> in Settings → Secrets to
            redirect to live Paystack Checkout.
          </p>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={handlePay}
              className="bg-[#9A3412] px-5 py-2.5 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12] disabled:opacity-60 transition-colors tabular-nums"
            >
              {processing ? 'Verifying Payment...' : `Pay ${displayAmount}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
