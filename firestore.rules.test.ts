/**
 * Security Rules Verification Spec (Dirty Dozen Payloads)
 *
 * Documents the 12 adversarial payloads that firestore.rules MUST reject with
 * PERMISSION_DENIED. Verified statically via @firebase/eslint-plugin-security-rules
 * and audited against each rule branch in firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create on ecoWorks',
    operation: 'create',
    path: '/ecoWorks/work-999',
    auth: null,
    payload: { title: 'Spoofed work' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email spoofing with email_verified = false',
    operation: 'create',
    path: '/ecoWorks/work-1',
    auth: { uid: 'spoof-1', email: 'biloliddinakramov85@gmail.com', email_verified: false },
    payload: { title: 'Spoofed admin write' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-assigned admin role escalation',
    operation: 'create',
    path: '/admins/regular-user',
    auth: { uid: 'regular-user', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'regular-user', email: 'attacker@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-admin PII read on admins collection',
    operation: 'get',
    path: '/admins/admin-1',
    auth: { uid: 'other-user', email: 'other@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unfiltered list scraping of pending ecoWorks',
    operation: 'list',
    path: '/ecoWorks',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection on ecoWorks create',
    operation: 'create',
    path: '/ecoWorks/work-10',
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: { workId: 10, ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning with oversized invalid workId',
    operation: 'create',
    path: `/ecoWorks/${'a'.repeat(200)}`,
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: { workId: 11 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Over-limit imageUrls array (7 images > max 6)',
    operation: 'create',
    path: '/ecoWorks/work-11',
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: {
      imageUrls: ['/uploads/1.jpg', '/uploads/2.jpg', '/uploads/3.jpg', '/uploads/4.jpg', '/uploads/5.jpg', '/uploads/6.jpg', '/uploads/7.jpg'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Empty imageUrls array',
    operation: 'create',
    path: '/ecoWorks/work-12',
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: { imageUrls: [] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Author UID spoofing in publishedByUid',
    operation: 'create',
    path: '/ecoWorks/work-13',
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: { publishedByUid: 'victim-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/ecoWorks/work-14',
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value poisoning and immutable field tampering on update',
    operation: 'update',
    path: '/ecoWorks/work-1',
    auth: { uid: 'admin-1', email: 'biloliddinakramov85@gmail.com', email_verified: true },
    payload: { title: 12345, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
