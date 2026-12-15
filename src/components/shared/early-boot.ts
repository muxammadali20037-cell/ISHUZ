/**
 * `<head>` dagi kichik skript (gidratsiyadan oldin ishlaydi; ega, 2026-12-15: «ilova qotyapti, odamlar chiqib ketmasin»).
 *
 * 1) Erta bosishlar. Birinchi ochilishda sahifa 1–2 s da ko'rinadi, lekin JS yuklanib «jonlanguncha» (sekin 4G'da yana 2–3 s,
 *    3G'da 4–5 s; 2026-12-15 o'lchovi) JS tugmalari («Ish qidiryapman», «Raqamni ko'rsatish», «E'lon berish»…) bosilsa hech
 *    narsa bo'lmasdi — odam «qotdi» deb chiqib ketardi. Endi shu paytdagi bosish eslab qolinadi: tugma darhol «bosildi»
 *    ko'rinishiga o'tadi ([data-early-tap], globals.css) va o'sha tugma jonlangan zahoti (sahifa qismlari har xil vaqtda
 *    jonlanadi — tugmaning o'zi tekshiriladi) u o'zi bosiladi; 15 s ichida jonlanmasa — belgi olib tashlanadi. Havolalar va
 *    manzilli formalar (masalan, bosh sahifadagi AI qidiruv) JS'siz ham ishlaydi — ularga tegilmaydi. Sahifa jonlangach
 *    15 s o'tib tinglovchi o'chiriladi (React'dan tashqari tugmalarga ta'sir qilmaydi).
 *
 * 2) Haqiqiy telefonlardagi tezlik (ilgari umuman yo'q edi — qaysi telefonda, qayerda qotishini bilib bo'lmasdi). Sahifa
 *    yopilganda bitta «perf» hodisasi /api/e ga: bo'lim, LCP, eng sekin bosish (INP), eng uzun qotish (wt) va jami, jonlanish
 *    vaqti, erta bosishlar soni, tarmoq/qurilma (masalan, «4g.2.8.tg»). Shaxsiy ma'lumot yo'q. Hajmni tejash uchun oddiy
 *    sahifalarning 25% i, muammoli (qotish ≥ 0,7 s, sekin bosish, xato, erta bosish) — hammasi. JS xatosi bo'lsa — «js_error»
 *    (xabarning qisqa, belgilardan tozalangan boshi).
 */
export const EARLY_BOOT = `(function(){try{
var w=window,d=document,h=d.documentElement,P=w.__ibp={t:Date.now(),lt:0,wt:0,inp:0,lcp:0,hyd:0,tap:0,err:0,em:''};
function rp(el){for(var k in el)if(k.indexOf('__reactProps')===0)return true;return false}
var pend=null,live=true;
function cap(e){if(!live)return;var t=e.target,el=t&&t.closest&&t.closest('button,[role=button]');if(!el||el.disabled||el.closest('a[href]')||rp(el))return;var f=el.form,a=f&&f.getAttribute('action');if(f&&(el.getAttribute('type')||'submit')==='submit'&&a&&a.indexOf('javascript:')!==0)return;e.preventDefault();e.stopPropagation();if(pend)pend.removeAttribute('data-early-tap');pend=el;el.setAttribute('data-early-tap','');P.tap++;var n=0,me=el,j=setInterval(function(){if(pend!==me){clearInterval(j);return}if(rp(me)){clearInterval(j);pend=null;me.removeAttribute('data-early-tap');if(me.isConnected&&!me.disabled)me.click()}else if(++n>300){clearInterval(j);pend=null;me.removeAttribute('data-early-tap')}},50)}
d.addEventListener('click',cap,true);
var iv=setInterval(function(){if(!rp(h)){if(Date.now()-P.t>60000)clearInterval(iv);return}clearInterval(iv);P.hyd=Math.round(performance.now());setTimeout(function(){live=false;d.removeEventListener('click',cap,true)},15000)},50);
function po(type,cb,o){try{var x={type:type,buffered:true};if(o)for(var k in o)x[k]=o[k];new PerformanceObserver(function(l){l.getEntries().forEach(cb)}).observe(x)}catch(e){}}
po('longtask',function(e){P.lt+=e.duration;if(e.duration>P.wt)P.wt=e.duration});
po('largest-contentful-paint',function(e){P.lcp=e.startTime});
po('event',function(e){if(e.interactionId&&e.duration>P.inp)P.inp=e.duration},{durationThreshold:40});
w.addEventListener('error',function(e){P.err++;if(!P.em)P.em=String(e.message||'')});
w.addEventListener('unhandledrejection',function(e){P.err++;if(!P.em){var r=e.reason;P.em=String((r&&r.message)||r||'')}});
var sent=false;
function beacon(o){try{var b=JSON.stringify(o);if(!(navigator.sendBeacon&&navigator.sendBeacon('/api/e',new Blob([b],{type:'application/json'}))))fetch('/api/e',{method:'POST',body:b,headers:{'content-type':'application/json'},keepalive:true})}catch(e){}}
function send(){if(sent||navigator.webdriver)return;sent=true;var seg=(location.pathname.split('/')[1]||'home').replace(/[^a-z0-9-]/gi,'').slice(0,24)||'home';
if(P.err)beacon({name:'js_error',props:{p:seg,n:P.err,m:P.em.replace(/[^A-Za-z0-9_.:\\/-]+/g,'_').slice(0,64)}});
if(Math.random()>=0.25&&P.wt<700&&P.inp<500&&!P.err&&!P.tap)return;
var c=navigator.connection||{},tg=/tgWebApp/.test(location.hash+location.search)||!!w.TelegramWebviewProxy;
var dv=[c.effectiveType||'x',navigator.deviceMemory||0,navigator.hardwareConcurrency||0,tg?'tg':(/(^|; )ib_app=/.test(d.cookie)?'app':'web')].join('.');
beacon({name:'perf',props:{p:seg,lcp:Math.round(P.lcp),inp:Math.round(P.inp),wt:Math.round(P.wt),lt:Math.round(P.lt),hyd:P.hyd,tap:P.tap,d:dv}})}
d.addEventListener('visibilitychange',function(){if(d.visibilityState==='hidden')send()});w.addEventListener('pagehide',send);
}catch(e){}})();`;
