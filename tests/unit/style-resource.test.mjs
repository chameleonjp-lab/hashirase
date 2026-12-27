import test from 'node:test';
import assert from 'node:assert/strict';
import {loadStylesheet} from '../../src/platform/style-resource.js';
import {createResourceScope} from '../../src/platform/resource-scope.js';
class FakeLink extends EventTarget {
 constructor(state){super();this.state=state;}
 remove(){this.state.live.delete(this);}
}
function fixture(onCreate){
 const state={creates:0,appends:0,live:new Set(),link:null};
 state.document={createElement(tag){assert.equal(tag,'link');state.creates++;state.link=new FakeLink(state);onCreate?.();return state.link;},head:{append(link){state.appends++;state.live.add(link);}}};
 return state;
}
test('closed scope rejects without inserting a canceled stylesheet',async()=>{
 const f=fixture(),scope=createResourceScope(),controller=new AbortController();await scope.dispose();
 await assert.rejects(loadStylesheet('fixture.css',{document:f.document,scope,signal:controller.signal}),{name:'AbortError'});
 assert.equal(f.appends,0);assert.equal(f.live.size,0);
});
test('abort during element creation rejects without inserting a stylesheet',async()=>{
 const controller=new AbortController(),scope=createResourceScope(),f=fixture(()=>controller.abort());
 const pending=loadStylesheet('fixture.css',{document:f.document,scope,signal:controller.signal});
 if(f.appends)f.link.dispatchEvent(new Event('load'));
 await assert.rejects(pending,{name:'AbortError'});assert.equal(f.appends,0);assert.equal(f.live.size,0);
});
test('abort during ownership registration rejects without inserting a stylesheet',async()=>{
 const f=fixture(),scope=createResourceScope(),controller=new AbortController();
 const wrapper={own(resource){scope.own(resource);controller.abort();}};
 await assert.rejects(loadStylesheet('fixture.css',{document:f.document,scope:wrapper,signal:controller.signal}),{name:'AbortError'});
 assert.equal(f.appends,0);assert.equal(f.live.size,0);await scope.dispose();
});
test('already-aborted signal does not create a link',async()=>{
 const f=fixture(),scope=createResourceScope(),controller=new AbortController();controller.abort();
 await assert.rejects(loadStylesheet('fixture.css',{document:f.document,scope,signal:controller.signal}),{name:'AbortError'});
 assert.equal(f.creates,0);assert.equal(f.appends,0);
});
test('successful load keeps link until scope disposal',async()=>{
 const f=fixture(),scope=createResourceScope(),controller=new AbortController();
 const pending=loadStylesheet('fixture.css',{document:f.document,scope,signal:controller.signal});
 assert.equal(f.appends,1);f.link.dispatchEvent(new Event('load'));assert.equal(await pending,f.link);assert.equal(f.live.size,1);await scope.dispose();assert.equal(f.live.size,0);
});
test('pending abort after append removes link',async()=>{
 const f=fixture(),scope=createResourceScope(),controller=new AbortController();
 const pending=loadStylesheet('fixture.css',{document:f.document,scope,signal:controller.signal});
 assert.equal(f.appends,1);controller.abort();await assert.rejects(pending,{name:'AbortError'});assert.equal(f.live.size,0);await scope.dispose();
});
test('load error retains existing scope-owned cleanup',async()=>{
 const f=fixture(),scope=createResourceScope(),controller=new AbortController();
 const pending=loadStylesheet('fixture.css',{document:f.document,scope,signal:controller.signal});
 f.link.dispatchEvent(new Event('error'));await assert.rejects(pending,/画面のスタイル/);
 assert.equal(f.live.size,1);await scope.dispose();assert.equal(f.live.size,0);
});
