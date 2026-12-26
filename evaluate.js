import {prepare} from './sources.js';
const search = await prepare();
const cases = [
  ['paused export delivery queue', ['INC-412', 'RB-08']],
  ['13 of 18 reports after export retry', 'INC-412'],
  ['verify a missing export', 'RB-08'],
  ['duplicate export receipts', 'INC-381'],
  ['invoice sync 429', 'INC-227'],
  ['reconcile invoice totals', 'RB-17'],
  ['certificate rotation gateway', 'INC-203'],
  ['login failures after deployment', 'RB-21'],
  ['invoice sync 429', null, 'identity'],
  ['laptop replacement policy', null],
  ['payroll tax deadline', null]
];
let passed = 0;
for (const [query, expected, service] of cases) {
  const hits = search(query, {service}).evidence.map(e => e.id);
  const ok = Array.isArray(expected)
    ? expected.every(id => hits.slice(0, expected.length).includes(id))
    : (hits[0] ?? null) === expected;
  passed += Number(ok);
  console.log(ok ? 'PASS' : 'FAIL', query, service || '*', '->', hits.join(', ') || 'abstain');
}
console.log(passed + '/' + cases.length + ' sample cases matched the required evidence or abstention.');
if (passed !== cases.length) process.exitCode = 1;
