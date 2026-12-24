import type { AppView } from '../types/itWorld';

const SITE_ORIGIN = 'https://netlab.prasatek.lk';
const SITE_NAME = 'PrasaTek NetLab';
const OG_IMAGE_URL = `${SITE_ORIGIN}/og-image.png`;

export interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
}

const DEFAULT_META: RouteSeoMeta = {
  title: 'PrasaTek NetLab — Networking & CCTV Simulator & Academy',
  description:
    'Interactive online Networking & CCTV simulator, multi-floor Virtual IT Office Builder, and 15-course bilingual English/Sinhala Academy by PrasaTek System Solutions.',
  canonicalPath: '/',
  robots: 'index, follow',
};

export const ROUTE_SEO_META: Record<AppView, RouteSeoMeta> = {
  dashboard: DEFAULT_META,
  academy: {
    title: 'Bilingual Networking & CCTV Academy | PrasaTek NetLab',
    description:
      'Study 15 structured courses and 139 bilingual lessons in English and Sinhala covering IPv4, subnetting, VLANs, routing, security, and CCTV design.',
    canonicalPath: '/academy',
    robots: 'index, follow',
  },
  workspace: {
    title: 'Online Network Simulator | PrasaTek NetLab',
    description:
      'Design, wire, configure, and troubleshoot IPv4 networks in your browser with switches, routers, firewalls, servers, Cisco-style CLI, and 212 guided tasks.',
    canonicalPath: '/simulator',
    robots: 'index, follow',
  },
  cctv: {
    title: 'CCTV Simulation & Learning Lab | PrasaTek NetLab',
    description:
      'Practice analog, IP, PoE, and hybrid CCTV installations with NVR/DVR setup, PoE wattage budgets, camera FOV visualization, and 228 guided tasks.',
    canonicalPath: '/cctv',
    robots: 'index, follow',
  },
  office: {
    title: 'Virtual IT Office Builder | PrasaTek NetLab',
    description:
      'Build multi-floor virtual office buildings from scratch with departments, unified Network & CCTV topologies, cross-floor links, and live NVR camera discovery.',
    canonicalPath: '/office',
    robots: 'index, follow',
  },
  'virtual-pc': {
    title: 'Virtual Windows PC Lab | PrasaTek NetLab',
    description:
      'Practice desktop networking diagnostics using a simulated Windows PC workstation with CMD, browser, IP settings, SMB sharing, and printer queues.',
    canonicalPath: '/virtual-pc',
    robots: 'index, follow',
  },
  traffic: {
    title: 'Live Network Traffic Monitor | PrasaTek NetLab',
    description:
      'Inspect simulated ICMP, TCP, UDP, DNS, HTTP, and DHCP packet flows live across your active PrasaTek NetLab topology.',
    canonicalPath: '/traffic',
    robots: 'index, follow',
  },
  'ai-engineer': {
    title: 'AI Network Engineer Diagnostics | PrasaTek NetLab',
    description:
      'Analyze your active simulated network topology with bilingual diagnostics highlighting misconfigurations, root causes, and actionable fixes.',
    canonicalPath: '/ai-engineer',
    robots: 'index, follow',
  },
  challenges: {
    title: 'Networking Challenges & Labs | PrasaTek NetLab',
    description:
      'Solve 10 hands-on networking troubleshooting challenges verified directly against live simulator state inside PrasaTek NetLab.',
    canonicalPath: '/challenges',
    robots: 'index, follow',
  },
  tools: {
    title: 'IT & Network Engineering Tools | PrasaTek NetLab',
    description:
      'Use built-in subnet, VLSM, DHCP scope, PoE budget, CCTV storage, rack layout, cable label, and bill-of-materials calculators online.',
    canonicalPath: '/tools',
    robots: 'index, follow',
  },
  career: {
    title: 'IT Career Mode Job Tickets | PrasaTek NetLab',
    description:
      'Complete 7 realistic customer IT support and cabling job tickets verified by the PrasaTek NetLab simulation engine.',
    canonicalPath: '/career',
    robots: 'index, follow',
  },
  achievements: {
    title: 'Leaderboard & Achievements | PrasaTek NetLab',
    description:
      'Track earned networking badges, learning streaks, Academy milestones, and verified PrasaTek NetLab completion certificates.',
    canonicalPath: '/achievements',
    robots: 'index, follow',
  },
  'cctv-control': {
    title: 'CCTV Control Room | PrasaTek NetLab',
    description:
      'Monitor simulated multi-camera surveillance grids, NVR recording status, and live PoE diagnostics inside PrasaTek NetLab.',
    canonicalPath: '/cctv-control',
    robots: 'index, follow',
  },
  guide: {
    title: 'How to Use — Bilingual User Guide | PrasaTek NetLab',
    description:
      'Read the complete 74-section English and Sinhala User Guide covering the Network Simulator, CCTV Lab, Virtual IT Office Builder, Academy, and Tools.',
    canonicalPath: '/guide',
    robots: 'index, follow',
  },
  admin: {
    title: 'Admin Console | PrasaTek NetLab',
    description: 'Protected administration workspace for PrasaTek NetLab.',
    canonicalPath: '/admin',
    robots: 'noindex, nofollow',
  },
  'not-found': {
    title: '404 — Page Not Found | PrasaTek NetLab',
    description: 'The requested PrasaTek NetLab page could not be found.',
    canonicalPath: '/',
    robots: 'noindex, nofollow',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyRouteSeoMeta(view: AppView): void {
  if (typeof document === 'undefined') return;
  const meta = ROUTE_SEO_META[view] || DEFAULT_META;
  const canonicalUrl = `${SITE_ORIGIN}${meta.canonicalPath}`;

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);

  if (view === 'not-found' || view === 'admin') {
    const existingCanonical = document.head.querySelector('link[rel="canonical"]');
    if (existingCanonical) existingCanonical.remove();
  } else {
    upsertCanonical(canonicalUrl);
  }

  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', OG_IMAGE_URL);
  upsertMeta('property', 'og:image:width', '1200');
  upsertMeta('property', 'og:image:height', '630');

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', OG_IMAGE_URL);
}
