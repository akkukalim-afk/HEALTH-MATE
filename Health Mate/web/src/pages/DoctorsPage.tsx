import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  MessageSquareText,
  Phone,
  Search,
  Star,
  Stethoscope,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  MessageDoctorModal,
  type MessageDoctorTarget,
} from '@/components/doctors/MessageDoctorModal';
import { HospitalMiniMap } from '@/components/maps/HospitalMiniMap';
import { fetchDoctors, fetchHospitals, type DoctorRecord } from '@/services/hospitals';
import {
  subscribePatientDoctorMessages,
  type DoctorMessageTicket,
} from '@/services/handoffs';
import { useAuthStore } from '@/stores/authStore';

export function DoctorsPage() {
  const navigate = useNavigate();
  const { firebaseUser } = useAuthStore();
  const [viewMode, setViewMode] = useState<'hospitals' | 'doctors'>('hospitals');
  const [search, setSearch] = useState('');
  const [selectedHospitalId, setSelectedHospitalId] = useState('All');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [messageTarget, setMessageTarget] = useState<MessageDoctorTarget | null>(null);
  const [sentMessages, setSentMessages] = useState<DoctorMessageTicket[]>([]);
  const [showOverviewMap, setShowOverviewMap] = useState(true);
  const [overviewHospitalId, setOverviewHospitalId] = useState('');
  const [expandedHospitalMapId, setExpandedHospitalMapId] = useState<string | null>(null);
  const [expandedDoctorMapId, setExpandedDoctorMapId] = useState<string | null>(null);

  const { data: doctors = [], isLoading: loadingDoctors } = useQuery({
    queryKey: ['doctors'],
    queryFn: fetchDoctors,
  });

  const { data: hospitals = [], isLoading: loadingHospitals } = useQuery({
    queryKey: ['hospitals'],
    queryFn: fetchHospitals,
  });

  useEffect(() => {
    if (!firebaseUser) return;
    return subscribePatientDoctorMessages(firebaseUser.uid, setSentMessages);
  }, [firebaseUser]);

  const specialties = useMemo(() => {
    const set = new Set(doctors.map((d) => d.specialty));
    return ['All', ...Array.from(set).sort()];
  }, [doctors]);

  const languages = useMemo(() => {
    const set = new Set(doctors.flatMap((d) => d.languages || []));
    return ['All', ...Array.from(set).sort()];
  }, [doctors]);

  const hospitalById = useMemo(
    () => new Map(hospitals.map((h) => [h.id, h])),
    [hospitals],
  );

  const doctorsByHospital = useMemo(() => {
    const map = new Map<string, DoctorRecord[]>();
    doctors.forEach((doc) => {
      const list = map.get(doc.hospitalId) || [];
      list.push(doc);
      map.set(doc.hospitalId, list);
    });
    return map;
  }, [doctors]);

  const filteredHospitals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hospitals.filter((h) => {
      if (!q) return true;
      const hospitalDocs = doctorsByHospital.get(h.id) || [];
      return (
        h.name.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        h.departments.some((dep) => dep.toLowerCase().includes(q)) ||
        hospitalDocs.some(
          (d) => d.name.toLowerCase().includes(q) || d.specialty.toLowerCase().includes(q),
        )
      );
    });
  }, [doctorsByHospital, hospitals, search]);

  const overviewHospital = useMemo(
    () => filteredHospitals.find((h) => h.id === overviewHospitalId) || filteredHospitals[0] || null,
    [filteredHospitals, overviewHospitalId],
  );

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (selectedHospitalId !== 'All' && doc.hospitalId !== selectedHospitalId) return false;
      if (selectedSpecialty !== 'All' && doc.specialty !== selectedSpecialty) return false;
      if (selectedLanguage !== 'All' && !doc.languages.includes(selectedLanguage)) return false;
      if (
        q &&
        !doc.name.toLowerCase().includes(q) &&
        !doc.specialty.toLowerCase().includes(q) &&
        !doc.hospitalName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [doctors, search, selectedHospitalId, selectedLanguage, selectedSpecialty]);

  const openMessageModal = (doc: DoctorRecord) => {
    setMessageTarget({
      id: doc.id,
      name: doc.name,
      specialty: doc.specialty,
      hospitalId: doc.hospitalId,
      hospitalName: doc.hospitalName,
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="hm-glass-card rounded-card-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-primary-dark">
                Hospitals, Locations & Doctors
              </h1>
              <p className="text-sm text-slate-600">
                Explore Bengaluru hospital locations, directions, and every specialist working
                there — book a slot or message a doctor directly.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              Doctor profiles are fictional Demo data
            </span>
          </div>

          {/* View switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('hospitals')}
              className={viewMode === 'hospitals' ? 'hm-chip-active' : 'hm-chip'}
            >
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" />
                <span>Hospitals & Their Doctors ({hospitals.length})</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('doctors')}
              className={viewMode === 'doctors' ? 'hm-chip-active' : 'hm-chip'}
            >
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>All Specialists ({doctors.length})</span>
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search hospital, area (Koramangala, Hebbal...), doctor, or specialty..."
                className="w-full rounded-2xl border border-lavender-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <select
              value={selectedSpecialty}
              onChange={(e) => {
                setSelectedSpecialty(e.target.value);
                setViewMode('doctors');
              }}
              aria-label="Filter by specialty"
              className="rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
            >
              {specialties.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Specialties' : s}
                </option>
              ))}
            </select>

            <select
              value={selectedLanguage}
              onChange={(e) => {
                setSelectedLanguage(e.target.value);
                setViewMode('doctors');
              }}
              aria-label="Filter by language"
              className="rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
            >
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l === 'All' ? 'All Languages' : l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View 1: Hospitals with Location + All Doctors working there */}
        {viewMode === 'hospitals' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-primary-dark">
                Bengaluru Hospitals ({filteredHospitals.length})
              </h2>
              {filteredHospitals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowOverviewMap((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary-dark hover:border-primary"
                >
                  <MapIcon className="h-3.5 w-3.5 text-primary" />
                  <span>{showOverviewMap ? 'Hide Mini Map' : 'Show Mini Map'}</span>
                </button>
              )}
            </div>

            {showOverviewMap && overviewHospital && (
              <div className="hm-glass-card rounded-card-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {filteredHospitals.map((h) => {
                    const active = h.id === overviewHospital.id;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setOverviewHospitalId(h.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'bg-primary text-white shadow-sm'
                            : 'border border-lavender-300 bg-white text-primary-dark hover:border-primary'
                        }`}
                      >
                        {h.name.split(' ').slice(0, 3).join(' ')}
                      </button>
                    );
                  })}
                </div>
                <HospitalMiniMap
                  hospitalName={overviewHospital.name}
                  address={overviewHospital.address}
                  lat={overviewHospital.lat}
                  lng={overviewHospital.lng}
                  heightClass="h-56"
                />
              </div>
            )}

            {loadingHospitals ? (
              <div className="hm-glass-card rounded-card p-6 text-sm text-slate-500">
                Loading hospitals...
              </div>
            ) : (
              <div className="space-y-4">
                {filteredHospitals.map((hosp) => {
                  const hospDoctors = doctorsByHospital.get(hosp.id) || [];
                  const isCardMapOpen = expandedHospitalMapId === hosp.id;
                  return (
                    <div
                      key={hosp.id}
                      className="hm-glass-card rounded-card-lg p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 border-b border-lavender-200 pb-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Building2 className="h-5 w-5 text-primary shrink-0" />
                            <h3 className="font-display text-lg font-bold text-primary-dark">
                              {hosp.name}
                            </h3>
                            {hosp.emergency24x7 && (
                              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                                24x7 Emergency
                              </span>
                            )}
                            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {hosp.rating.toFixed(1)}
                            </span>
                          </div>

                          <p className="flex items-start gap-1.5 text-xs text-slate-600">
                            <MapPin className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                            <span>
                              {hosp.address} ({hosp.lat.toFixed(4)}, {hosp.lng.toFixed(4)})
                            </span>
                          </p>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {hosp.departments.map((dep) => (
                              <span
                                key={dep}
                                className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[10px] font-medium text-primary-dark"
                              >
                                {dep}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap md:flex-col items-start md:items-end gap-2 shrink-0">
                          <button
                            type="button"
                            aria-expanded={isCardMapOpen}
                            onClick={() => {
                              setOverviewHospitalId(hosp.id);
                              setExpandedHospitalMapId(isCardMapOpen ? null : hosp.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white shadow hover:bg-primary-light"
                          >
                            <MapIcon className="h-3.5 w-3.5" />
                            <span>{isCardMapOpen ? 'Hide Mini Map' : 'Mini Map'}</span>
                          </button>
                          <a
                            href={`tel:${hosp.phone}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            <span>{hosp.phone}</span>
                          </a>
                          {hosp.sourceUrl && (
                            <a
                              href={hosp.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-primary"
                            >
                              <span>Source: {hosp.source}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      {isCardMapOpen && (
                        <HospitalMiniMap
                          hospitalName={hosp.name}
                          address={hosp.address}
                          lat={hosp.lat}
                          lng={hosp.lng}
                          heightClass="h-48"
                          onClose={() => setExpandedHospitalMapId(null)}
                        />
                      )}

                      {/* Doctors working at this hospital */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-primary">
                            Doctors at {hosp.name} ({hospDoctors.length})
                          </h4>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedHospitalId(hosp.id);
                              setViewMode('doctors');
                            }}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            View in full list
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {hospDoctors.map((doc) => (
                            <div
                              key={doc.id}
                              className="rounded-2xl border border-lavender-200 bg-white/85 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-display text-sm font-bold text-primary-dark">
                                    {doc.name}
                                  </span>
                                  {doc.isDemo && (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                      Demo data
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-semibold text-primary">
                                  {doc.specialty} • {doc.experienceYears} yrs
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Speaks: {doc.languages.join(', ')}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openMessageModal(doc)}
                                  className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-white px-3 py-1.5 text-xs font-semibold text-primary-dark hover:border-primary"
                                >
                                  <MessageSquareText className="h-3.5 w-3.5 text-primary" />
                                  <span>Message</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/appointments?doctorId=${doc.id}`)}
                                  className="rounded-full bg-gradient-to-r from-primary to-primary-light px-3.5 py-1.5 text-xs font-semibold text-white shadow"
                                >
                                  Select
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* View 2: All Specialists */}
        {viewMode === 'doctors' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-primary-dark">
                Specialists ({filteredDoctors.length})
              </h2>
              <select
                value={selectedHospitalId}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                aria-label="Filter by hospital"
                className="rounded-full border border-lavender-300 bg-white px-4 py-1.5 text-xs font-medium text-primary-dark"
              >
                <option value="All">All Hospitals</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>

            {loadingDoctors ? (
              <div className="hm-glass-card rounded-card p-6 text-sm text-slate-500">
                Loading doctors...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDoctors.map((doc) => {
                  const docHospital = hospitalById.get(doc.hospitalId);
                  const isDocMapOpen = expandedDoctorMapId === doc.id;
                  return (
                    <div
                      key={doc.id}
                      className="hm-glass-card rounded-card p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-light to-primary text-white font-display font-bold">
                          {doc.name.replace('Dr. ', '').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-primary-dark truncate">
                              {doc.name}
                            </h3>
                            {doc.isDemo && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Demo data
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-primary">{doc.specialty}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{doc.hospitalName}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>{doc.experienceYears} yrs exp</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {doc.rating.toFixed(1)}
                            </span>
                            <span>{doc.languages.join(', ')}</span>
                          </div>
                        </div>
                      </div>

                      {isDocMapOpen && (
                        <HospitalMiniMap
                          hospitalName={docHospital?.name || doc.hospitalName}
                          address={docHospital?.address}
                          lat={docHospital?.lat}
                          lng={docHospital?.lng}
                          heightClass="h-44"
                          onClose={() => setExpandedDoctorMapId(null)}
                        />
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-lavender-200 pt-3">
                        <div className="text-xs">
                          <span className="text-slate-500">Next slot: </span>
                          <span className="font-semibold text-primary-dark">
                            {doc.nextAvailableLabel || 'Today 4:30 PM'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-expanded={isDocMapOpen}
                            onClick={() => setExpandedDoctorMapId(isDocMapOpen ? null : doc.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-white px-3 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
                          >
                            <MapIcon className="h-3.5 w-3.5 text-primary" />
                            <span>{isDocMapOpen ? 'Hide Map' : 'Map'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openMessageModal(doc)}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-white px-3.5 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
                          >
                            <MessageSquareText className="h-3.5 w-3.5 text-primary" />
                            <span>Message</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/appointments?doctorId=${doc.id}`)}
                            className="rounded-full bg-gradient-to-r from-primary to-primary-light px-5 py-2 text-xs font-semibold text-white shadow hover:opacity-95"
                          >
                            Select
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Sent Messages to Doctors */}
        {sentMessages.length > 0 && (
          <section className="hm-glass-card rounded-card-lg p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-primary-dark">
              Your Messages to Doctors & Care Team ({sentMessages.length})
            </h2>
            <div className="space-y-2.5">
              {sentMessages.slice(0, 5).map((ticket) => (
                <div
                  key={ticket.id}
                  className="rounded-2xl border border-lavender-200 bg-white/85 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-primary-dark">{ticket.reason}</span>
                    <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-slate-600">{ticket.summary}</p>
                  {ticket.messages &&
                    ticket.messages
                      .filter((m) => m.sender === 'staff')
                      .map((m, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-900"
                        >
                          <strong>Care Team Reply:</strong> {m.text}
                        </div>
                      ))}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {messageTarget && (
        <MessageDoctorModal doctor={messageTarget} onClose={() => setMessageTarget(null)} />
      )}
    </DashboardLayout>
  );
}
