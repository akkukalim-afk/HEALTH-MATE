import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  CalendarCheck2,
  Download,
  MessageSquare,
  Smile,
  Zap,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import type { JourneyRecord } from '@/services/journeys';

interface DailyAnalyticsDoc {
  id: string;
  date: string;
  totalConversations?: number;
  appointmentsBooked?: number;
  airaAutomatedBookings?: number;
  emergencyCount?: number;
  escalationCount?: number;
  languages?: Record<string, number>;
  peakHours?: Record<string, number>;
  escalationReasons?: Record<string, number>;
}

type DateRange = 'today' | '7d' | '30d' | 'all';

export function AdminPage() {
  const [dateRange, setDateRange] = useState<DateRange>('7d');
  const [dailyDocs, setDailyDocs] = useState<DailyAnalyticsDoc[]>([]);
  const [conversationsCount, setConversationsCount] = useState(0);
  const [satisfactionStats, setSatisfactionStats] = useState({ up: 0, total: 0 });
  const [appointmentsStats, setAppointmentsStats] = useState({
    total: 0,
    noShow: 0,
    recovered: 0,
  });
  const [handoffsCount, setHandoffsCount] = useState(0);
  const [journeys, setJourneys] = useState<JourneyRecord[]>([]);

  useEffect(() => {
    const unsubDaily = onSnapshot(
      query(collection(db, 'analytics', 'daily', 'days')),
      (snap) => {
        setDailyDocs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DailyAnalyticsDoc, 'id'>) })),
        );
      },
    );

    const unsubConvs = onSnapshot(query(collection(db, 'conversations')), (snap) => {
      setConversationsCount(snap.size);
      let up = 0;
      let total = 0;
      snap.docs.forEach((d) => {
        const sat = d.data().satisfaction;
        if (sat === 'up' || sat === 'down') {
          total += 1;
          if (sat === 'up') up += 1;
        }
      });
      setSatisfactionStats({ up, total });
    });

    const unsubAppts = onSnapshot(query(collection(db, 'appointments')), (snap) => {
      let noShow = 0;
      let confirmed = 0;
      snap.docs.forEach((d) => {
        const st = d.data().status;
        if (st === 'no_show') noShow += 1;
        if (st === 'confirmed') confirmed += 1;
      });
      setAppointmentsStats({ total: snap.size, noShow, recovered: Math.min(noShow, confirmed) });
    });

    const unsubHandoffs = onSnapshot(query(collection(db, 'handoffs')), (snap) => {
      setHandoffsCount(snap.size);
    });

    const unsubJourneys = onSnapshot(query(collection(db, 'journeys')), (snap) => {
      setJourneys(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JourneyRecord, 'id'>) })),
      );
    });

    return () => {
      unsubDaily();
      unsubConvs();
      unsubAppts();
      unsubHandoffs();
      unsubJourneys();
    };
  }, []);

  const filteredDaily = useMemo(() => {
    const now = Date.now();
    const maxDays = dateRange === 'today' ? 1 : dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 3650;
    return dailyDocs.filter((d) => {
      const ts = new Date(`${d.date || d.id}T00:00:00Z`).getTime();
      if (!Number.isFinite(ts)) return true;
      return now - ts <= maxDays * 86_400_000;
    });
  }, [dailyDocs, dateRange]);

  const kpis = useMemo(() => {
    const aggConvs = filteredDaily.reduce((s, d) => s + Number(d.totalConversations || 0), 0);
    const aggBooked = filteredDaily.reduce((s, d) => s + Number(d.appointmentsBooked || 0), 0);
    const aggAuto = filteredDaily.reduce((s, d) => s + Number(d.airaAutomatedBookings || 0), 0);
    const aggEsc = filteredDaily.reduce((s, d) => s + Number(d.escalationCount || 0), 0);

    const totalConvs = Math.max(aggConvs, conversationsCount);
    const totalBooked = Math.max(aggBooked, appointmentsStats.total);
    const automationRate = totalBooked > 0 ? Math.round((Math.min(aggAuto || totalBooked, totalBooked) / totalBooked) * 100) : 100;
    const noShowRate =
      totalBooked > 0 ? Math.round((appointmentsStats.noShow / totalBooked) * 100) : 0;
    const satisfactionRate =
      satisfactionStats.total > 0
        ? Math.round((satisfactionStats.up / satisfactionStats.total) * 100)
        : 100;

    return {
      totalConvs,
      totalBooked,
      automationRate,
      noShowRate,
      escalations: Math.max(aggEsc, handoffsCount),
      satisfactionRate,
    };
  }, [appointmentsStats, conversationsCount, filteredDaily, handoffsCount, satisfactionStats]);

  const languageChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredDaily.forEach((d) => {
      Object.entries(d.languages || {}).forEach(([lang, val]) => {
        counts[lang] = (counts[lang] || 0) + Number(val || 0);
      });
    });
    const entries = Object.entries(counts).map(([language, count]) => ({ language, count }));
    return entries.length > 0 ? entries : [{ language: 'en', count: kpis.totalConvs || 1 }];
  }, [filteredDaily, kpis.totalConvs]);

  const peakHoursData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredDaily.forEach((d) => {
      Object.entries(d.peakHours || {}).forEach(([hr, val]) => {
        counts[hr] = (counts[hr] || 0) + Number(val || 0);
      });
    });
    const entries = Object.entries(counts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([hour, conversations]) => ({ hour: `${hour}:00`, conversations }));
    return entries.length > 0 ? entries : [{ hour: '12:00', conversations: kpis.totalConvs || 1 }];
  }, [filteredDaily, kpis.totalConvs]);

  const escalationData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredDaily.forEach((d) => {
      Object.entries(d.escalationReasons || {}).forEach(([reason, val]) => {
        counts[reason] = (counts[reason] || 0) + Number(val || 0);
      });
    });
    const entries = Object.entries(counts).map(([reason, count]) => ({ reason, count }));
    return entries.length > 0 ? entries : [{ reason: 'none', count: 0 }];
  }, [filteredDaily]);

  const bottleneckData = useMemo(() => {
    const stageCounts: Record<string, number> = {};
    journeys.forEach((j) => {
      const stage = j.currentStage || 'First contact';
      stageCounts[stage] = (stageCounts[stage] || 0) + 1;
    });
    const entries = Object.entries(stageCounts).map(([stage, patients]) => ({ stage, patients }));
    return entries.length > 0 ? entries : [{ stage: 'First contact', patients: 0 }];
  }, [journeys]);

  const handleExportCsv = () => {
    const headers = [
      'date',
      'totalConversations',
      'appointmentsBooked',
      'airaAutomatedBookings',
      'escalationCount',
      'emergencyCount',
    ];
    const rows = filteredDaily.map((d) =>
      [
        d.date || d.id,
        d.totalConversations || 0,
        d.appointmentsBooked || 0,
        d.airaAutomatedBookings || 0,
        d.escalationCount || 0,
        d.emergencyCount || 0,
      ].join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `health-mate-analytics-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kanbanGroups = useMemo(() => {
    const groups: Record<string, JourneyRecord[]> = {};
    journeys.forEach((j) => {
      const key = j.currentStage || 'In Progress';
      if (!groups[key]) groups[key] = [];
      groups[key]!.push(j);
    });
    return Object.entries(groups);
  }, [journeys]);

  const statCards = [
    { label: 'Total Conversations', value: kpis.totalConvs, icon: MessageSquare },
    { label: 'Appointments Booked', value: kpis.totalBooked, icon: CalendarCheck2 },
    { label: 'AIRA Automation Rate', value: `${kpis.automationRate}%`, icon: Zap },
    { label: 'No-Show Rate', value: `${kpis.noShowRate}%`, icon: Activity },
    { label: 'Escalations', value: kpis.escalations, icon: AlertTriangle },
    { label: 'Satisfaction', value: `${kpis.satisfactionRate}%`, icon: Smile },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header & Controls */}
        <div className="hm-glass-card rounded-card-lg p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-dark">
              Hospital Admin Analytics
            </h1>
            <p className="text-sm text-slate-600">
              Live operational KPIs, language mix, escalation trends, and journey bottlenecks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['today', '7d', '30d', 'all'] as DateRange[]).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setDateRange(range)}
                className={dateRange === range ? 'hm-chip-active' : 'hm-chip'}
              >
                {range === 'today'
                  ? 'Today'
                  : range === '7d'
                    ? '7 Days'
                    : range === '30d'
                      ? '30 Days'
                      : 'All Time'}
              </button>
            ))}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-full bg-sidebar px-4 py-2 text-xs font-semibold text-white shadow hover:bg-sidebar-hover"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="hm-glass-card rounded-card p-4 space-y-2">
                <div className="flex items-center justify-between text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="font-display text-2xl font-extrabold text-primary-dark">
                  {card.value}
                </div>
                <div className="text-[11px] font-medium text-slate-500">{card.label}</div>
              </div>
            );
          })}
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="hm-glass-card rounded-card-lg p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-primary-dark">
              Language Distribution
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={languageChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E4FF" />
                  <XAxis dataKey="language" stroke="#2E2A8C" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#2E2A8C" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#5B5BF0" radius={[8, 8, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="hm-glass-card rounded-card-lg p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-primary-dark">
              Peak Hours Activity
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={peakHoursData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E4FF" />
                  <XAxis dataKey="hour" stroke="#2E2A8C" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#2E2A8C" fontSize={12} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="conversations"
                    stroke="#6C63FF"
                    fill="#D6CCFF"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="hm-glass-card rounded-card-lg p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-primary-dark">
              Escalation Reasons
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={escalationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E4FF" />
                  <XAxis dataKey="reason" stroke="#2E2A8C" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#2E2A8C" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#F43F5E" radius={[8, 8, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="hm-glass-card rounded-card-lg p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-primary-dark">
              Journey Stage Bottlenecks
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bottleneckData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E4FF" />
                  <XAxis dataKey="stage" stroke="#2E2A8C" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#2E2A8C" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="patients" fill="#2B2D5B" radius={[8, 8, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Journey Kanban Board */}
        <section className="hm-glass-card rounded-card-lg p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-primary-dark">
            Journey Board (by Stage)
          </h2>
          {kanbanGroups.length === 0 ? (
            <p className="text-sm text-slate-500">No active journeys yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {kanbanGroups.map(([stage, items]) => (
                <div
                  key={stage}
                  className="rounded-2xl border border-lavender-200 bg-white/80 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-primary-dark">
                    <span>{stage}</span>
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-primary">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {items.map((j) => (
                      <div
                        key={j.id}
                        className="rounded-xl border border-lavender-200 bg-lavender-50/70 p-2.5 text-xs"
                      >
                        <div className="font-semibold text-primary-dark">
                          {j.patientName} ({j.token})
                        </div>
                        <div className="text-slate-500">{j.doctorName}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
