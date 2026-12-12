import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { CreditCard, Download, Eye, FileText, Info, Pill, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/stores/authStore';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

interface ReportRecord {
  id: string;
  patientId: string;
  title: string;
  category: string;
  hospitalName: string;
  status: string;
  date: string;
  summaryNote: string;
  storagePath?: string;
}

export function ReportsPage() {
  const { firebaseUser } = useAuthStore();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [previewReport, setPreviewReport] = useState<ReportRecord | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    const q = query(collection(db, 'reports'), where('patientId', '==', firebaseUser.uid));
    return onSnapshot(q, (snap) => {
      setReports(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) })),
      );
    });
  }, [firebaseUser]);

  const handleDownload = (report: ReportRecord) => {
    const content = [
      'HEALTH MATE — REPORT SUMMARY (DEMO)',
      `Title: ${report.title}`,
      `Category: ${report.category}`,
      `Hospital: ${report.hospitalName}`,
      `Date: ${report.date}`,
      `Status: ${report.status}`,
      '',
      `Note: ${report.summaryNote}`,
      'Disclaimer: AIRA cannot interpret lab results. Please consult your doctor.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="hm-glass-card rounded-card-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-dark">
              Reports & Care Records
            </h1>
            <p className="text-sm text-slate-600">
              View or download your diagnostic reports, billing invoices, and medicine guides.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/billing')}
              className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300 bg-white px-4 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
            >
              <CreditCard className="h-3.5 w-3.5 text-primary" />
              <span>Billing Details</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/medicines')}
              className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300 bg-white px-4 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
            >
              <Pill className="h-3.5 w-3.5 text-primary" />
              <span>Medicine Info</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/90 px-5 py-3.5 flex items-start gap-3 text-xs text-primary-dark">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <span>
            AIRA can help locate and download your reports, but{' '}
            <strong>cannot interpret clinical lab results</strong>. Please discuss results directly
            with your treating doctor.
          </span>
        </div>

        {reports.length === 0 ? (
          <div className="hm-glass-card rounded-card p-6 text-sm text-slate-600">
            No reports available yet. Reports appear automatically once diagnostic tests are
            completed in your hospital journey.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reports.map((rep) => (
              <div key={rep.id} className="hm-glass-card rounded-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-primary-dark">
                        {rep.title}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {rep.category} • {rep.hospitalName}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{rep.date}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
                    {rep.status}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewReport(rep)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300 bg-white px-4 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(rep)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-primary-light px-4 py-2 text-xs font-semibold text-white shadow"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-card-lg bg-white p-6 shadow-2xl space-y-4 relative">
            <button
              type="button"
              onClick={() => setPreviewReport(null)}
              aria-label="Close report preview"
              className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-lavender-50"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="font-display text-xl font-bold text-primary-dark">
              {previewReport.title}
            </h2>
            <p className="text-xs text-slate-500">
              {previewReport.hospitalName} • {previewReport.date}
            </p>
            <div className="rounded-2xl bg-lavender-50 border border-lavender-200 p-4 text-sm text-primary-dark">
              {previewReport.summaryNote}
            </div>
            <button
              type="button"
              onClick={() => handleDownload(previewReport)}
              className="rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-white"
            >
              Download Copy
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
