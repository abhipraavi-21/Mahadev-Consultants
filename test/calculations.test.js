import test from 'node:test';
import assert from 'node:assert/strict';
import {cells,dateFrequency,nameBreakdown} from '../lib/numerology.js';
import {testFormula,validateFormula} from '../lib/rules.js';
test('Lo Shu order and repeated digits',()=>{
  assert.deepEqual(cells.map(([number])=>number),[4,9,2,3,5,7,8,1,6]);
  assert.deepEqual(dateFrequency('2000-02-29'),[4,0,3,0,0,0,0,0,0,1]);
  assert.throws(()=>dateFrequency('2001-02-29'));
  assert.throws(()=>dateFrequency('3000-01-01'));
});
test('Chaldean mapping handles initials and punctuation',()=>{
  const {compound,reduced,letters,frequencies}=nameBreakdown('A. P.');
  assert.deepEqual(letters,[{letter:'A',value:1},{letter:'P',value:8}]);
  assert.deepEqual(frequencies,[1,0,0,0,0,0,0,1]);
  assert.equal(compound,9);
  assert.equal(reduced,9);
  assert.throws(()=>nameBreakdown('---'));
});
test('rule interpreter supports bounded arithmetic',()=>{
  const formula=validateFormula({op:'reduce',value:{op:'add',terms:[{op:'input',key:'day'},{op:'number',value:10}]}});
  assert.equal(testFormula(formula,{dateOfBirth:'2001-01-05',asOf:'2026-11-27',expected:6}).passed,true);
  assert.throws(()=>validateFormula({op:'exec',value:'arbitrary'}));
  let deep={op:'number',value:1};
  for(let i=0;i<10;i++)deep={op:'reduce',value:deep};
  assert.throws(()=>validateFormula(deep));
});
