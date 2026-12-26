// The guided tour. Before it starts, a start screen lets people pick the language and which part to go through
// (the full tour for a role, or one chapter). It opens the first time each role logs in, and from Settings → Show me around.
// Each step: target is the data-tour name of the element to light up, path is the page it is on,
// tap means the person taps the lit-up button themselves to move on, optional skips the step when the element isn't on screen.
// Titles and text are English keys; the Chinese is in zh.js.

const settings = {
  id: 'settings', title: 'Settings', steps: [
    { target: 'nav/settings', tap: true, title: 'Settings', body: 'Tap Me.' },
    { path: '/settings', target: 'lang', title: 'Language', body: 'Switch between English and 中文 any time.' },
    { path: '/settings', target: 'tour', title: 'See this tour again', body: 'Tap Show me around whenever you want this tour again.' },
  ],
};

export const TOURS = {
  salesman: [
    { id: 'today', title: 'Today page', steps: [
      { path: '/s/today', target: 's-week', title: 'Your week', body: "Visits you made this week, and how many of today's customers you have seen." },
      { path: '/s/today', target: 's-checkin', optional: true, title: 'Check in at the shop', body: 'When you arrive at a customer, tap Check in. Your location is saved once, only at check-in. Then fill in the visit and any order.' },
      { path: '/s/today', target: 's-follow', optional: true, title: 'To follow up', body: "Follow-ups that are due and open complaints. Plan a visit for one, or tap Done when it's handled." },
      { path: '/s/today', target: 's-addplan', title: 'Plan your visits', body: 'Tap Add to plan to choose which customers to visit on each day.' },
      { path: '/s/today', target: 's-todayclaim', title: "Today's claim", body: 'Your visits are added for you. Add petrol, toll, parking and meal receipts, then submit. Meals up to RM 15 need no receipt.' },
    ] },
    { id: 'customers', title: 'Customers', steps: [
      { target: 'nav/s/customers', tap: true, title: 'Your customers', body: 'Tap Customers.' },
      { path: '/s/customers', target: 's-search', title: 'Find a customer', body: 'Search by name or area. Open a customer to call, check in, see past visits or add them to a plan.' },
    ] },
    { id: 'week', title: 'Plan your week', steps: [
      { target: 'nav/s/week', tap: true, title: 'Your week', body: 'Tap Week.' },
      { path: '/s/week', target: 's-planvisits', title: 'Plan visits', body: 'See who you planned and visited this week. Tap Plan visits to plan this week or next.' },
    ] },
    { id: 'claims', title: 'Claims', steps: [
      { target: 'nav/s/claims', tap: true, title: 'Your claims', body: 'Tap Claims.' },
      { path: '/s/claims', target: 's-newclaim', title: 'New claim', body: 'See what is paid and what is waiting. Tap New claim and pick the day. You can claim for today and the past 7 days. If a claim is sent back, fix it and send it again.' },
    ] },
    settings,
  ],
  accountant: [
    { id: 'review', title: 'Review claims', steps: [
      { path: '/a/review', target: 'a-stats', title: 'Claims waiting', body: 'How much is waiting, what needs a look, and what you approved this month.' },
      { path: '/a/review', target: 'a-filter', title: 'Find what to check', body: 'Show only claims that need a look, or the ones that look good. Choose a salesman to narrow the list.' },
      { path: '/a/review', target: 'a-list', optional: true, title: 'Open a claim', body: 'Tap a claim to see its receipts and the visits behind it, then Approve or Reject. Rejecting needs a short comment. Tick several to approve them together.' },
    ] },
    { id: 'all', title: 'All claims', steps: [
      { target: 'nav/a/claims', tap: true, title: 'All claims', body: 'Tap Claims.' },
      { path: '/a/claims', target: 'a-all', title: 'Every claim', body: 'All claims from the last 6 months. Open an approved claim to mark it as paid.' },
    ] },
    { id: 'export', title: 'Month-end export', steps: [
      { target: 'nav/a/export', tap: true, title: 'Month-end export', body: 'Tap Export.' },
      { path: '/a/export', target: 'a-month', title: 'Pick the month', body: 'Choose the month, then copy the CSV to paste into a spreadsheet.' },
      { path: '/a/export', target: 'a-download', title: 'Download', body: 'Download the CSV, or save a PDF for your records.' },
    ] },
    settings,
  ],
  boss: [
    { id: 'today', title: 'Team today', steps: [
      { path: '/b/today', target: 'b-hero', title: 'Team today', body: 'Visits and orders today, and how many salesmen are out now.' },
      { path: '/b/today', target: 'b-attention', optional: true, title: 'Needs attention', body: 'Complaints, overdue follow-ups and quiet customers, taken from what salesmen saved. Tap one to see who and where.' },
      { path: '/b/today', target: 'b-salesmen', title: 'Your salesmen', body: 'How each salesman is doing today. Tap See plans for their visit plans, or a name for their full record.' },
    ] },
    { id: 'map', title: 'Today map', steps: [
      { target: 'nav/b/map', tap: true, title: 'Today map', body: 'Tap Map.' },
      { path: '/b/map', target: 'b-map', title: 'Today map', body: 'Every check-in today, coloured by salesman. Location is saved only at check-in.' },
    ] },
    { id: 'team', title: 'Team', steps: [
      { target: 'nav/b/team', tap: true, title: 'Team', body: 'Tap Team.' },
      { path: '/b/team', target: 'b-teamtabs', title: 'Team and customers', body: 'Switch between salesmen and customers. Manage team adds people or changes their logins.' },
    ] },
    { id: 'reports', title: '6-month report', steps: [
      { target: 'nav/b/reports', tap: true, title: '6-month report', body: 'Tap Reports.' },
      { path: '/b/reports', target: 'b-stats', title: '6-month report', body: 'Claims, sales and cost per visit for the last 6 months. Copy or download it as CSV at the top.' },
    ] },
    settings,
  ],
};

export const ROLES = ['salesman', 'accountant', 'boss'];

// The demo account used when someone picks another role's tour.
export const DEMO_USER = { salesman: 'u_jason', accountant: 'u_siti', boss: 'u_boss' };

// Steps for 'full' (every chapter in order) or one chapter's id.
export function tourSteps(role, which) {
  const chapters = TOURS[role] || [];
  return which === 'full' ? chapters.flatMap((c) => c.steps) : (chapters.find((c) => c.id === which)?.steps || []);
}
