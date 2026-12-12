import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { CheckCircle2, CreditCard, Loader2, ShieldCheck } from 'lucide-react';
import { db, functions, shouldUseCloudFunctions } from '@/lib/firebase';
import { useAuthStore } from '@/stores/authStore';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

interface BillingItem {
  label: string;
  amount: number;
  explanation?: string;
}

interface BillingRecord {
  id: string;
  patientId: string;
  invoiceNumber: string;
  hospitalName: string;
  items: BillingItem[];
  total: number;
  insuranceStatus: string;
  status: 'unpaid' | 'paid';
  paymentRef?: string;
  createdAt: string;
}

export function BillingPage() {
  const { firebaseUser } = useAuthStore();
  const [bills, setBills] = useState<BillingRecord[]>([]);
  const [payingId, setPayingId] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    const q = query(collection(db, 'billing'), where('patientId', '==', firebaseUser.uid));
    return onSnapshot(q, (snap) => {
      setBills(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BillingRecord, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    });
  }, [firebaseUser]);

  const handlePayMock = async (billingId: string) => {
    setPayingId(billingId);
    try {
      if (shouldUseCloudFunctions()) {
        try {
          const fn = httpsCallable<{ billingId: string }, { ok: boolean }>(
            functions,
            'payMockInvoice',
          );
          await fn({ billingId });
          return;
        } catch (err) {
          if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
        }
      }
      await updateDoc(doc(db, 'billing', billingId), {
        status: 'paid',
        paidAt: new Date().toISOString(),
        paymentRef: `MOCK-PAY-${Math.floor(100000 + Math.random() * 900000)}`,
      });
    } finally {
      setPayingId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="hm-glass-card rounded-card-lg p-6">
          <h1 className="font-display text-2xl font-bold text-primary-dark">
            Billing & Invoices
          </h1>
          <p className="text-sm text-slate-600">
            Plain-language breakdown of hospital charges, insurance status, and mock Pay Now link.
          </p>
        </div>

        {bills.length === 0 ? (
          <div className="hm-glass-card rounded-card p-6 text-sm text-slate-600">
            No hospital invoices yet. Invoices appear once your visit reaches the Billing stage.
          </div>
        ) : (
          <div className="space-y-4">
            {bills.map((bill) => (
              <div key={bill.id} className="hm-glass-card rounded-card-lg p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender-200 pb-3">
                  <div>
                    <div className="font-display text-lg font-bold text-primary-dark">
                      {bill.invoiceNumber} • {bill.hospitalName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Insurance: {bill.insuranceStatus}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      bill.status === 'paid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {bill.status}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {bill.items.map((item, i) => (
                    <div
                      key={i}
                      className="rounded-2xl bg-white/80 border border-lavender-200 p-3.5 flex items-start justify-between gap-4"
                    >
                      <div>
                        <div className="text-sm font-semibold text-primary-dark">{item.label}</div>
                        {item.explanation && (
                          <div className="text-xs text-slate-500 mt-0.5">{item.explanation}</div>
                        )}
                      </div>
                      <div className="font-display font-bold text-sm text-primary-dark shrink-0">
                        ₹{item.amount}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-lavender-200">
                  <div>
                    <span className="text-xs text-slate-500 block">Total Amount</span>
                    <span className="font-display text-2xl font-extrabold text-primary-dark">
                      ₹{bill.total}
                    </span>
                  </div>

                  {bill.status === 'paid' ? (
                    <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-5 py-2.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Paid ({bill.paymentRef || 'Demo Receipt'})</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={payingId === bill.id}
                      onClick={() => void handlePayMock(bill.id)}
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-6 py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50"
                    >
                      {payingId === bill.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4" />
                      )}
                      <span>Pay Now (Mock)</span>
                    </button>
                  )}
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                  <span>Demo payment link — no real money or card details are processed.</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
