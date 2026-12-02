(() => {
  'use strict';
  const ready = fn => document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', fn, { once: true }) : fn();
  ready(() => {
    const section = document.getElementById('places');
    if (!section || !window.L || document.getElementById('otlaalyOfflineMapPanel')) return;
    const oldPlaceElements = [
      section.querySelector('.subhero'),
      section.querySelector('#placeSearch'),
      section.querySelector('#placeFilters'),
      section.querySelector('#placeGrid')
    ].filter(Boolean);
    const panel = document.createElement('div');
    panel.id = 'otlaalyOfflineMapPanel';
    panel.innerHTML = `
      <div class="ot-map-top">
        <div class="ot-map-heading">
          <div><strong>الأماكن في نواكشوط</strong><small id="otMapState">جارٍ تجهيز الخريطة…</small></div>
          <button type="button" id="otMapAddPlace" title="اقتراح مكان">＋ إضافة</button>
        </div>
        <div class="ot-map-search-row">
          <input id="otMapSearch" type="search" placeholder="ابحث عن طبيب، مطعم، متجر، شارع…" aria-label="ابحث عن مكان">
          <button type="button" id="otMapLocate" aria-label="موقعي" title="موقعي">⌖</button>
          <button type="button" id="otMapResetView" aria-label="عرض نواكشوط" title="عرض نواكشوط">⌂</button>
        </div>
        <div class="ot-map-category-strip" id="otMapCategories" aria-label="تصنيفات الأماكن">
          <button class="active" data-kind="all">الكل</button>
          <button data-kind="doctor">أطباء</button>
          <button data-kind="hospital">مستشفيات</button>
          <button data-kind="clinic">عيادات</button>
          <button data-kind="pharmacy">صيدليات</button>
          <button data-kind="restaurant">مطاعم</button>
          <button data-kind="cafe">مقاهٍ</button>
          <button data-kind="shop">متاجر</button>
          <button data-kind="bank">بنوك وصرافات</button>
          <button data-kind="education">مدارس وجامعات</button>
          <button data-kind="fuel">محطات وقود</button>
          <button data-kind="hotel">فنادق</button>
          <button data-kind="worship">مساجد</button>
          <button data-kind="park">حدائق وترفيه</button>
          <button data-kind="transport">نقل ومواقف</button>
          <button data-kind="service">خدمات أخرى</button>
        </div>
        <div id="otMapDownloadPrompt" class="ot-map-download-prompt">
          <span>احفظ خريطة نواكشوط لتستخدم بياناتها دون إنترنت</span>
          <button type="button" id="otMapDownload">حفظ الخريطة · نحو 740 كيلوبايت</button>
          <button type="button" id="otMapDismiss" aria-label="إخفاء">×</button>
        </div>
      </div>
      <div id="otNouakchottMap" role="application" aria-label="خريطة تفاعلية لنواكشوط"></div>
      <div id="otMapSearchResults" class="ot-map-search-results" hidden></div>
      <div id="otMapPlaceCard" class="ot-map-place-card" hidden></div>
      <div id="otMapInfo" class="ot-map-info" aria-live="polite"></div>
      <div class="ot-map-attribution">بيانات الأماكن والطرق © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">مساهمو OpenStreetMap</a> · ODbL · الخرائط الأساسية عند الاتصال © OpenStreetMap</div>`;
    section.prepend(panel);
    oldPlaceElements.forEach(el => { el.style.display = 'none'; });
    const $ = id => document.getElementById(id);
    const mapState = $('otMapState'), mapInfo = $('otMapInfo');
    const prompt = $('otMapDownloadPrompt'), card = $('otMapPlaceCard');
    const results = $('otMapSearchResults');
    const DB_NAME = 'otlaaly-offline-maps', STORE = 'packs';
    const PACK_KEY = 'nouakchott-v2', OLD_KEY = 'nouakchott-v1';
    let map = null, tileLayer = null, roadLayer = null, poiLayer = null, userMarker = null;
    let mapData = null, poiFeatures = [], roadFeatures = [];
    let categoryFilter = 'all', userPosition = null, selectedFeature = null, downloadBlob = null;
    let savedOffline = false, mapOpened = section.classList.contains('active'), mapDataLoading = false, mapInitialized = false;
    const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const openDb = () => new Promise((resolve,reject) => {
      if (!('indexedDB' in window)) return reject(new Error('التخزين المحلي غير متاح على هذا الجهاز'));
      const req = indexedDB.open(DB_NAME,1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
    const dbGet = async key => {
      const db = await openDb();
      return new Promise((resolve,reject) => {
        const tx = db.transaction(STORE,'readonly'), req = tx.objectStore(STORE).get(key);
        req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      });
    };
    const dbPut = async (key,value) => {
      const db = await openDb();
      return new Promise((resolve,reject) => {
        const tx = db.transaction(STORE,'readwrite'); tx.objectStore(STORE).put(value,key);
        tx.oncomplete = () => { db.close(); resolve(true); }; tx.onerror = () => reject(tx.error);
      });
    };
    const inflate = async blob => {
      if (!('DecompressionStream' in window)) throw new Error('حدّث المتصفح لاستخدام الخريطة المحفوظة');
      return JSON.parse(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text());
    };
    const downloadData = async () => {
      const r = await fetch('/data/nouakchott-map-v2.geojson.gz',{cache:'no-store'});
      if (!r.ok) throw new Error('تعذّر تحميل بيانات الخريطة ('+r.status+')');
      return r.blob();
    };
    const norm = s => String(s || '').toLocaleLowerCase('ar').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
    const categoryOf = p => {
      const a=p.amenity, h=p.healthcare, s=p.shop, t=p.tourism, l=p.leisure, pt=p.public_transport, o=p.office;
      if (a==='hospital'||h==='hospital') return {key:'hospital',label:'مستشفى',icon:'🏥',color:'#d94b4b'};
      if (a==='doctors'||o==='physician'||h==='doctor'||h==='doctors') return {key:'doctor',label:'طبيب',icon:'🩺',color:'#3977d5'};
      if (a==='clinic'||a==='dentist'||h==='clinic'||h==='dentist') return {key:'clinic',label:'عيادة',icon:'🩺',color:'#3987b8'};
      if (a==='pharmacy'||h==='pharmacy'||s==='chemist') return {key:'pharmacy',label:'صيدلية',icon:'💊',color:'#24976b'};
      if (['restaurant','fast_food','food_court'].includes(a)) return {key:'restaurant',label:'مطعم',icon:'🍽️',color:'#df8536'};
      if (['cafe','ice_cream'].includes(a)) return {key:'cafe',label:'مقهى',icon:'☕',color:'#a76c42'};
      if (s) return {key:'shop',label:'متجر',icon:'🛍️',color:'#8b63c7'};
      if (['bank','atm','bureau_de_change','money_transfer'].includes(a)) return {key:'bank',label:'بنك أو صرافة',icon:'🏦',color:'#4074ac'};
      if (['school','university','college','kindergarten','language_school'].includes(a)) return {key:'education',label:'تعليم',icon:'🎓',color:'#5b79bf'};
      if (a==='fuel') return {key:'fuel',label:'محطة وقود',icon:'⛽',color:'#7c8b46'};
      if (['hotel','guest_house','hostel','motel','camp_site','apartment'].includes(t)) return {key:'hotel',label:'إقامة',icon:'🛏️',color:'#7d6bb8'};
      if (a==='place_of_worship') return {key:'worship',label:'مكان عبادة',icon:'🕌',color:'#299b86'};
      if (['park','garden','playground','sports_centre','stadium','pitch','swimming_pool'].includes(l)) return {key:'park',label:'حديقة أو ترفيه',icon:'🌳',color:'#4d9b53'};
      if (pt||['bus_station','taxi','parking'].includes(a)) return {key:'transport',label:'نقل ومواقف',icon:'🚌',color:'#607d8b'};
      return {key:'service',label:'خدمة أو مكان عام',icon:'📍',color:'#687d75'};
    };
    const titleOf = p => p['name:ar'] || p.name || p['name:fr'] || p['name:en'] || categoryOf(p).label+' (بدون اسم)';
    const coordsOf = f => { const c=f.geometry.coordinates; return {lat:c[1],lng:c[0]}; };
    const distanceKm = (a,b) => {
      const r=x=>x*Math.PI/180, dLat=r(b.lat-a.lat), dLon=r(b.lng-a.lng);
      const q=Math.sin(dLat/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLon/2)**2;
      return 6371*2*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));
    };
    const fmtDistance = km => km<1 ? Math.round(km*1000)+' م' : km.toFixed(1)+' كم';
    const addressOf = p => [
      p['addr:housenumber'],p['addr:street:ar']||p['addr:street'],
      p['addr:suburb']||p['addr:neighbourhood']||p['addr:district'],
      p['addr:city:ar']||p['addr:city']
    ].filter(Boolean).join('، ');
    const phoneOf = p => p.phone || p['contact:phone'] || p.mobile || p['contact:mobile'] || '';
    const safePhone = p => phoneOf(p).replace(/[^0-9+(). -]/g,'').trim();
    const addTiles = () => {
      if (tileLayer || !navigator.onLine) return;
      tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom:19, attribution:'&copy; OpenStreetMap contributors',
        updateWhenIdle:true, updateWhenZooming:false, keepBuffer:1
      }).addTo(map);
      tileLayer.on('tileerror',()=>{
        if(mapData&&!roadLayer){roadLayer=L.geoJSON(roadFeatures,{style:roadStyle,interactive:false}).addTo(map);}
        mapInfo.textContent='تعذّر تحميل جزء من خلفية الخريطة؛ أُظهرت شبكة الطرق المحلية بدلاً منها.';
      });
    };
    const removeTiles = () => {
      if (tileLayer) { map.removeLayer(tileLayer); tileLayer = null; }
    };
    const initMap = () => {
      if (map) { setTimeout(()=>map.invalidateSize(),160); return; }
      map = L.map('otNouakchottMap', {
        zoomControl:true, scrollWheelZoom:true, doubleClickZoom:true,
        touchZoom:true, boxZoom:true, keyboard:true, preferCanvas:true,
        minZoom:10, maxZoom:19, zoomSnap:.5
      }).setView([18.08,-15.98],12);
      addTiles();
      map.on('zoomend', () => { if (poiLayer) poiLayer.setStyle?.({}); });
      map.on('click', () => { card.hidden=true; selectedFeature=null; });
    };
    const ensureMap = () => {
      if (mapInitialized) return;
      initMap();
      mapInitialized = true;
    };
    const roadStyle = f => {
      const h=f.properties?.highway;
      const major=['motorway','trunk','primary','primary_link'].includes(h);
      const medium=['secondary','tertiary','secondary_link','tertiary_link'].includes(h);
      return {color:major?'#d08b3b':medium?'#d5bd91':'#9aa9a0',weight:major?3.4:medium?2.1:1.15,opacity:major?.98:medium?.82:.7,lineCap:'round',lineJoin:'round'};
    };
    const renderRoads = () => {
      if (!mapData || navigator.onLine) { if (roadLayer) {map.removeLayer(roadLayer);roadLayer=null;} return; }
      if (!roadLayer) roadLayer=L.geoJSON(roadFeatures,{style:roadStyle,interactive:false}).addTo(map);
    };
    const restrictedPlace = p => {
      const a=p.amenity, sh=p.shop, l=p.leisure;
      return ['bar','pub','nightclub','casino','gambling','bingo','shooting_range'].includes(a)
        || ['alcohol','wine','lottery','vape','tobacco','weapons','gun'].includes(sh)
        || ['adult_gaming_centre','shooting'].includes(l);
    };
    const featureMatches = (f, query, kind) => {
      const p=f.properties||{}, cat=categoryOf(p);
      if (kind!=='all'&&cat.key!==kind) return false;
      if (!query) return true;
      const hay=[p.name,p['name:ar'],p['name:fr'],p['name:en'],p.amenity,p.shop,p.tourism,p.leisure,p.healthcare,p.office,p.cuisine,p['addr:street'],p['addr:city'],p.operator,p.brand,cat.label].filter(Boolean).join(' ');
      return norm(hay).includes(query);
    };
    const popupText = f => {
      const p=f.properties||{}, cat=categoryOf(p);
      return escapeHtml(titleOf(p))+' · '+escapeHtml(cat.label);
    };
    const showPlace = f => {
      selectedFeature=f; const p=f.properties||{}, c=coordsOf(f), cat=categoryOf(p);
      const name=titleOf(p), phone=phoneOf(p), cleanPhone=safePhone(p);
      const address=addressOf(p), website=p.website||p['contact:website']||'';
      const hours=p.opening_hours||'', dist=userPosition?fmtDistance(distanceKm(userPosition,c)):'';
      const mapsParams=new URLSearchParams({api:'1',destination:c.lat+','+c.lng,travelmode:'driving'});
      if(userPosition)mapsParams.set('origin',userPosition.lat+','+userPosition.lng);
      const directionUrl='https://www.google.com/maps/dir/?'+mapsParams.toString();
      const phoneAction=cleanPhone
        ? '<a class="ot-place-action ot-call" href="tel:'+encodeURIComponent(cleanPhone)+'">☎ اتصال</a>'
        : '<span class="ot-place-no-phone">لا يوجد رقم مسجل</span>';
      const routeAction='<a class="ot-place-action ot-route" href="'+directionUrl+'" target="_blank" rel="noopener">↗ الاتجاهات ووقت الوصول</a>';
      const websiteSafe=(()=>{try{const u=new URL(website);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}})();
      card.innerHTML=`
        <div class="ot-place-card-head">
          <div class="ot-place-mark" style="--place-color:${cat.color}">${cat.icon}</div>
          <div class="ot-place-title"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(cat.label)}${dist?' · '+dist+' مباشرة منك':''}</small></div>
          <button type="button" id="otMapClosePlace" aria-label="إغلاق">×</button>
        </div>
        ${address?'<div class="ot-place-detail">📍 '+escapeHtml(address)+'</div>':''}
        ${phone?'<div class="ot-place-detail">☎ '+escapeHtml(phone)+'</div>':''}
        ${hours?'<div class="ot-place-detail">🕒 '+escapeHtml(hours)+'</div>':''}
        ${p.cuisine?'<div class="ot-place-detail">🍴 '+escapeHtml(p.cuisine)+'</div>':''}
        ${p.wheelchair?'<div class="ot-place-detail">♿ '+escapeHtml(p.wheelchair)+'</div>':''}
        <div class="ot-place-actions">${phoneAction}${routeAction}${websiteSafe?'<a class="ot-place-action" href="'+escapeHtml(websiteSafe)+'" target="_blank" rel="noopener">🌐 الموقع</a>':''}<button class="ot-place-action" id="otMapCopyCoords">نسخ الإحداثيات</button></div>
        <div class="ot-place-data-note">قد تكون بعض التفاصيل غير متوفرة أو غير محدثة في بيانات الخرائط المفتوحة. رابط الاتجاهات يفتح خدمة خرائط خارجية ويتطلب الإنترنت.</div>`;
      card.hidden=false;
      $('otMapClosePlace').addEventListener('click',()=>{card.hidden=true;selectedFeature=null;});
      $('otMapCopyCoords').addEventListener('click',()=>{
        const text=c.lat.toFixed(6)+', '+c.lng.toFixed(6);
        if(navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(()=>{mapInfo.textContent='تم نسخ إحداثيات المكان';}).catch(()=>{mapInfo.textContent=text;});
        else mapInfo.textContent=text;
      });
      if(map){
        const zoom=Math.max(map.getZoom(),16); map.setView([c.lat,c.lng],zoom);
        if(selectedMarker) selectedMarker.remove();
        selectedMarker=L.circleMarker([c.lat,c.lng],{radius:11,color:'#fff',weight:3,fillColor:cat.color,fillOpacity:1}).addTo(map);
      }
    };
    let selectedMarker=null;
    const renderResults = () => {
      const q=norm($('otMapSearch').value), matches=poiFeatures.filter(f=>featureMatches(f,q,categoryFilter));
      if (!q && categoryFilter==='all') { results.hidden=true;results.innerHTML='';return; }
      let sorted=matches;
      if(userPosition) sorted=[...matches].sort((a,b)=>distanceKm(userPosition,coordsOf(a))-distanceKm(userPosition,coordsOf(b)));
      const shown=sorted.slice(0,10);
      results.innerHTML=`<div class="ot-map-results-count">نتائج البحث: ${matches.length.toLocaleString('ar')}</div>`;
      if(!shown.length) results.insertAdjacentHTML('beforeend','<div class="ot-map-no-results">لا توجد أماكن مطابقة في بيانات نواكشوط المحفوظة.</div>');
      shown.forEach(f=>{
        const p=f.properties||{}, cat=categoryOf(p), c=coordsOf(f);
        const dist=userPosition?' · '+fmtDistance(distanceKm(userPosition,c)):'';
        const b=document.createElement('button'); b.type='button';b.className='ot-map-result';
        b.innerHTML='<span>'+cat.icon+'</span><span><strong>'+escapeHtml(titleOf(p))+'</strong><small>'+escapeHtml(cat.label+dist)+'</small></span>';
        b.addEventListener('click',()=>{results.hidden=true;showPlace(f);});
        results.append(b);
      });
      results.hidden=false;
    };
    const refreshPoiLayer = () => {
      if (!mapData) return;
      const q=norm($('otMapSearch').value);
      const matches=poiFeatures.filter(f=>featureMatches(f,q,categoryFilter));
      if(poiLayer){map.removeLayer(poiLayer);poiLayer=null;}
      const renderer=L.canvas({padding:.35});
      poiLayer=L.geoJSON(matches,{
        pointToLayer:(f,ll)=>{
          const cat=categoryOf(f.properties||{});
          const zoom=map.getZoom(),radius=zoom>=16?6.5:zoom>=14?5.5:4.2;
          return L.circleMarker(ll,{renderer,radius,color:'#fff',weight:1.2,fillColor:cat.color,fillOpacity:.94});
        },
        onEachFeature:(f,layer)=>{
          layer.bindTooltip(popupText(f),{direction:'top',sticky:true,opacity:.95});
          layer.on('click',()=>showPlace(f));
        }
      }).addTo(map);
      renderResults();
      mapState.textContent=(navigator.onLine?'متصل':'دون اتصال')+' · '+poiFeatures.length.toLocaleString('ar')+' مكان';
    };
    const renderMap = data => {
      mapData=data;
      poiFeatures=data.features.filter(f=>f.geometry?.type==='Point'&&!restrictedPlace(f.properties||{})&&Object.keys(f.properties||{}).some(k=>['amenity','shop','tourism','leisure','public_transport','office','healthcare','emergency'].includes(k)));
      roadFeatures=data.features.filter(f=>!!f.properties?.highway&&['LineString','MultiLineString'].includes(f.geometry?.type));
      renderRoads(); refreshPoiLayer();
      const bounds=L.latLngBounds([17.91,-16.18],[18.27,-15.72]);
      if(!map.getBounds().contains(bounds.getCenter())) map.fitBounds(bounds,{padding:[10,10]});
      $('otMapDownload').textContent=savedOffline?'محدّثة على جهازك':'حفظ للاستخدام دون إنترنت';
      $('otMapDownload').disabled=savedOffline;
      prompt.classList.toggle('ot-hidden',savedOffline);
      mapInfo.textContent=savedOffline?'الخريطة والبحث متاحان دون إنترنت على هذا الجهاز.':'يمكن البحث الآن؛ احفظ البيانات لتستخدم الأماكن عند انقطاع الإنترنت.';
    };
    const loadData = async () => {
      if (mapData || mapDataLoading) return;
      mapDataLoading = true;
      ensureMap();
      try {
        const cached=await dbGet(PACK_KEY);
        if(cached){savedOffline=true;renderMap(await inflate(cached));return;}
        const old=await dbGet(OLD_KEY);
        if(old&&!navigator.onLine){savedOffline=false;renderMap(await inflate(old));mapState.textContent='نسخة محفوظة أقدم';prompt.classList.remove('ot-hidden');$('otMapDownload').disabled=false;$('otMapDownload').textContent='تحديث الخريطة عند الاتصال';return;}
        if(navigator.onLine){
          downloadBlob=await downloadData();
          renderMap(await inflate(downloadBlob));
          savedOffline=false;
          prompt.classList.remove('ot-hidden');
        } else {
          mapState.textContent='لا توجد بيانات محفوظة';
          mapInfo.textContent='اتصل بالإنترنت لتحميل خريطة نواكشوط، أو احفظها أولاً لاستخدامها دون اتصال.';
        }
      } catch(err) {
        mapState.textContent='تعذّر تحميل الخريطة';
        mapInfo.textContent=err.message||'تعذّر تحميل بيانات الأماكن.';
      } finally {
        mapDataLoading = false;
      }
    };
    const saveOffline = async () => {
      const button=$('otMapDownload');
      button.disabled=true;button.textContent='جارٍ الحفظ…';
      try {
        if(!downloadBlob) downloadBlob=await downloadData();
        const parsed=await inflate(downloadBlob);
        await dbPut(PACK_KEY,downloadBlob);
        savedOffline=true;renderMap(parsed);
        prompt.classList.add('ot-hidden');
        mapInfo.textContent='حُفظت بيانات الطرق والأماكن على هذا الجهاز. يمكنك البحث عنها دون إنترنت.';
      } catch(err) {
        mapInfo.textContent=err.message||'تعذّر حفظ الخريطة على هذا الجهاز.';
        button.disabled=false;button.textContent='إعادة المحاولة';
      }
    };
    const locateMe = () => {
      if(!navigator.geolocation){mapInfo.textContent='تحديد الموقع غير مدعوم في هذا المتصفح.';return;}
      $('otMapLocate').disabled=true;mapInfo.textContent='يرجى السماح بالوصول إلى موقعك.';
      navigator.geolocation.getCurrentPosition(pos=>{
        userPosition={lat:pos.coords.latitude,lng:pos.coords.longitude};
        if(userMarker)userMarker.remove();
        userMarker=L.circleMarker([userPosition.lat,userPosition.lng],{radius:8,color:'#fff',weight:2.5,fillColor:'#2674d9',fillOpacity:1}).addTo(map).bindTooltip('موقعك الحالي');
        map.setView([userPosition.lat,userPosition.lng],15);
        $('otMapLocate').disabled=false;
        mapInfo.textContent='تم تحديد موقعك على هذا الجهاز فقط. لم تُرسل إحداثياتك إلى حسابك.';
        if(selectedFeature)showPlace(selectedFeature);
        renderResults();
      },err=>{
        mapInfo.textContent=err.code===1?'لم تمنح إذن الموقع؛ يمكنك الاستمرار في استخدام الخريطة دون مشاركته.':'تعذّر تحديد الموقع. تحقق من GPS ثم حاول مرة أخرى.';
        $('otMapLocate').disabled=false;
      },{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
    };
    $('otMapSearch').addEventListener('input',()=>{refreshPoiLayer();});
    $('otMapCategories').addEventListener('click',e=>{
      const b=e.target.closest('button[data-kind]');if(!b)return;
      categoryFilter=b.dataset.kind;
      $('otMapCategories').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));
      refreshPoiLayer();
    });
    $('otMapLocate').addEventListener('click',locateMe);
    $('otMapResetView').addEventListener('click',()=>{
      map.setView(userPosition?[userPosition.lat,userPosition.lng]:[18.08,-15.98],userPosition?14:12);
      card.hidden=true;selectedFeature=null;
    });
    $('otMapAddPlace').addEventListener('click',()=>document.getElementById('addPlace')?.click());
    $('otMapDownload').addEventListener('click',saveOffline);
    $('otMapDismiss').addEventListener('click',()=>prompt.classList.add('ot-hidden'));
    if(mapOpened){ensureMap();void loadData();}
    const observer=new MutationObserver(()=>{
      if(section.classList.contains('active')){
        mapOpened = true;
        ensureMap();
        if(!mapData) void loadData();
        setTimeout(()=>map?.invalidateSize(),180);
      }
    });
    observer.observe(section,{attributes:true,attributeFilter:['class']});
    const navPlaces=document.querySelector('.bottom [data-tab="places"]');
    navPlaces?.addEventListener('click',()=>{
      mapOpened = true;
      ensureMap();
      if(!mapData) void loadData();
      setTimeout(()=>map?.invalidateSize(),260);
    });
    window.addEventListener('online',()=>{
      if(!mapOpened) return;
      ensureMap();
      addTiles();renderRoads();if(mapData)mapState.textContent='متصل · '+poiFeatures.length.toLocaleString('ar')+' مكان';
      if(!mapData)void loadData();
      else if(!savedOffline&&!downloadBlob)downloadData().then(b=>{downloadBlob=b;}).catch(()=>{});
    });
    window.addEventListener('offline',()=>{
      removeTiles();renderRoads();
      mapState.textContent=(mapData?'دون اتصال':'غير متصل')+(savedOffline?' · البيانات محفوظة':'');
      mapInfo.textContent=mapData?'الخريطة والبحث يعتمدان على البيانات المحلية المحمّلة.':'لا توجد خريطة محفوظة على هذا الجهاز بعد.';
    });
    if(section.classList.contains('active')){
      mapOpened = true;
      ensureMap();
      if(!mapData) void loadData();
      setTimeout(()=>map.invalidateSize(),180);
    }
  });
})();
