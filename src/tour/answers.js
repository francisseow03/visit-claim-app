// Stand-in AI answers for the lessons, in the same shape as the real ones. No request leaves the browser.
import { todayIso } from '../lib/dates.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export async function practiceAnswer(name, input) {
  await pause(name === 'readReceipt' ? 600 : 1000);
  const zh = input.lang === 'zh';
  const pick = (en, cn) => (zh ? cn : en);
  switch (name) {
    case 'visitBrief': return { last: pick('Last visit went well. They asked about tile adhesive.', '上次拜访顺利，对方问了瓷砖胶。'), points: [pick('Orders about once a month.', '大约每个月下一次单。'), pick('Wants a better price for 50 bags or more.', '50 包以上希望有更好的价格。'), pick('Promised: send the quotation.', '答应过：发报价单。')] };
    case 'tidyNote': return { notes: pick('Customer wants 50 bags of tile adhesive and accepts the price.', '客户需要 50 包瓷砖胶，接受目前的价格。'), purpose: 'Follow-up', customerType: 'existing', nextStep: pick('Call to confirm the order', '打电话确认订单'), days: 7 };
    // In the accountant's lesson the petrol receipt shows less than was claimed.
    case 'readReceipt': { const i = input.item; return { isReceipt: true, type: i?.type || 'petrol', amount: i ? (i.type === 'petrol' ? Math.max(1, i.amount - 10) : i.amount) : 50, date: input.date || todayIso(), shop: pick('Sample Petrol Station', '示例油站'), number: `R9${String(i?.id || '0').replace(/\D/g, '')}` }; }
    case 'translate': return { text: pick('The price is too high. The customer wants a discount for 50 bags.', '价格太高。客户希望 50 包能有折扣。') };
    case 'weekSummary': return { lines: [pick('The team is on the road every day this week.', '团队这周每天都在外拜访。')] };
    case 'customerVoice': return { themes: [
      { title: pick('Late deliveries', '送货太慢'), detail: pick('Some customers say goods arrive late.', '有客户说货到得晚。'), kind: 'problem', notes: [1, 2] },
      { title: pick('Bulk prices', '大量采购价'), detail: pick('Several want a better price for bigger orders.', '几位客户希望大单有更好的价格。'), kind: 'price', notes: [3, 4] },
    ] };
    default: return { answer: pick('This is a practice answer. With AI switched on, you get a real one from your own records.', '这是练习用的答案。开启 AI 后，会根据你们自己的记录回答。') };
  }
}
