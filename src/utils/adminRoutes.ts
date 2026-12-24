import type { AdminRouteSection, AuthClaims } from '../types/academy';
import type { AppView } from '../types/itWorld';

const VALID_ADMIN_SECTIONS = new Set<AdminRouteSection>([
  'overview',
  'users',
  'courses',
  'lessons',
  'quizzes',
  'students',
  'certificates',
  'announcements',
  'reports',
  'roles',
  'audit-logs',
  'settings',
]);

export const SUPER_ADMIN_ONLY_SECTIONS = new Set<AdminRouteSection>([
  'roles',
  'audit-logs',
  'settings',
]);

export function parseAppRoute(pathname: string): {
  view: AppView;
  adminSection: AdminRouteSection;
} {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    const seg = clean.slice('/admin'.length).replace(/^\/+/, '') as AdminRouteSection;
    const adminSection = VALID_ADMIN_SECTIONS.has(seg) ? seg : 'overview';
    return { view: 'admin', adminSection };
  }
  if (clean === '/academy') return { view: 'academy', adminSection: 'overview' };
  if (clean === '/simulator') return { view: 'workspace', adminSection: 'overview' };
  if (clean === '/cctv') return { view: 'cctv', adminSection: 'overview' };
  if (clean === '/office') return { view: 'office', adminSection: 'overview' };
  if (clean === '/virtual-pc') return { view: 'virtual-pc', adminSection: 'overview' };
  if (clean === '/traffic') return { view: 'traffic', adminSection: 'overview' };
  if (clean === '/ai-engineer') return { view: 'ai-engineer', adminSection: 'overview' };
  if (clean === '/challenges') return { view: 'challenges', adminSection: 'overview' };
  if (clean === '/tools') return { view: 'tools', adminSection: 'overview' };
  if (clean === '/career') return { view: 'career', adminSection: 'overview' };
  if (clean === '/achievements') return { view: 'achievements', adminSection: 'overview' };
  if (clean === '/cctv-control') return { view: 'cctv-control', adminSection: 'overview' };
  if (clean === '/guide') return { view: 'guide', adminSection: 'overview' };
  if (clean === '/') return { view: 'dashboard', adminSection: 'overview' };
  return { view: 'not-found', adminSection: 'overview' };
}

export function adminSectionToPath(section: AdminRouteSection): string {
  return section === 'overview' ? '/admin' : `/admin/${section}`;
}

export function guardAdminRoute(
  requestedSection: AdminRouteSection,
  claims: AuthClaims
): {
  allowed: boolean;
  fallbackView: 'dashboard' | 'admin';
  resolvedSection: AdminRouteSection;
} {
  if (!claims.isAdmin) {
    return { allowed: false, fallbackView: 'dashboard', resolvedSection: 'overview' };
  }
  if (SUPER_ADMIN_ONLY_SECTIONS.has(requestedSection) && !claims.isSuperAdmin) {
    return { allowed: false, fallbackView: 'admin', resolvedSection: 'overview' };
  }
  return { allowed: true, fallbackView: 'admin', resolvedSection: requestedSection };
}
