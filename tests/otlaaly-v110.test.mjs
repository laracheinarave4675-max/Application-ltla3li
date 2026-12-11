import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script, runInNewContext } from 'node:vm';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');

test('private post media resolver signs rim-posts paths and safely sets image/video URLs',()=>{
 const src=read('scripts/supabase-bootstrap-v90.js');
 assert.ok(src.includes('window.rimSetPostMedia=function(element,objectPath)'));
 assert.ok(src.includes("sb.storage.from('rim-posts').createSignedUrl(path,rimPostMediaUrlLifetime)"));
 assert.ok(src.includes("sb.storage.from('rim-posts').createSignedUrls(pending,rimPostMediaUrlLifetime)"));
 assert.ok(src.includes('element.dataset.rimMediaRequest'));
 assert.doesNotThrow(()=>new Script(src,{filename:'supabase-bootstrap-v90.js'}));
});

test('community feed contains rendering errors per card instead of aborting all posts',()=>{
 const src=read('scripts/community-features-v90.js');
 assert.ok(src.includes("console.error('[community] post rendering failed'"));
 assert.ok(src.includes('async function loadFeed(options={})'));
 assert.ok(src.includes("if(options.afterPublish){"));
 assert.ok(src.includes("host?.querySelector('.post[data-post-id=\"'+CSS.escape(options.postId)+'\"]')"));
 assert.doesNotThrow(()=>new Script(src,{filename:'community-features-v90.js'}));
});

test('post publish explicitly writes published status and waits for the feed to render the new post',()=>{
 const src=read('scripts/supabase-bootstrap-v90.js');
 assert.ok(src.includes("status:'published'"));
 assert.ok(src.includes("select('id,status,visibility').eq('id',postId).single()"));
 assert.ok(src.includes("window.rimRefreshFeed({postId,afterPublish:true})"));
});

test('mobile message long press has a native touch path and desktop pointer path',()=>{
 const src=read('messenger-v86.js');
 assert.ok(src.includes("addEventListener('touchstart'"));
 assert.ok(src.includes("addEventListener('touchmove'"));
 assert.ok(src.includes("addEventListener('pointerdown'"));
 assert.ok(src.includes("beginGesture(bubble,touch.clientX,touch.clientY,'touch',touch.identifier)"));
 assert.ok(src.includes("finishGesture('touch',gesture.pointerId)"));
 assert.ok(src.includes('openMessage(gesture.bubble,gesture.x,gesture.y)'));
 assert.doesNotThrow(()=>new Script(src,{filename:'messenger-v86.js'}));
});

test('PWA and service worker are advanced together to v110',()=>{
 assert.ok(read('index.html').includes('name="app-version" content="110"'));
 assert.ok(read('sw.js').includes("const CACHE_NAME='otlaaly-shell-v110'"));
});

test('private media URL helper batches signed URLs and resolves image/video elements',async()=>{
 const source=read('scripts/supabase-bootstrap-v90.js');
 const start=source.indexOf('const rimPostMediaUrlCache=new Map()');
 const end=source.indexOf("const $=id=>document.getElementById(id);",start);
 assert.ok(start>=0&&end>start);
 const calls=[];
 const window={};
 const sb={storage:{from(bucket){return{createSignedUrls:async(paths,ttl)=>{calls.push({method:'batch',bucket,paths,ttl});return{data:paths.map(path=>({path,signedUrl:'https://signed.example/'+path})),error:null}},createSignedUrl:async(path,ttl)=>{calls.push({method:'single',bucket,path,ttl});return{data:{signedUrl:'https://signed.example/'+path},error:null}}}}}};
 runInNewContext(source.slice(start,end),{window,sb,console,Date,Promise,Map,Set,Array,String,Number,Event});
 await window.rimPreparePostMediaUrls([{image_path:'u/post/a.jpg',post_media:[{media_path:'u/post/a.jpg'},{media_path:'u/post/b.mp4'}]}]);
 const image={dataset:{},tagName:'IMG',src:'',alt:'',setAttribute(){},dispatchEvent(){}};
 const video={dataset:{},tagName:'VIDEO',src:'',load(){this.loaded=true},setAttribute(){},dispatchEvent(){}};
 assert.equal(await window.rimSetPostMedia(image,'u/post/a.jpg'),true);
 assert.equal(await window.rimSetPostMedia(video,'u/post/b.mp4'),true);
 assert.equal(image.src,'https://signed.example/u/post/a.jpg');
 assert.equal(video.src,'https://signed.example/u/post/b.mp4');
 assert.equal(video.loaded,true);
 assert.equal(calls.length,1);
 assert.equal(calls[0].method,'batch');
 assert.equal(calls[0].bucket,'rim-posts');
 assert.equal(calls[0].ttl,3600);
});
