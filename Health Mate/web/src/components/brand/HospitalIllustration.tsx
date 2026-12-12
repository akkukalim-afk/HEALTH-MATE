export function HeroHospitalBackdrop() {
  return (
    <svg
      viewBox="0 0 420 260"
      className="w-full h-full opacity-75 pointer-events-none select-none"
      fill="none"
      aria-hidden="true"
    >
      {/* Soft clouds */}
      <ellipse cx="75" cy="52" rx="34" ry="13" fill="#FFFFFF" fillOpacity="0.7" />
      <ellipse cx="345" cy="46" rx="38" ry="14" fill="#FFFFFF" fillOpacity="0.65" />

      {/* Side wings */}
      <rect x="44" y="118" width="76" height="114" rx="14" fill="#DFD7FF" fillOpacity="0.6" />
      <rect x="300" y="126" width="76" height="106" rx="14" fill="#DFD7FF" fillOpacity="0.6" />

      {/* Main central hospital building */}
      <rect x="112" y="68" width="196" height="164" rx="20" fill="#ECE6FF" stroke="#D5CAFF" strokeWidth="2" />
      <rect x="178" y="42" width="64" height="32" rx="10" fill="#FFFFFF" stroke="#D5CAFF" strokeWidth="2" />
      {/* Hospital cross */}
      <path d="M206 49h8v6h6v8h-6v6h-8v-6h-6v-8h6v-6Z" fill="#6C63FF" fillOpacity="0.75" />

      {/* Windows */}
      <g fill="#FFFFFF" fillOpacity="0.85">
        <rect x="134" y="96" width="28" height="22" rx="6" />
        <rect x="176" y="96" width="28" height="22" rx="6" />
        <rect x="218" y="96" width="28" height="22" rx="6" />
        <rect x="260" y="96" width="28" height="22" rx="6" />
        <rect x="134" y="132" width="28" height="22" rx="6" />
        <rect x="176" y="132" width="28" height="22" rx="6" />
        <rect x="218" y="132" width="28" height="22" rx="6" />
        <rect x="260" y="132" width="28" height="22" rx="6" />
        <rect x="60" y="140" width="20" height="18" rx="4" />
        <rect x="88" y="140" width="20" height="18" rx="4" />
        <rect x="314" y="146" width="20" height="18" rx="4" />
        <rect x="342" y="146" width="20" height="18" rx="4" />
      </g>

      {/* Entrance */}
      <rect x="184" y="180" width="52" height="52" rx="10" fill="#CFC4FF" />
      {/* Trees */}
      <circle cx="34" cy="198" r="22" fill="#C9C0FA" fillOpacity="0.7" />
      <circle cx="386" cy="202" r="20" fill="#C9C0FA" fillOpacity="0.7" />
      <rect x="16" y="230" width="388" height="8" rx="4" fill="#CFC4FF" fillOpacity="0.55" />
    </svg>
  );
}

export function FooterHospitalBanner() {
  return (
    <svg
      viewBox="0 0 1200 110"
      className="w-full max-w-5xl mx-auto h-16 md:h-24 opacity-55 pointer-events-none select-none"
      fill="none"
      aria-hidden="true"
    >
      <path d="M40 96H1160" stroke="#C8BCFF" strokeWidth="3" strokeLinecap="round" />
      {/* Left trees */}
      <circle cx="140" cy="70" r="20" fill="#D5CAFF" />
      <circle cx="176" cy="76" r="16" fill="#DFD7FF" />
      <rect x="138" y="78" width="4" height="18" fill="#B5A6F7" />
      {/* Mini hospital silhouette */}
      <rect x="520" y="34" width="160" height="62" rx="10" fill="#DFD7FF" />
      <rect x="582" y="18" width="36" height="20" rx="6" fill="#FFFFFF" />
      <path d="M598 22h4v4h4v4h-4v4h-4v-4h-4v-4h4v-4Z" fill="#6C63FF" />
      <rect x="540" y="52" width="16" height="12" rx="3" fill="#FFFFFF" />
      <rect x="568" y="52" width="16" height="12" rx="3" fill="#FFFFFF" />
      <rect x="616" y="52" width="16" height="12" rx="3" fill="#FFFFFF" />
      <rect x="644" y="52" width="16" height="12" rx="3" fill="#FFFFFF" />
      {/* Right trees */}
      <circle cx="1020" cy="72" r="18" fill="#D5CAFF" />
      <circle cx="1055" cy="78" r="14" fill="#DFD7FF" />
      <rect x="1018" y="78" width="4" height="18" fill="#B5A6F7" />
    </svg>
  );
}
