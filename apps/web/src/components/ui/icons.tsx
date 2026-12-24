/** 1.8px stroke line icons, rounded caps (brand book). Colour comes from `currentColor`. */
type P = { className?: string; size?: number };
const base = (size = 22) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const IconBack = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
);
export const IconHome = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 10l8-6 8 6v10H4z" />
    <path d="M10 20v-6h4v6" />
  </svg>
);
export const IconHeart = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
  </svg>
);
export const IconList = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M8 9h8M8 13h8M8 17h5" />
  </svg>
);
export const IconShield = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);
export const IconSearch = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
);
export const IconUpload = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 16V4" />
    <path d="M7 9l5-5 5 5" />
    <path d="M4 20h16" />
  </svg>
);
export const IconFlag = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 21V4" />
    <path d="M5 4h11l-2 4 2 4H5" />
  </svg>
);
export const IconBell = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" />
    <path d="M10 20h4" />
  </svg>
);

/* Matchima.org learning-site icons (boards OnlineHomeV3*, bottom nav). */
export const IconBook = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
    <path d="M5 17a3 3 0 0 1 3-3h11" />
  </svg>
);
export const IconPractice = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="6" r="2.5" />
    <path d="M5 20c1-4 3.5-6 7-6s6 2 7 6" />
    <path d="M7 14l5 2 5-2" />
  </svg>
);
export const IconSparkle = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z" />
    <path d="M19 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
  </svg>
);
export const IconLibrary = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 4h3v16H5zM10 4h3v16h-3z" />
    <path d="m15 5 3-.8 3.2 15.4-3 .8z" />
  </svg>
);
export const IconLogin = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M10 17l5-5-5-5" />
    <path d="M15 12H3" />
    <path d="M14 4h5v16h-5" />
  </svg>
);
export const IconUser = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5" />
  </svg>
);
export const IconArrowRight = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </svg>
);
export const IconChevronRight = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);
export const IconClock = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
export const IconPhone = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />
  </svg>
);
export const IconXCircle = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9 9l6 6M15 9l-6 6" />
  </svg>
);
export const IconClose = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const IconBookmark = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6 4h12v16l-6-4-6 4z" />
  </svg>
);
export const IconQuote = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M9 7H6a1 1 0 00-1 1v4h4v-1M19 7h-3a1 1 0 00-1 1v4h4v-1M9 12c0 3-1 4-3 5M19 12c0 3-1 4-3 5" />
  </svg>
);
export const IconType = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 19l5-14 5 14M6 14h6M15 19l3-8 3 8M16 16.5h4" />
  </svg>
);
export const IconCheck = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
export const IconPill = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="3.5" y="9" width="17" height="6" rx="3" transform="rotate(-45 12 12)" />
    <path d="M9.5 9.5l5 5" />
  </svg>
);
export const IconBolt = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />
  </svg>
);
export const IconBox = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z" />
    <path d="M3.5 7.5L12 12l8.5-4.5M12 12v9" />
  </svg>
);
export const IconTemple = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 2.5v3M5 10l7-4.5 7 4.5M3.5 10h17M6 10v9M18 10v9M10 19v-5h4v5M3 19.5h18" />
  </svg>
);
/* Request kinds (UI-Mobile-MonkRequest). */
export const IconRobe = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M8 4l4 3 4-3 4 4-2.5 3V20h-11v-9L4 8z" />
    <path d="M8 4l8.5 11" />
  </svg>
);
export const IconRain = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.4 1.5A3.3 3.3 0 0 1 17 14z" />
    <path d="M8 17l-1 3M12.5 17l-1 3M17 17l-1 3" />
  </svg>
);
export const IconCamera = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" />
    <circle cx="12" cy="13" r="3.2" />
  </svg>
);

/** Bottom-menu and state icons (boards OnlineStateBrowser · OnlineStateError, 1.7px stroke). */
export const IconCap = ({ className, size }: P) => (
  <svg {...base(size)} strokeWidth={1.7} className={className}>
    <path d="M3 8l9-4 9 4-9 4z" />
    <path d="M7 10v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5" />
  </svg>
);
export const IconTarget = ({ className, size }: P) => (
  <svg {...base(size)} strokeWidth={1.7} className={className}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const IconWheel = ({ className, size }: P) => (
  <svg {...base(size)} strokeWidth={1.7} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="2" />
    <path d="M12 3.5v6.5M12 14v6.5M3.5 12H10M14 12h6.5M6 6l4.6 4.6M13.4 13.4 18 18M18 6l-4.6 4.6M10.6 13.4 6 18" />
  </svg>
);
export const IconChat = ({ className, size }: P) => (
  <svg {...base(size)} strokeWidth={1.5} className={className}>
    <path d="M4 5h16v11H9l-5 4z" />
    <path d="M8 10h8" />
  </svg>
);
export const IconWifiOff = ({ className, size }: P) => (
  <svg {...base(size)} strokeWidth={1.5} className={className}>
    <path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0" />
    <path d="M3 3l18 18" />
  </svg>
);
/** ไมค์เปิด · ไมค์ปิด · ยกมือ, in ห้องสนทนาสด (the boards draw them as emoji; the brand book has line icons only). */
export const IconMic = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
  </svg>
);
export const IconMicOff = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.6-1.5" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 10.4 5.2M18.5 11.5c0 .8-.1 1.5-.4 2.2M12 18v3M4 4l16 16" />
  </svg>
);
export const IconHand = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6M14 11V6a1.5 1.5 0 0 1 3 0v8.5a6.5 6.5 0 0 1-6.5 6.5c-2.4 0-4-1-5.2-3L3.6 14.7a1.5 1.5 0 0 1 2.5-1.6L8 15.5" />
  </svg>
);
