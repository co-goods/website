// Roles on people: a list, so one person can hold more than one.
//   team-member: works on Co-Goods (research, writing, review or other
//                contributions), core team or not
//   author:      has works in the library; not necessarily involved in Co-Goods
// New roles are added when a real case needs them, none up front.
//
// Records not yet migrated still say `affiliation:`; it is read as the
// matching role so their pages keep working.

export type Role = 'team-member' | 'author' | string;

export const ROLE_LABELS: Record<string, string> = {
  'team-member': 'Team member',
  author: 'Author',
};

const FROM_AFFILIATION: Record<string, Role> = {
  'co-goods-team': 'team-member',
  'external-author': 'author',
  'cited-author': 'author',
};

export function rolesOf(fm: Record<string, unknown>): Role[] {
  if (Array.isArray(fm.roles)) {
    return fm.roles.filter((r): r is string => typeof r === 'string' && !!r.trim()).map(r => r.trim());
  }
  const legacy = typeof fm.affiliation === 'string' ? FROM_AFFILIATION[fm.affiliation] : undefined;
  return legacy ? [legacy] : [];
}

export function hasRole(fm: Record<string, unknown>, role: Role): boolean {
  return rolesOf(fm).includes(role);
}
