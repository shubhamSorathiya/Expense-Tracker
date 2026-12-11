import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconHome = (p: P) => (
  <Svg {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" /></Svg>
);
export const IconChart = (p: P) => (
  <Svg {...p}><path d="M5 20V11" /><path d="M12 20V4" /><path d="M19 20v-6" /></Svg>
);
export const IconFolder = (p: P) => (
  <Svg {...p}><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2.5h7A1.5 1.5 0 0 1 19 10v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 18Z" /></Svg>
);
export const IconPlus = (p: P) => (
  <Svg {...p}><path d="M12 5v14" /><path d="M5 12h14" /></Svg>
);
export const IconSettings = (p: P) => (
  <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" /></Svg>
);
export const IconFilter = (p: P) => (
  <Svg {...p}><path d="M4 6h10" /><path d="M18 6h2" /><path d="M4 12h3" /><path d="M11 12h9" /><path d="M4 18h9" /><path d="M17 18h3" /><circle cx="16" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="15" cy="18" r="2" /></Svg>
);
export const IconChevronLeft = (p: P) => <Svg {...p}><path d="M15 5l-7 7 7 7" /></Svg>;
export const IconChevronRight = (p: P) => <Svg {...p}><path d="M9 5l7 7-7 7" /></Svg>;
export const IconChevronDown = (p: P) => <Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>;
export const IconArrowUp = (p: P) => <Svg {...p}><path d="M12 19V5" /><path d="M5 12l7-7 7 7" /></Svg>;
export const IconClose = (p: P) => <Svg {...p}><path d="M6 6l12 12" /><path d="M18 6L6 18" /></Svg>;
export const IconCheck = (p: P) => <Svg {...p} strokeWidth={2.4}><path d="M4.5 12.5l5 5 10-11" /></Svg>;
export const IconTrash = (p: P) => (
  <Svg {...p}><path d="M4 7h16" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" /><path d="M10 11v6" /><path d="M14 11v6" /></Svg>
);
export const IconPencil = (p: P) => (
  <Svg {...p}><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z" /><path d="M14.5 6.5l3 3" /></Svg>
);
export const IconArrowDownLeft = (p: P) => <Svg {...p}><path d="M16 8L8 16" /><path d="M15 16H8V9" /></Svg>;
export const IconArrowUpRight = (p: P) => <Svg {...p}><path d="M8 16L16 8" /><path d="M9 8h7v7" /></Svg>;
export const IconWarning = (p: P) => (
  <Svg {...p}><path d="M12 4.5 2.8 20h18.4L12 4.5Z" /><path d="M12 10v4" /><path d="M12 17.2h.01" /></Svg>
);
export const IconSignOut = (p: P) => (
  <Svg {...p}><path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" /><path d="M15 8l4 4-4 4" /><path d="M19 12H9" /></Svg>
);
export const IconDownload = (p: P) => (
  <Svg {...p}><path d="M12 3v12" /><path d="M7 11l5 5 5-5" /><path d="M4 20h16" /></Svg>
);
export const IconUpload = (p: P) => (
  <Svg {...p}><path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 20h16" /></Svg>
);
export const IconSun = (p: P) => (
  <Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="M4.9 4.9l1.4 1.4" /><path d="M17.7 17.7l1.4 1.4" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="M4.9 19.1l1.4-1.4" /><path d="M17.7 6.3l1.4-1.4" /></Svg>
);
export const IconMoon = (p: P) => <Svg {...p}><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></Svg>;
export const IconMonitor = (p: P) => (
  <Svg {...p}><path d="M3 5h18v11H3z" /><path d="M8 20h8" /><path d="M12 16v4" /></Svg>
);
export const IconCamera = (p: P) => (
  <Svg {...p}><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.2l1.2-2h8.2l1.2 2h2.2A1.5 1.5 0 0 1 21 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18Z" /><circle cx="12" cy="13" r="3.5" /></Svg>
);
export const IconCalendar = (p: P) => (
  <Svg {...p}><path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" /><path d="M4 10h16" /><path d="M8 3v4" /><path d="M16 3v4" /></Svg>
);
export const IconSparkle = (p: P) => (
  <Svg {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z" /><path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7Z" /></Svg>
);
export const IconGhost = (p: P) => (
  <Svg {...p} strokeWidth={1.5}>
    <path d="M5 20.5V10a7 7 0 0 1 14 0v10.5l-2.3-1.7-2.3 1.7-2.4-1.7-2.4 1.7-2.3-1.7Z" />
    <circle cx="9.3" cy="10" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="14.7" cy="10" r="1.1" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconCloud = (p: P) => (
  <Svg {...p}><path d="M7 19h10.5a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 7.2 10.5 4.25 4.25 0 0 0 7 19Z" /></Svg>
);
export const IconCloudCheck = (p: P) => (
  <Svg {...p}><path d="M7 18h9.5a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 7.2 9.5 4.25 4.25 0 0 0 7 18Z" /><path d="M9.5 14.2l1.8 1.8 3.4-3.6" /></Svg>
);
export const IconCloudOff = (p: P) => (
  <Svg {...p}><path d="M4 4l16 16" /><path d="M7 19h10a3.5 3.5 0 0 0 1.9-6.4" /><path d="M16.6 10.1A5.5 5.5 0 0 0 7.6 9.4 4.25 4.25 0 0 0 7 19" /></Svg>
);
