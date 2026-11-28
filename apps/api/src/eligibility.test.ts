import assert from 'node:assert/strict';
import { evaluate, matchAll, nextQuestion, type Profile } from '../../web/src/lib/eligibility';
import { schemes } from '../../web/src/constants/schemes';

const ids = schemes.map(s => s.id);
const lakshmi: Profile = { age: [40, 59], gender: 'female', marital: 'widow', income: [0, 99999], occupation: 'daily_wage' };
const girl: Profile = { age: [18, 25], gender: 'female', marital: 'unmarried', income: [100000, 250000], occupation: 'student', govtSchool: 'yes' };

const cases: [string, () => void][] = [
  ['widow pension likely for Lakshmi', () => assert.equal(evaluate('ignwps', lakshmi).status, 'likely')],
  ['TN widow pension likely for Lakshmi', () => assert.equal(evaluate('tn-widow', lakshmi).status, 'likely')],
  ['old age pension not for 40â€“59', () => assert.equal(evaluate('ignoaps', lakshmi).status, 'no')],
  ['Magalir Urimai likely for Lakshmi', () => assert.equal(evaluate('magalir', lakshmi).status, 'likely')],
  ['e-Shram likely for daily wage 40â€“59', () => assert.equal(evaluate('eshram', lakshmi).status, 'likely')],
  ['Pudhumai Penn likely for govt-school girl', () => assert.equal(evaluate('pudhumai', girl).status, 'likely')],
  ['Tamil Pudhalvan not for girl', () => assert.equal(evaluate('tamil-pudhalvan', girl).status, 'no')],
  ['CMCHIS uncertain for â‚¹1â€“2.5L band', () => assert.equal(evaluate('cmchis', girl).status, 'maybe')],
  ['missing field gives maybe + missing', () => { const r = evaluate('ignwps', { gender: 'female' }); assert.equal(r.status, 'maybe'); assert.ok(r.missing.includes('age')); }],
  ['failed beats missing', () => assert.equal(evaluate('ignwps', { gender: 'male' }).status, 'no')],
  ['official-list schemes never likely', () => assert.equal(evaluate('ayushman', lakshmi).status, 'maybe')],
  ['likely sorted first', () => assert.equal(matchAll(ids, lakshmi)[0].status, 'likely')],
  ['next question for empty profile is defined', () => assert.ok(nextQuestion(ids, {}))],
];

let failed = 0;
for (const [name, fn] of cases) {
  try { fn(); console.log('  âœ“', name); } catch (e) { failed++; console.log('  âœ—', name, '\n   ', (e as Error).message); }
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);
