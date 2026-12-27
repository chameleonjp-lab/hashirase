import test from 'node:test';
import assert from 'node:assert/strict';
import {createResourceScope} from '../../src/platform/resource-scope.js';

test('disposal stays LIFO with duplicate and late object/function identities',async()=>{
 const s=createResourceScope(),calls=[];
 const a={dispose(){assert.equal(this,a);calls.push('a');}},b=()=>calls.push('b');
 assert.equal(s.own(a),a);s.own(a);s.own(b);
 assert.equal(s.snapshot().resources,2);await s.dispose();
 assert.deepEqual(calls,['b','a']);s.own(a);s.own(b);
 const c={dispose(){calls.push('c')}};s.own(c);s.own(c);await s.dispose();
 assert.deepEqual(calls,['b','a','c']);const snap=s.snapshot();
 assert.deepEqual(snap,{closed:true,resources:0,errors:[]});assert.ok(Object.isFrozen(snap)&&Object.isFrozen(snap.errors));
});
test('late reentrant ownership retains the same identity and records one error',async()=>{
 const s=createResourceScope(),calls=[];
 const inner={dispose(){calls.push('inner');throw Error('boom')}};
 const out={dispose(){calls.push('out');s.own(out);s.own(inner);s.own(inner)}};
 s.own(out);await s.dispose();s.own(inner);await s.dispose();
 assert.deepEqual(calls,['out','inner']);assert.deepEqual(s.snapshot().errors,['Error: boom']);
});
test('ownership validation still precedes deduplication',async()=>{
 const s=createResourceScope();let gets=0;
 const g={get dispose(){if(++gets>=3)throw Error('getter');return ()=>{};}};
 s.own(g);s.own(g);assert.throws(()=>s.own(g),/getter/);await s.dispose();
 assert.deepEqual(s.snapshot().errors,['Error: getter']);assert.throws(()=>s.own(null),TypeError);
});
test('concurrent close and late duplicate preserve one pending release',async()=>{
 const s=createResourceScope();let resolve,called=0;
 const a={dispose(){called++;return new Promise(r=>{resolve=r;});}};
 s.own(a);const p=s.dispose(),q=s.dispose();s.own(a);
 assert.equal(called,1);resolve();await Promise.all([p,q]);assert.equal(s.snapshot().resources,0);
});
test('truthy disposable primitive retains legacy SameValueZero membership',async()=>{
 const before=Object.getOwnPropertyDescriptor(Number.prototype,'dispose'),calls=[];
 try{
  Object.defineProperty(Number.prototype,'dispose',{configurable:true,value(){calls.push(Number(this));}});
  const s=createResourceScope();s.own(1);s.own(1);s.own(2);await s.dispose();s.own(1);s.own(3);await s.dispose();
  assert.deepEqual(calls,[2,1,3]);assert.throws(()=>s.own(0),TypeError);
 }finally{if(before)Object.defineProperty(Number.prototype,'dispose',before);else delete Number.prototype.dispose;}
});
