/**
 * Isolated Test Seed Data (NON-PRODUCTION ONLY)
 * Contains synthetic accounts, fake Pakistani test phone numbers (0300000000x),
 * synthetic payments, private notes, crossing invites, and monitor assignments.
 */

export const TEST_ACCOUNTS = {
  admin: 'staging-admin@example.test',
  ownerA: 'owner-alpha@example.test',
  partnerA: 'partner-alpha@example.test',
  ownerB: 'owner-beta@example.test',
  monitorA: 'monitor-assigned@example.test',
  monitorUnassigned: 'monitor-other@example.test',
  pendingUser: 'pending-user@example.test',
  expiredUser: 'expired-user@example.test'
};

export function buildIsolatedSeedDataset(nowMs = Date.now()) {
  const futurePaid = nowMs + 90 * 86400000;
  const pastTrial = nowMs - 2 * 86400000;
  const nowIso = new Date(nowMs).toISOString();

  const users = [
    {
      email: TEST_ACCOUNTS.admin,
      name: 'Staging Admin',
      studio: 'MyEvent HQ Staging',
      username: 'stagingadmin',
      phone: '03000000001',
      lang: 'ur',
      role: 'admin',
      status: 'approved',
      plan: '',
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.ownerA,
      name: 'Ali Studio Owner',
      studio: 'Alpha Films Staging',
      username: 'alphaowner',
      phone: '03000000002',
      lang: 'ur',
      role: 'owner',
      status: 'approved',
      plan: 'paid',
      paidUntil: futurePaid,
      team: [{ email: TEST_ACCOUNTS.partnerA, name: 'Alpha Partner', username: 'alphapartner' }],
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.partnerA,
      name: 'Alpha Partner',
      studio: 'Alpha Films Staging',
      username: 'alphapartner',
      phone: '03000000003',
      lang: 'ur',
      role: 'member',
      status: 'approved',
      ownerEmail: TEST_ACCOUNTS.ownerA,
      team: [{ email: TEST_ACCOUNTS.ownerA, name: 'Ali Studio Owner', username: 'alphaowner' }],
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.ownerB,
      name: 'Beta Studio Owner',
      studio: 'Beta Frames Staging',
      username: 'betaowner',
      phone: '03000000004',
      lang: 'en',
      role: 'owner',
      status: 'approved',
      plan: 'paid',
      paidUntil: futurePaid,
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.monitorA,
      name: 'Zain Camera Monitor',
      studio: 'Alpha Films Staging',
      username: 'zainmonitor',
      phone: '03000000005',
      lang: 'ur',
      role: 'monitor',
      status: 'approved',
      ownerEmail: TEST_ACCOUNTS.ownerA,
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.monitorUnassigned,
      name: 'Saad Unassigned Monitor',
      studio: 'Beta Frames Staging',
      username: 'saadmonitor',
      phone: '03000000006',
      lang: 'ur',
      role: 'monitor',
      status: 'approved',
      ownerEmail: TEST_ACCOUNTS.ownerB,
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.pendingUser,
      name: 'Pending Studio',
      studio: 'Pending Co',
      username: 'pendingco',
      phone: '03000000007',
      lang: 'ur',
      role: 'owner',
      status: 'pending',
      plan: '',
      createdAt: nowIso
    },
    {
      email: TEST_ACCOUNTS.expiredUser,
      name: 'Expired Studio',
      studio: 'Expired Co',
      username: 'expiredco',
      phone: '03000000008',
      lang: 'ur',
      role: 'owner',
      status: 'approved',
      plan: 'trial',
      trialEnd: pastTrial,
      createdAt: nowIso
    }
  ];

  const events = [
    {
      id: 'stg_ev_assigned_1',
      title: 'Tariq Barat 0300-1112233',
      type: 'Barat',
      date: '2027-01-15',
      start: '19:00',
      end: '23:30',
      venue: 'Royal Marquee Clifton +92 321 4445566',
      venueMap: '24.813800,67.029900',
      groom: 'Tariq Mehmood',
      bride: 'Sara Khan',
      brideSide: false,
      groomSide: true,
      client: 'Tariq Senior 03331234567',
      clientPhone: '03331234567',
      kind: 'personal',
      ownerEmail: TEST_ACCOUNTS.ownerA,
      ownerName: 'Ali Studio Owner',
      studio: 'Alpha Films Staging',
      notes: 'PRIVATE NOTE: VIP client paid cash discount 15k; keep backup lenses secret.',
      checks: { 'Camera + lenses': true, 'Advance / payment': true },
      total: 120000,
      advance: 40000,
      payments: [
        { id: 'pay_1', target: 'client', amount: 40000, date: '2026-12-20', method: 'Bank Transfer', note: 'Token advance', by: TEST_ACCOUNTS.ownerA, byName: 'Ali Studio Owner' }
      ],
      programs: [{ name: 'Barat', photo: true, video: true, drone: true, male: true, female: false }],
      hires: [
        { name: 'Hamza Drone', phone: '03459998877', type: 'drone', types: ['drone'], male: true, female: false, fee: 18000, advance: 5000, paid: false }
      ],
      phase: 'confirmed',
      paid: false,
      teamEmails: [TEST_ACCOUNTS.ownerA, TEST_ACCOUNTS.partnerA],
      monitors: [TEST_ACCOUNTS.monitorA],
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: 'stg_ev_unassigned_2',
      title: 'Private Walima Owner A',
      type: 'Walima',
      date: '2027-01-18',
      start: '13:00',
      end: '17:00',
      venue: 'Grand Hall Lahore',
      client: 'Usman Client',
      clientPhone: '03017776655',
      kind: 'personal',
      ownerEmail: TEST_ACCOUNTS.ownerA,
      ownerName: 'Ali Studio Owner',
      studio: 'Alpha Films Staging',
      notes: 'CONFIDENTIAL: Monitor must NOT see this event at all.',
      total: 85000,
      advance: 20000,
      phase: 'confirmed',
      teamEmails: [TEST_ACCOUNTS.ownerA],
      monitors: [],
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: 'stg_ev_crossing_3',
      title: 'Beta Crossing Shoot',
      type: 'Mehndi',
      date: '2027-01-20',
      start: '20:00',
      end: '23:59',
      venue: 'Pearl Lawn',
      kind: 'given',
      ownerEmail: TEST_ACCOUNTS.ownerB,
      ownerName: 'Beta Studio Owner',
      studio: 'Beta Frames Staging',
      assigned: 'Alpha Films Staging',
      assignedPhone: '03000000002',
      inviteeEmail: TEST_ACCOUNTS.ownerA,
      status: 'accepted',
      client: 'Nadia Family',
      clientPhone: '03228889900',
      clientTotal: 95000,
      crossFee: 65000,
      advance: 15000,
      notes: 'Private margin 30k between Beta and client.',
      services: { photo: true, video: true, drone: false },
      gender: { male: true, female: true },
      hires: [{ name: 'Bilal Crew', phone: '03121112233', type: 'photo', types: ['photo'], male: true, fee: 12000, advance: 0, paid: false }],
      phase: 'confirmed',
      teamEmails: [TEST_ACCOUNTS.ownerB],
      monitors: [TEST_ACCOUNTS.monitorA],
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: 'stg_ev_deleted_4',
      title: 'Deleted Event Should Stay Hidden',
      type: 'Nikah',
      date: '2027-01-22',
      venue: 'Masjid Hall',
      kind: 'personal',
      ownerEmail: TEST_ACCOUNTS.ownerA,
      ownerName: 'Ali Studio Owner',
      studio: 'Alpha Films Staging',
      notes: 'Deleted secret note',
      total: 30000,
      phase: 'confirmed',
      deletedAt: nowIso,
      deletedBy: TEST_ACCOUNTS.ownerA,
      teamEmails: [TEST_ACCOUNTS.ownerA],
      monitors: [TEST_ACCOUNTS.monitorA],
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ];

  const studios = [
    {
      id: 'stg_st_1',
      owner: TEST_ACCOUNTS.ownerA,
      teamEmails: [TEST_ACCOUNTS.ownerA, TEST_ACCOUNTS.partnerA],
      name: 'Hamza Drone',
      role: 'hired',
      phone: '03459998877',
      createdAt: nowIso
    }
  ];

  return { users, events, studios };
}
