import {z} from 'zod';
import {dateFrequency} from './numerology.js';

const expression = z.discriminatedUnion('op', [
  z.object({op:z.literal('input'),key:z.enum(['day','month','year','asOfMonth','asOfYear'])}).strict(),
  z.object({op:z.literal('number'),value:z.number().int().min(0).max(9999)}).strict(),
  z.object({op:z.literal('add'),terms:z.array(z.lazy(()=>expression)).min(1).max(8)}).strict(),
  z.object({op:z.literal('reduce'),value:z.lazy(()=>expression)}).strict()
]);
export const ruleKey = z.enum(['captain','viceCaptain','personalYear','personalMonth']);
export const sample = z.object({
  dateOfBirth:z.iso.date(),
  asOf:z.iso.date(),
  expected:z.number().int().min(0).max(999999)
}).strict();
export const draftRule = z.object({key:ruleKey,formula:z.unknown(),samples:z.array(sample).min(1).max(20)}).strict();

export function validateFormula(raw) {
  let nodes=0;
  function check(node,depth) {
    if(depth>8||++nodes>80) throw new Error('Formula exceeds maximum complexity.');
    if(node?.op==='add'&&Array.isArray(node.terms)) {
      if(node.terms.length>8) throw new Error('Too many terms.');
      for(const term of node.terms)check(term,depth+1);
    }
    if(node?.op==='reduce')check(node.value,depth+1);
  }
  check(raw,0);
  return expression.parse(raw);
}
export function testFormula(formula, test) {
  dateFrequency(test.dateOfBirth);
  const [year,month,day]=test.dateOfBirth.split('-').map(Number);
  const [asOfYear,asOfMonth]=test.asOf.split('-').map(Number);
  const inputs={day,month,year,asOfMonth,asOfYear};
  function evaluate(node) {
    switch(node.op) {
      case 'input':return inputs[node.key];
      case 'number':return node.value;
      case 'add':return node.terms.reduce((sum,term)=>sum+evaluate(term),0);
      case 'reduce': {
        const number=evaluate(node.value);
        return number===0?0:1+(number-1)%9;
      }
    }
  }
  const actual=evaluate(formula);
  return {...test,actual,passed:actual===test.expected};
}
