import type { AdminRouteSection, AuthClaims } from '../types/academy';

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
  view: 'dashboard' | 'academy' | 'workspace' | 'cctv' | 'admin';
  adminSection: AdminRouteSection;
} {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    const seg = clean.slice('/admin'.length).replace(/^\/+/, '') as AdminRouteSection;
    const adminSection = VALID_ADMIN_SECTIONS.has(seg) ? seg : 'overview';
    return { view: 'admin', adminSection };
  }
  if (clean === '/academy') {
    return { view: 'academy', adminSection: 'overview' };
  }
  if (clean === '/simulator') {
    return { view: 'workspace', adminSection: 'overview' };
  }
  if (clean === '/cctv') {
    return { view: 'cctv', adminSection: 'overview' };
  }
  return { view: 'dashboard', adminSection: 'overview' };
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
