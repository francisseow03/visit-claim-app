// The tutorial: every lesson runs on the real screens. say is [English, Chinese], shown and spoken (public/tutor).
// After changing any words here, make that step's voice again: see README.md.
//
// A step: go (page to open first), at (what to point at, the first one found on screen), and what the person does:
// tap (the default), type (val is the example text) or see (just look, then Next).
import { claimChecks } from '../data/derived.js';
import { todayIso } from '../lib/dates.js';

const tap = (say, at, more) => ({ do: 'tap', say, at, ...more });
const see = (say, at, more) => ({ do: 'see', say, at, ...more });
const type = (say, at, val, more) => ({ do: 'type', say, at, val, ...more });

// Ways to point at something: a button by its words, a labelled field, a section heading with its list, or a CSS match.
const btn = (t, css) => ({ t, css: css || 'button, a, summary' });
const starts = (t, css) => ({ t, css: css || 'button, a', starts: true });
const field = (field, whole) => ({ field, whole });
const sec = (sec) => ({ sec });
const box = (css, has) => ({ css, has });
const icon = (aria) => ({ aria });

const myVisit = (s) => `/s/visit/${s.visits.find((v) => v.userId === 'u_jason' && v.date === todayIso()).id}`;
const waiting = (s, test) => s.claims.filter((c) => c.status === 'submitted').map((c) => ({ c, k: claimChecks(s, c) })).find(test);
const doubtful = (s) => `/a/claims/${(waiting(s, (x) => x.k.mismatches.length && x.k.visits.length) || waiting(s, (x) => !x.k.ok && x.k.visits.length)).c.id}`;
const clean = (s) => `/a/claims/${(waiting(s, (x) => x.k.ok) || waiting(s, () => true)).c.id}`;
const unread = (s) => `/a/claims/${(waiting(s, (x) => x.k.visits.length && x.c.items.some((i) => i.receipt && !i.read)) || waiting(s, (x) => x.c.items.some((i) => i.receipt))).c.id}`;
// Some days every waiting claim has something to look at. These lessons also need one that passed every check.
const oneClean = (s) => {
  if (waiting(s, (x) => x.k.ok)) return s;
  const c = s.claims.filter((x) => x.status === 'approved' || x.status === 'paid').sort((a, b) => b.date.localeCompare(a.date)).find((x) => claimChecks(s, x).ok);
  return c ? { ...s, claims: s.claims.map((x) => (x === c ? { ...x, status: 'submitted' } : x)) } : s;
};
// The accountant's AI lesson needs a claim nobody has read yet.
const forgetReads = (s) => ({ ...s, claims: s.claims.map((c) => (c.status === 'submitted' ? { ...c, items: c.items.map(({ read, ...i }) => i) } : c)) });
const MALAY_NOTE = 'Harga terlalu tinggi. Pelanggan minta diskaun untuk 50 beg.';
const malayNote = (s) => { const id = s.visits.find((v) => v.userId === 'u_nurul' && v.date === todayIso()).id; return { ...s, visits: s.visits.map((v) => (v.id === id ? { ...v, notes: MALAY_NOTE } : v)) }; };
const malayVisit = (s) => `/b/visit/${s.visits.find((v) => v.notes === MALAY_NOTE).id}`;

const PHOTO = ['Take photo', 'Retake photo'].map((x) => btn(x));
const RECEIPT = [btn('Take photo of receipt'), btn('Retake')];

const settings = (id) => ({
  id, title: 'Settings', steps: [
    see(['You can switch between English and Chinese at any time.', '你可以随时切换英文和中文。'], box('.card', 'Language'), { go: '/settings' }),
    see(['Add the app to your home screen, and it opens like any other app on your phone.', '把它添加到主屏幕，就能像手机上的其他应用一样打开。'], box('.li', 'Add to home screen')),
    see(['Come back to these lessons whenever you like.', '想再看一遍教程，随时可以回到这里。'], box('.li', 'Tutorial')),
    see(['This is a demo, so Reset puts all the sample data back.', '这是演示版，点“重置”就能恢复所有示例数据。'], box('.li', 'Reset sample data')),
  ],
});

// Each role starts by doing something (add, plan, approve). Lessons that explain a screen come later.
export const LESSONS = {
  salesman: [
    { id: 's-add', title: 'Add a customer', steps: [
      tap(['Found a new shop? Tap Add.', '发现新的店？点“添加”。'], btn('Add'), { go: '/s/customers' }),
      type(["Only the company name is needed. The app warns you if it's already in your list.", '只需要填公司名称。如果名单里已经有了，应用会提醒你。'], { field: 'Company name *' }, ['Maju Jaya Hardware', '美佳五金']),
      tap(['Standing at the shop? Save the exact location with one tap.', '人就在店里？点一下就能保存准确位置。'], btn("I'm at the shop: use my location")),
      tap(['Tap Save customer.', '点“保存客户”。'], btn('Save customer')),
      see(['From here you can check in, get directions, or add them to your plan.', '在这里可以打卡、看路线，或者加进计划。'], box('.stack:has(> .btn-row) > .btn-row')),
    ] },
    { id: 's-plan', title: 'Plan your visits', steps: [
      tap(['First choose when. Tap Next week.', '先选时间。点“下周”。'], btn('Next week'), { go: '/s/plan' }),
      see(['Each day shows how many visits you have planned.', '每一天都会显示你计划了多少次拜访。'], box('.days')),
      tap(['Now tick a customer. The ones to follow up, or not visited for a while, come first.', '现在勾选一位客户。需要跟进的，或者很久没拜访的，会排在前面。'], box('label.li:has(input:not(:disabled))')),
      tap(['Tap Add to put the visit in your plan.', '点“添加”，把这次拜访放进计划。'], btn('Add {n} to {day}')),
      tap(['Plans change. Tap a visit to move it or take it out.', '计划有变？点一下这次拜访，就能改时间或移除。'], box('button.li:has(.plan-time)')),
      see(['Pick another day or time here. Remove takes the visit off your plan.', '在这里改日期或时间。点“移除”，就会从计划里删掉。'], box('.sheet .stack')),
      tap(["Tap Save when you're happy with it.", '改好了，点“保存”。'], btn('Save', '.sheet button')),
    ] },
    { id: 's-checkin', title: 'Check in and write up a visit', steps: [
      tap(["You've arrived at the shop. Tap Check in.", '你到店了。点“打卡”。'], btn('Check in'), { go: '/s/today' }),
      see(['The app saves where you are once, at check-in. It never follows you around.', '应用只在打卡时记录一次位置，不会一直跟踪你。'], box('.card', 'Photo of the shop')),
      tap(["Take a photo of the shop, so the accountant can see you were there. This lesson uses a sample photo.", '拍一张店面照片，让会计知道你到过现场。这里用的是示例照片。'], PHOTO),
      tap(['Now tap Check in now.', '位置和照片都有了，点“现在打卡”。'], [btn('Check in now'), btn('Check in anyway')]),
      tap(["You're checked in. Choose why you came.", '打卡成功。选一下这次拜访的目的。'], btn('New product', '.chip')),
      type(['Write what the customer said. A few words are enough.', '写下客户说了什么，几句话就够了。'], field('Notes'), ['Interested in tile adhesive. Wants a price for 50 bags.', '对瓷砖胶有兴趣，想要 50 包的报价。']),
      type(['Write what you will do next.', '写下你接下来要做什么。'], field('Next step'), ['Send the quotation', '发报价单']),
      tap(['Choose when to follow up. It comes back on your Today page on that day.', '选好跟进日期。到了那天，它会出现在你的今天页面。'], btn('In 3 days', '.chip')),
      tap(['Tap Save visit. A visit only counts once it is saved.', '点“保存拜访”。保存了才算一次拜访。'], btn('Save visit')),
    ] },
    { id: 's-order', title: 'Record an order', steps: [
      tap(['The customer ordered something? Open the visit and tap New order.', '客户下单了？打开这次拜访，点“新订单”。'], btn('New order'), { go: myVisit }),
      type(['Type the order or invoice number. The app warns you if it was used before.', '输入订单或发票号码。如果号码用过，应用会提醒你。'], field('Order or invoice number'), ['INV-30125', 'INV-30125']),
      type(['Then the amount in ringgit.', '再输入金额，单位是令吉。'], field('Amount (RM)'), ['480', '480']),
      tap(['Tap Save order to link it to this visit.', '点“保存订单”，它就会和这次拜访连在一起。'], btn('Save order')),
      see(["The order shows here. It also goes into the customer's history and the boss's report.", '订单会显示在这里，也会记进客户记录和老板的报表。'], box('.list', 'Order from this visit')),
    ] },
    { id: 's-claim', title: 'Claim petrol, toll and meals', steps: [
      see(["Today's visits are already in your claim. You don't have to type them again.", '今天的拜访已经自动放进报销，不用再输入一次。'], [sec('Visits today · added for you')], { go: '/s/claim' }),
      tap(['Now add what you paid. Tap Petrol.', '现在加上你付的钱。点“油费”。'], btn('Petrol')),
      type(['Type the amount on the receipt.', '输入收据上的金额。'], field('Amount (RM)'), ['50', '50']),
      tap(['Take a photo of the receipt. We use a sample one here.', '给收据拍照。这里用的是示例收据。'], RECEIPT),
      tap(['Tap Add.', '点“添加”。'], btn('Add', '.sheet button')),
      tap(['Check the total, then tap Submit claim. If something is missing, the app tells you first.', '看一下总额，再点“提交报销”。如果漏了东西，应用会先提醒你。'], btn('Submit claim')),
      see(['Your claim is with the accountant now. You can follow its status here.', '报销已经交给会计了。你可以在这里看进度。'], box('.grid.g3d > button.card')),
    ] },
    { id: 's-fix', title: 'Fix a claim that came back', steps: [
      see(['This page shows what has been paid this month, and what is still waiting.', '这一页显示本月已付多少，还有多少在等待。'], box('.grid.g2'), { go: '/s/claims' }),
      tap(['Tap Rejected to see claims that came back.', '点“已退回”，看看哪些报销被退回来。'], btn('Rejected', '.chip')),
      tap(["The accountant's reason is written on the claim. Tap to open it.", '会计的原因就写在报销上。点开它。'], box('.grid.g3d > button.card')),
      tap(['The toll receipt is missing. Tap the toll expense.', '过路费少了收据。点这笔过路费。'], box('button.li', 'Receipt needed')),
      tap(['Add the photo.', '补上照片。'], RECEIPT),
      tap(['Tap Save.', '点“保存”。'], btn('Save', '.sheet button')),
      tap(['Then tap Send again.', '再点“重新提交”。'], btn('Send again')),
      tap(['Forgot to claim a day? Tap New claim.', '有一天忘了报销？点“新报销”。'], btn('New claim')),
      see(['You can claim for today and the past 7 days. Days with visits but no claim are marked.', '今天和过去七天都可以报销。有拜访但还没报销的日子会标出来。'], box('.sheet')),
    ] },
    { id: 's-customers', title: 'Find a customer', steps: [
      type(['Search by name or area.', '可以用名字或地区搜索。'], box('.search .input'), ['Skudai', '士姑来'], { go: '/s/customers' }),
      see(["These buttons show only existing customers, or only potential ones who haven't bought yet.", '用这些按钮，可以只看现有客户，或者还没购买的潜在客户。'], box('.chips')),
      see(['For customers you already know, every past visit is kept here.', '老客户的每一次拜访，都会保存在这里。'], sec('Visit history'), { go: '/s/customers/c1' }),
      see(['Tap the pencil to change their details.', '点铅笔图标，可以修改客户资料。'], icon('Edit customer')),
    ] },
    { id: 's-week', title: 'See your week', steps: [
      see(['Here are the visits you have done, day by day.', '这里按天显示你完成的拜访。'], box('.card', 'Visits done'), { go: '/s/week' }),
      see(['And these are the customers you planned: visited, still to come, or missed.', '这些是你计划的客户：已拜访、还没到，或者错过了。'], sec('Planned customers')),
    ] },
    { id: 's-today', title: 'Your day at a glance', steps: [
      see(['This is your Today page. At the top you see how many customers you have visited this week.', '这是你的今天页面。最上面显示你本周拜访了多少客户。'], [box('.hero'), box('.grid.g3d')], { go: '/s/today' }),
      see(['Your next customer is ready here. Tap Check in when you arrive at the shop.', '下一位客户已经排好了。到店后，点“打卡”就行。'], [box('.card', 'Check in'), btn('Check in')]),
      tap(['Things you promised customers show up here when they are due. Tap Done to tick one off.', '你答应客户的事，到期就会出现在这里。做好了，点“完成”。'], [btn('Done'), btn('Resolved')]),
      see(["Today's plan lists your customers in order, and shows who you have already visited.", '今天的计划按顺序列出客户，也会显示哪些已经拜访。'], [sec("Today's plan"), box('.list', "Today's plan")]),
      see(["And here is today's claim. The visits you finish are added to it for you.", '这里是今天的报销。你完成的拜访会自动加进去。'], box('.card', "Today's claim")),
    ] },
    { id: 's-import', title: 'Import a customer list', steps: [
      see(['Have a long list? Start from this template, or use your own Excel file.', '客户名单很长？可以用这个模板，也可以用你自己的 Excel 文件。'], box('.card', 'Start from the template'), { go: '/s/customers/import' }),
      tap(["Let's try it with a sample list.", '我们用示例名单试一试。'], btn('Try it with a sample list')),
      see(['The app matches the columns for you. Change any that are wrong.', '应用会自动对应每一栏。不对的地方可以改。'], box('.card', '1. Match the columns')),
      see(['Choose what happens when a customer is already in your list.', '选择遇到已有客户时怎么处理。'], box('.card', '2. Choose what happens')),
      tap(['Check the rows, then tap Import customers.', '检查每一行，再点“导入客户”。'], btn('Import customers')),
      see(['Done. You can see how many were added, updated and skipped.', '完成了。这里显示新增、更新和跳过了多少。'], box('.hero')),
    ] },
    { id: 's-ai', title: 'Let AI help you', ai: true, steps: [
      tap(['Before you walk in, ask AI what you should know about this customer.', '进店之前，先问问 AI 这位客户的情况。'], btn('What to know before you go in'), { go: '/s/customers/c1' }),
      see(['It sums up past visits and orders, so you walk in prepared.', '它会总结过去的拜访和订单，让你有准备地走进去。'], box('.ai-card')),
      type(['After the visit, type rough notes, or tap Speak and just talk.', '拜访后，随便写几句，或者点“说话输入”，直接用说的。'], field('Notes'), ['tan bros want 50 bag tile adhesive, ok with price, call next week', '陈兄弟要50包瓷砖胶 价格可以 下周打电话'], { go: myVisit }),
      tap(['Tap Tidy up with AI.', '点“用 AI 整理”。'], btn('Tidy up with AI')),
      tap(["Read it first. If it's right, tap Use this.", '先看一遍。没问题就点“使用这个”。'], btn('Use this')),
      tap(['AI reads receipts too. Tap Petrol.', 'AI 还能读收据。点“油费”。'], btn('Petrol'), { go: '/s/claim' }),
      tap(['Take the photo.', '拍照。'], RECEIPT),
      see(["The amount is filled in for you. You get a warning if something doesn't match.", '金额会自动填好。如果有不符的地方，应用会提醒你。'], box('.sheet .stack')),
    ] },
    settings('s-settings'),
  ],
  accountant: [
    { id: 'a-approve', title: 'Approve claims', prep: oneClean, steps: [
      tap(['Now tap Looks good. These passed every check.', '现在点“没问题”。这些都通过了检查。'], starts('Looks good', '.chip'), { go: '/a/review' }),
      tap(['Tick a claim.', '勾选一笔报销。'], box('input.check')),
      tap(['You can tick several, and approve them all in one tap.', '你可以勾选多笔，一次全部批准。'], btn('Approve selected ({n})')),
    ] },
    { id: 'a-check', title: 'Check a claim', steps: [
      see(['Every claim shows the visits behind it, with the map, the time and a photo.', '每笔报销都会显示背后的拜访，有地图、时间和照片。'], box('.card', 'Proof of visits'), { go: doubtful }),
      tap(['Tap a photo to see it bigger.', '点照片可以放大。'], box('.li img.thumb')),
      tap(['Close it again.', '再把它关掉。'], btn('Close')),
      see(["Here's the total, split into petrol, toll and meals, with the receipts.", '这里是总额，分成油费、过路费和餐费，还有收据。'], box('.card', 'Claim total')),
      see(['The app checks the claim for you. Red means something looks wrong.', '应用会帮你检查。红色表示有地方不对。'], box('.card', 'Automatic checks')),
    ] },
    { id: 'a-decide', title: 'Approve or send back', prep: oneClean, steps: [
      type(['To send a claim back, first write what needs fixing.', '要退回报销，先写清楚哪里需要改。'], box('textarea.input'), ['The toll amount is different from the receipt. Please check.', '过路费和收据金额不一样，请检查。'], { go: doubtful }),
      tap(['Tap Reject. The salesman sees your comment and can send it again.', '点“退回”。业务员会看到你的留言，改好后可以重新提交。'], btn('Reject')),
      tap(['When everything is in order, tap Approve claim.', '如果一切正常，就点“批准报销”。'], btn('Approve claim'), { go: clean }),
    ] },
    { id: 'a-pay', title: 'Mark claims as paid', steps: [
      tap(['Tap Approved to see the claims waiting to be paid.', '点“已批准”，看看哪些报销等着付款。'], btn('Approved', '.chip'), { go: '/a/claims' }),
      tap(['After you pay the salesmen, mark them all as paid in one tap.', '付款给业务员之后，一次全部标记为已付。'], btn('Mark {n} approved as paid')),
      see(['You can filter by status or salesman, and open any claim from the last 6 months.', '可以按状态或业务员筛选，也能打开过去六个月的任何一笔报销。'], box('.row.between.wrap')),
    ] },
    { id: 'a-export', title: 'Export at month end', steps: [
      see(['At month end, choose the month here.', '到了月底，在这里选月份。'], box('select.select'), { go: '/a/export' }),
      see(['You get the totals, and how many claims are still unpaid.', '你会看到总数，还有多少笔还没付。'], box('.grid.g4d')),
      see(['Download a CSV file for Excel, or print it to PDF.', '可以下载 CSV 用 Excel 打开，或者打印成 PDF。'], box('.ph-actions')),
      tap(['Open the preview to see the rows before you download.', '下载之前，可以先打开预览看内容。'], box('summary')),
    ] },
    { id: 'a-review', title: 'See what is waiting', prep: oneClean, steps: [
      see(['Start here. You can see how much is waiting, and how many claims need a closer look.', '从这里开始。你会看到有多少报销在等，多少需要仔细看。'], box('.grid.g4d'), { go: '/a/review' }),
      tap(['Tap Needs a look.', '点“需要查看”。'], starts('Needs a look', '.chip')),
      see(['The labels tell you why: a missing receipt, a high amount, or a check-in far from the customer.', '标签会告诉你原因：少了收据、金额偏高，或者打卡离客户太远。'], [box('table.review tbody tr'), box('.stack > .card.pad.row')]),
    ] },
    { id: 'a-ai', title: 'Let AI read the receipts', ai: true, prep: forgetReads, steps: [
      tap(['Let AI read the receipts in this claim.', '让 AI 帮你读这笔报销的收据。'], btn('Check {n} with AI'), { go: unread }),
      see(['It compares the amount, date and type with the claim. You still make the decision.', '它会对比金额、日期和类型。最后还是由你决定。'], box('.card', 'Automatic checks'), { wait: { t: 'Check {n} with AI', gone: true } }),
    ] },
    settings('a-settings'),
  ],
  boss: [
    { id: 'b-add', title: 'Add a salesman', steps: [
      type(['New salesman? Type their phone number.', '有新的业务员？输入电话号码。'], field('Phone number or email'), ['011-555 0199', '011-555 0199'], { go: '/b/users/new' }),
      tap(['Tap Add salesman.', '点“添加业务员”。'], btn('Add salesman')),
    ] },
    { id: 'b-manage', title: 'Manage logins', steps: [
      tap(['Tap a salesman to manage their login.', '点一位业务员，管理账号。'], box('.list button.li'), { go: '/b/users' }),
      see(['Switch the login off when someone leaves. Their visits and claims stay.', '有人离职，就关掉账号。拜访和报销记录都会保留。'], box('.row.between', 'Can log in')),
      see(['Then move their customers to another salesman.', '然后把客户转给另一位业务员。'], box('.card', 'Their customers ({n})')),
    ] },
    { id: 'b-attention', title: 'What needs attention', steps: [
      tap(['Problems are collected in one place. Tap Open complaints.', '所有问题都集中在这里。点“未解决的投诉”。'], starts('Open complaints', 'button.li'), { go: '/b/today' }),
      see(['Switch between complaints, late follow-ups, and customers nobody has visited for 30 days.', '可以切换看投诉、逾期跟进，还有三十天没人拜访的客户。'], box('.chips')),
      tap(['Tap one to read the full visit.', '点一个，看完整的拜访记录。'], box('.list button.li')),
      see(['You see what the customer said, and what the salesman will do next.', '你会看到客户说了什么，业务员下一步要做什么。'], box('.card', 'Purpose of visit')),
    ] },
    { id: 'b-plans', title: 'See plans and the map', steps: [
      see(['Each day shows how many visits the team has planned.', '每一天都会显示团队计划了多少次拜访。'], box('.days'), { go: '/b/plans' }),
      tap(['Tap Next week to look ahead.', '点“下周”，看看接下来的计划。'], btn('Next week')),
      see(['Salesmen plan their own visits. You can look, but not change them.', '业务员自己安排拜访。你可以查看，但不能更改。'], box('.grid > .list')),
      see(["The map shows today's check-ins. Location is saved only when someone checks in.", '地图显示今天的打卡。只有打卡时才会记录位置。'], box('.card:has(.map)'), { go: '/b/map' }),
    ] },
    { id: 'b-team', title: 'Look into a salesman or customer', steps: [
      tap(['Tap a salesman.', '点一位业务员。'], box('.grid > button.card'), { go: '/b/team' }),
      see(['You see visits this week, cost per visit, and 6 months of claims and orders.', '你会看到本周拜访、每次拜访的成本，还有六个月的报销和订单。'], box('.grid.g4d')),
      tap(['Tap Claims to see what they claimed.', '点“报销”，看看报了什么。'], btn('Claims', '.segment button')),
      see(['Customers are on the Team page too. You can add one, or import a list from Excel.', '客户也在团队页面。你可以添加客户，或者从 Excel 导入名单。'], box('.ph-actions'), { go: '/b/team?tab=cust' }),
      type(['Search every customer by name or area.', '用名字或地区搜索所有客户。'], box('.search .input'), ['Skudai', '士姑来']),
      tap(['Tap a customer.', '点一位客户。'], box('.list button.li')),
      see(['Every visit to this customer is here, whoever went.', '不管是谁去的，每一次拜访都在这里。'], sec('Visit history')),
    ] },
    { id: 'b-report', title: 'Read the 6-month report', steps: [
      see(['Here are 6 months of claims, sales and cost per visit.', '这里是六个月的报销、销售额和每次拜访的成本。'], box('.grid.g4d'), { go: '/b/reports' }),
      see(['This chart shows how much you sell for every ringgit claimed.', '这个图表显示，每报销一令吉，能带来多少销售额。'], box('.card', 'Sales for every RM 1 claimed')),
      see(['Copy or download the report to use it in Excel.', '可以复制或下载报表，在 Excel 里使用。'], box('.ph-actions')),
    ] },
    { id: 'b-today', title: 'Your team today', steps: [
      see(['This is your team today: visits, orders, and how many salesmen are out.', '这是团队今天的情况：拜访、订单，还有多少业务员在外面。'], box('.hero'), { go: '/b/today' }),
      see(["If someone hasn't checked in anywhere, you see it here.", '如果有人今天还没打卡，这里会提醒你。'], box('.alert.red')),
      see(['Each salesman shows their last customer. See plans and See map open from here too.', '每位业务员都会显示最后拜访的客户。计划和地图也从这里打开。'], sec('Salesmen')),
    ] },
    { id: 'b-ai', title: 'Ask AI about your team', ai: true, prep: malayNote, steps: [
      tap(['Tap What customers are saying.', '点“客户都在说什么”。'], btn('What customers are saying'), { go: '/b/today' }),
      see(['AI groups the notes from the last 30 days. You can open the visits behind each point.', 'AI 会整理过去三十天的拜访记录。每一点背后的拜访都可以打开看。'], box('.ai-card'), { wait: box('.theme') }),
      type(['Or ask your own question.', '也可以问你自己的问题。'], box('.ask .input'), ['Who visited the most customers this week?', '这周谁拜访的客户最多？']),
      tap(['Send it.', '发送。'], icon('Ask')),
      see(['The answer comes from the records in this app. Check it before you act on it.', '答案来自应用里的记录。做决定之前，请先核对。'], box('.ai-card'), { wait: box('.ai-card [style*="pre-wrap"]') }),
      tap(['A note in another language? Tap Translate.', '看不懂别的语言写的记录？点“翻译”。'], btn('Translate'), { go: malayVisit }),
      see(['The translation shows under the note.', '翻译会显示在记录下面。'], box('.translated')),
    ] },
    settings('b-settings'),
  ],
};
// What each lesson is for, shown before it starts.
const GOALS = {
  's-today': ['See who to visit next and what is due.', '知道下一位要拜访谁，哪些事情到期了。'],
  's-plan': ['Choose which customers to visit, and on which day.', '选好要拜访的客户和日期。'],
  's-checkin': ['Prove you were there, then note what happened.', '证明你到过现场，再记下经过。'],
  's-order': ['Save what the customer ordered.', '记下客户订了什么。'],
  's-claim': ['Get your money back for the day.', '把当天的花费报销回来。'],
  's-fix': ['See why a claim came back, and send it again.', '看看为什么被退回，改好再提交。'],
  's-add': ['Found a new shop? Put it in your list.', '发现新的店？把它加进名单。'],
  's-customers': ['Look up a shop and see its past visits.', '查找一家店，看看以前的拜访。'],
  's-import': ['Add many customers at once from Excel.', '用 Excel 一次添加很多客户。'],
  's-week': ['See what you planned and what you have done.', '看看计划了什么，完成了什么。'],
  's-ai': ['Let AI write notes and read receipts for you.', '让 AI 帮你写记录、读收据。'],
  's-settings': ['Change the language and find help.', '更改语言，查找帮助。'],
  'a-approve': ['Approve the claims that passed every check.', '批准通过所有检查的报销。'],
  'a-review': ['Find the claims that need you first.', '先找出最需要处理的报销。'],
  'a-check': ['Compare each receipt with the visits that day.', '把每张收据和当天的拜访对一对。'],
  'a-decide': ['Approve a good claim, or send one back.', '批准没问题的，退回有问题的。'],
  'a-pay': ['Show the salesman that the money is on its way.', '让业务员知道钱已经付了。'],
  'a-export': ['Take the month into your accounting file.', '把整个月的数据导出做账。'],
  'a-ai': ['Let AI read the amounts so you only check them.', '让 AI 先读金额，你只需要核对。'],
  'a-settings': ['Change the language and find help.', '更改语言，查找帮助。'],
  'b-today': ['See how the team is doing right now.', '了解团队现在的情况。'],
  'b-attention': ['Find problems before customers call you.', '在客户找你之前，先发现问题。'],
  'b-plans': ['See where everyone is going, and where they went.', '看看大家要去哪里，去过哪里。'],
  'b-team': ['Open the full record of one person or shop.', '打开一个人或一家店的完整记录。'],
  'b-add': ['Give a new salesman a login.', '给新的业务员开账号。'],
  'b-manage': ['Switch off a login when someone leaves.', '有人离职时，关掉账号。'],
  'b-report': ['See what you spend and what it brings in.', '看看花了多少，带来多少。'],
  'b-ai': ['Ask a question and get an answer from your records.', '提一个问题，从记录里得到答案。'],
  'b-settings': ['Change the language and find help.', '更改语言，查找帮助。'],
};
for (const list of Object.values(LESSONS)) for (const l of list) l.goal = GOALS[l.id];
export const ROLE_USER = { salesman: 'u_jason', accountant: 'u_siti', boss: 'u_boss' };
export const roleOf = (lessonId) => Object.keys(LESSONS).find((r) => LESSONS[r].some((l) => l.id === lessonId));
export const lesson = (id) => LESSONS[roleOf(id)]?.find((l) => l.id === id);
