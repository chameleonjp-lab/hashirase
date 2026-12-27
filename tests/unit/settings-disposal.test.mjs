import test from 'node:test';import assert from 'node:assert/strict';import {mountSettings} from '../../src/ui/settings.js';import {defaultSettings} from '../../src/platform/settings-store.js';
function fixture({closeFailure,removeListenerFailure,removeFailure}={}){
 const trace=[],state={dialog:null,removed:false};class Element{
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.open=false;this.listeners=new Map();}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(){}
  addEventListener(type,handler){this.listeners.set(type,handler);}
  removeEventListener(type,handler){trace.push('off:'+this.tag+':'+type);if(this.tag==='dialog'&&removeListenerFailure)throw removeListenerFailure.value;if(this.listeners.get(type)===handler)this.listeners.delete(type);}
  showModal(){this.open=true;}
  close(){trace.push('close');this.open=false;}
  remove(){trace.push('remove');if(removeFailure)throw removeFailure.value;state.removed=true;}
 }
 const doc={activeElement:{focus(){trace.push('focus')}},createElement(tag){const e=new Element(tag);if(tag==='dialog')state.dialog=e;return e;}};
 const container=new Element('container');container.ownerDocument=doc;
 const store={read(){return defaultSettings('touch','driving')},status(){return{message:'',persistent:false}}};
 const input={clear(){trace.push('clear')},setEnabled(v){trace.push('enabled:'+v)}};
 const mounted=mountSettings(container,{store,profile:'touch',mode:'driving',input,onClose(){trace.push('onClose');if(closeFailure)throw closeFailure.value}});
 return {mounted,trace,state};
}
test('onClose error during disposal still attempts listener release and removes dialog',()=>{
 const error=Error('close'),f=fixture({closeFailure:{value:error}});f.mounted.open();f.trace.length=0;
 assert.throws(()=>f.mounted.dispose(),e=>e===error);assert.ok(f.trace.some(x=>x.startsWith('off:')));assert.equal(f.state.removed,true);assert.equal(f.trace[0],'close');assert.equal(f.trace.at(-1),'remove');const len=f.trace.length;f.mounted.dispose();assert.equal(f.trace.length,len);
});
test('listener-release error still removes the dialog and preserves exception identity',()=>{
 const error=Error('listener'),f=fixture({removeListenerFailure:{value:error}});f.mounted.open();f.trace.length=0;assert.throws(()=>f.mounted.dispose(),e=>e===error);assert.equal(f.state.removed,true);assert.equal(f.trace.at(-1),'remove');
});
test('multiple disposal errors rethrow the first value even undefined',()=>{
 const f=fixture({closeFailure:{value:undefined},removeListenerFailure:{value:Error('second')},removeFailure:{value:Error('third')}});f.mounted.open();f.trace.length=0;let thrown=false,value;try{f.mounted.dispose()}catch(e){thrown=true;value=e}assert.equal(thrown,true);assert.equal(value,undefined);assert.ok(f.trace.some(x=>x.startsWith('off:')));assert.ok(f.trace.includes('remove'));assert.equal(f.state.removed,false);
});
test('ordinary dispose preserves close, enable, onClose, focus, listener release, removal order',()=>{
 const f=fixture();f.mounted.open();f.trace.length=0;f.mounted.dispose();assert.deepEqual(f.trace.slice(0,5),['close','clear','enabled:true','onClose','focus']);assert.ok(f.trace.some(x=>x.startsWith('off:')));assert.equal(f.trace.at(-1),'remove');assert.equal(f.state.removed,true);const n=f.trace.length;f.mounted.dispose();assert.equal(f.trace.length,n);
});
test('standalone close retains original callback exception semantics',()=>{
 const e=Error('close'),f=fixture({closeFailure:{value:e}});f.mounted.open();f.trace.length=0;assert.throws(()=>f.mounted.close(),x=>x===e);assert.equal(f.state.removed,false);assert.equal(f.trace.some(x=>x.startsWith('off:')),false);f.mounted.dispose();assert.equal(f.state.removed,true);
});
