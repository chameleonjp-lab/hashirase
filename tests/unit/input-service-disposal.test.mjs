import test from 'node:test';
import assert from 'node:assert/strict';
import {createInputService} from '../../src/platform/input-service.js';

test('dispose propagates listener exception but releases failed and uncalled registrations',()=>{
 const service=createInputService('desktop'),calls=[],sentinel=new Error('listener failure');
 service.onClear(()=>{calls.push('first');throw sentinel;});service.onClear(()=>calls.push('second'));
 assert.throws(()=>service.dispose(),e=>e===sentinel);assert.equal(service.isEnabled(),false);
 assert.deepEqual(calls,['first']);assert.doesNotThrow(()=>service.dispose());
 assert.doesNotThrow(()=>service.clear());assert.deepEqual(calls,['first']);
});
test('dispose clears a registration created reentrantly before a listener throws',()=>{
 const service=createInputService('desktop'),calls=[],sentinel=Error('reentrant');
 service.onClear(()=>{service.onClear(()=>calls.push('late'));throw sentinel;});
 assert.throws(()=>service.dispose(),e=>e===sentinel);
 assert.doesNotThrow(()=>service.clear());assert.deepEqual(calls,[]);
});
test('ordinary successful disposal preserves insertion order and late explicit registration behavior',()=>{
 const service=createInputService('desktop'),calls=[];
 service.onClear(()=>calls.push('first'));const remove=service.onClear(()=>calls.push('removed'));remove();service.onClear(()=>calls.push('second'));
 service.dispose();assert.deepEqual(calls,['first','second']);service.dispose();service.clear();assert.deepEqual(calls,['first','second']);
 service.onClear(()=>calls.push('after'));service.clear();assert.deepEqual(calls,['first','second','after']);
});
test('normal clear still stops at the first throwing listener and retains registrations',()=>{
 const service=createInputService('desktop'),calls=[],sentinel=Error('clear');
 const unsub=service.onClear(()=>{calls.push('first');throw sentinel;});service.onClear(()=>calls.push('second'));
 assert.throws(()=>service.clear(),e=>e===sentinel);assert.equal(service.isEnabled(),true);assert.deepEqual(calls,['first']);
 assert.throws(()=>service.clear(),e=>e===sentinel);assert.deepEqual(calls,['first','first']);unsub();service.clear();assert.deepEqual(calls,['first','first','second']);
});
