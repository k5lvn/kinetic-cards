const {businesses, customers} = window.ownerCatalog;

// Public homepages supplement the carousel only after the owner catalogue unlocks.
const websiteTiles = [
  {name:'Worx365 Group', url:'https://worx365group.uk/', logo:'worx365-transparent.webp', accent:'#b4e600'},
  {name:'Worx365 Energy', url:'https://worx365energy.uk/', hero:'energy-site.webp', accent:'#a7e241'},
  {name:'CrankHub', url:'https://crankhub.uk/', logo:'crankhub-mark.webp', accent:'#ff831d'}
];
function websiteHost(url) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' }
}
const existingHosts = new Set(businesses.map(item => websiteHost(item.url)));
const data = businesses.concat(websiteTiles
  .filter(item => !existingHosts.has(websiteHost(item.url)))
  .map(item => ({...item, websiteOnly:true, tag:websiteHost(item.url)})));

let i = 0;
try {
  const saved = Number(localStorage.getItem('kineticCard'));
  if (Number.isInteger(saved) && saved >= 0 && saved < data.length) i = saved;
} catch {}

function render() {
  const item = data[i];
  document.getElementById('count').textContent = (i + 1) + ' / ' + data.length;
  try { localStorage.setItem('kineticCard', i) } catch {}
  if (item.websiteOnly) return;
  document.getElementById('businessCall').href = 'tel:' + item.phone;
  document.getElementById('businessEmail').href = 'mailto:' + item.email;
  for (const id of ['reviewName', 'detailName']) document.getElementById(id).textContent = item.name;
  setHero(document.getElementById('reviewGlass'), item.logo.slice(0, 2));
  const qr = document.getElementById('reviewQR');
  qr.src = './' + item.qr;
  qr.alt = 'Google review QR code for ' + item.name;
  document.getElementById('reviewLink').href = item.review;
  document.getElementById('site').textContent = item.url;
}
function show(id){document.querySelector('main').dataset.view=id;for(let x of ['home','review','details'])document.getElementById(x).style.display=x===id?'block':'none'}async function copy(){try{await navigator.clipboard.writeText(data[i].url);alert('Copied')}catch{prompt('Copy website',data[i].url)}}async function share(){
 if(!data[i].sharePath)return;
 const url=new URL(data[i].sharePath,'https://cards.worx365group.uk').href;
 if(navigator.share){try{await navigator.share({title:'View '+data[i].name+' card',url});return}catch(error){if(error.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(url);alert('Card link copied')}catch{prompt('Copy this card link',url)}
}function setHero(panel,key,source='./'+key+'-hero.webp'){
  panel.classList.add('hero-glass');
  panel.style.setProperty('--hero','url("'+source+'")');
}
function paintBusiness(item, panel, fields) {
  fields.name.textContent = item.name;
  fields.tag.textContent = item.tag;
  fields.businessWeb.href = item.url;
  fields.businessWeb.classList.add('website-link');
  const img = fields.mark.querySelector('img');
  img.hidden = !item.logo;
  if (item.logo) img.src = './' + item.logo;
  else img.removeAttribute('src');
  panel.style.setProperty('--accent', item.accent);
  panel.classList.toggle('website-tile', Boolean(item.websiteOnly));
  const cardActions = panel.querySelectorAll('.contact-row > :not(.website-link), .share-main, .review-action');
  for (const action of cardActions) action.hidden = Boolean(item.websiteOnly);
  if (item.websiteOnly) {
    panel.classList.add('hero-glass');
    panel.style.setProperty('--hero', item.hero ? 'url("./' + item.hero + '")' : 'linear-gradient(145deg,#182331,#0b1320)');
    fields.businessWeb.target = '_blank';
    fields.businessWeb.rel = 'noopener noreferrer';
  } else {
    setHero(panel, item.logo.slice(0,2));
    fields.businessWeb.removeAttribute('target');
    fields.businessWeb.removeAttribute('rel');
  }
}
const card=document.getElementById('card');
const viewport=document.getElementById('carousel');
const track=document.getElementById('track');
function makeNeighbours(card,track){
 return [-1,1].map(step=>{
   const panel=card.cloneNode(true);
   panel.removeAttribute('id');
   panel.setAttribute('aria-hidden','true');
   panel.inert=true;
   const fields={};
   for(const field of panel.querySelectorAll('[id]')){
     fields[field.id]=field;
     field.removeAttribute('id');
     field.removeAttribute('aria-live');
   }
   step<0 ? track.prepend(panel) : track.append(panel);
   return {step,fields,panel};
 });
}
const currentFields=Object.fromEntries([...card.querySelectorAll('[id]')].map(field=>[field.id,field]));
const adjacent=makeNeighbours(card,track);
function index(step){return (i+step+data.length)%data.length}
function sync(){
  paintBusiness(data[i],card,currentFields);
  render();
  for(const {step,fields,panel} of adjacent) paintBusiness(data[index(step)],panel,fields);
}
function createCarousel(viewport,track,advance,isActive){
 let gesture=null,suppressClick=false,settling=false,offset=0;
 function position(px){
   offset=px;
   track.style.setProperty('--offset',px+'px');
 }
 async function move(step){
   if(settling||!isActive()||(!step&&!offset))return;
   settling=true;
   const startUrl=location.href;
   const target=-step*(viewport.clientWidth+14);
   let motion;
   try{
     if(offset!==target&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
       const frame=px=>({transform:'translateX(calc(-100% - 14px + ('+px+'px)))'});
       motion=track.animate([frame(offset),frame(target)],{
         duration:260,easing:'cubic-bezier(.2,.75,.3,1)',fill:'forwards'
       });
       await motion.finished.catch(()=>{});
     }
     if(step&&isActive()&&location.href===startUrl)advance(step);
   }finally{
     position(0);
     motion?.cancel();
     settling=false;
   }
 }
 viewport.addEventListener('dragstart',event=>event.preventDefault());
 viewport.addEventListener('pointerdown',event=>{
   if(settling||!isActive()||!event.isPrimary||event.button!==0)return;
   suppressClick=false;
   gesture={id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false};
 });
 window.addEventListener('pointermove',event=>{
   if(gesture?.id!==event.pointerId)return;
   const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
   if(!gesture.dragging&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)*1.25){gesture=null;return}
   if(!gesture.dragging&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.25){
     viewport.setPointerCapture(event.pointerId);
     gesture.dragging=true;
     suppressClick=true;
   }
   if(gesture.dragging){
     const limit=viewport.clientWidth+14;
     position(Math.max(-limit,Math.min(limit,dx)));
   }
 });
 function endGesture(event){
   if(gesture?.id!==event.pointerId)return;
   const dx=event.clientX-gesture.x,dragged=gesture.dragging;
   gesture=null;
   if(!dragged)return;
   const threshold=Math.max(45,viewport.clientWidth*.18);
   move(event.type==='pointerup'&&Math.abs(dx)>=threshold?Math.sign(-dx):0);
 }
 window.addEventListener('pointerup',endGesture);
 window.addEventListener('pointercancel',endGesture);
 viewport.addEventListener('click',event=>{
   if(!suppressClick||event.detail===0)return;
   event.preventDefault();
   event.stopImmediatePropagation();
 },true);
 return move;
}
const cardMain=document.querySelector('main');
const slide=createCarousel(viewport,track,step=>{i=index(step);sync()},()=>cardMain.dataset.view==='home');
sync();
const customerList=document.getElementById('customerList');
const customerPage=document.getElementById('customer');
const directory=document.getElementById('customers');
const mainViews=['home','review','details'].map(id=>document.getElementById(id));
const customerStatus=document.getElementById('customerShareStatus');
const customerReview=document.getElementById('customerReview');
function customerPath(item){return '#owner/customer/'+item.id}
for(const item of customers){
 const link=document.createElement('a');
 const logo=document.createElement('img');
 logo.src=item.logo;logo.alt='';
 link.className='btn';link.href=customerPath(item);
 link.append(logo,document.createTextNode(item.name));
 customerList.append(link);
}
let activeCustomer;
const customerPanel=document.getElementById('customerGlass');
const customerTrack=document.getElementById('customerTrack');
const customerNeighbours=makeNeighbours(customerPanel,customerTrack);
const customerNav=document.getElementById('customerNav');
const fields=Object.fromEntries([...customerPanel.querySelectorAll('[id]')].map(el=>[el.id,el]));
function customerAt(step){
 const n=customers.indexOf(activeCustomer);
 return customers[(n+step+customers.length)%customers.length];
}
function paintCustomer(item,panel,fields){
 fields.customerLogo.src=item.logo;
 fields.customerLogo.alt=item.name+' logo';
 setHero(panel,item.logo.slice(0,2),item.hero);
 fields.customerTag.textContent=item.tag;
 fields.customerCall.href='tel:'+item.tel;
 fields.customerWebsite.href=item.url;
 fields.customerEmail.hidden=!item.email;
 if(item.email)fields.customerEmail.href='mailto:'+item.email;
 else fields.customerEmail.removeAttribute('href');
 fields.customerShareStatus.hidden=true;
 fields.customerReview.open=false;
 fields.customerReview.hidden=!item.review;
 if(item.review){
   fields.customerQR.src='./'+item.qr;
   fields.customerQR.alt='Google reviews QR code for '+item.name;
   fields.customerReviewLink.href=item.review;
 }
}
const slideCustomer=createCarousel(document.getElementById('customerCarousel'),customerTrack,step=>{
 const target=customerAt(step);
 history.replaceState(history.state,'',customerPath(target));
 routeCustomer();
},()=>cardMain.dataset.view==='customer'&&customers.length>1);
document.getElementById('previousCustomer').addEventListener('click',()=>slideCustomer(-1));
document.getElementById('nextCustomer').addEventListener('click',()=>slideCustomer(1));
window.addEventListener('keydown',event=>{
 if(document.querySelector('dialog[open]')||event.altKey||event.ctrlKey||event.metaKey||event.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
 const which=cardMain.dataset.view==='home'?slide:cardMain.dataset.view==='customer'?slideCustomer:null;
 if(which&&(event.key==='ArrowLeft'||event.key==='ArrowRight')){
   event.preventDefault();which(event.key==='ArrowLeft'?-1:1);
 }
});
const customerExtra=document.getElementById('customerExtra');
function renderCustomerExtra(item){
 customerExtra.replaceChildren();
 const extraLinks=(item.links||[]).filter(link=>link.href!=='tel:'+item.tel&&link.href!=='mailto:'+item.email);
 customerExtra.hidden=extraLinks.length===0;
 for(const {href,label} of extraLinks){
   const row=document.createElement('li');
   const link=document.createElement('a');
   link.href=href;link.textContent=label;
   row.append(link);customerExtra.append(row);
 }
}
function routeCustomer(){
 const hash=location.hash;
 document.getElementById('refreshCards').hidden=Boolean(hash&&hash!=='#'&&!hash.startsWith('#business/'));
 const sharedBusiness=data.findIndex(item=>'#business/'+item.id===hash);
 if(sharedBusiness>=0){i=sharedBusiness;sync()}
 activeCustomer=customers.find(item=>customerPath(item)===hash);
 const isDirectory=hash==='#customers';
 const customerMode=isDirectory||Boolean(activeCustomer);
 for(const view of mainViews)view.hidden=customerMode;
 directory.hidden=!isDirectory;
 customerPage.hidden=!activeCustomer;
 if(!customerMode){show('home');return}
 document.querySelector('main').dataset.view=isDirectory?'customers':'customer';
 if(!activeCustomer)return;
 const item=activeCustomer;
 document.getElementById('customerName').textContent=item.name;
 document.title=item.name+' | Kinetic Cards';
 paintCustomer(item,customerPanel,fields);
 renderCustomerExtra(item);
 for(const neighbour of customerNeighbours)paintCustomer(customerAt(neighbour.step),neighbour.panel,neighbour.fields);
 customerNav.hidden=customers.length<2;
 document.getElementById('customerCount').textContent=(customers.indexOf(item)+1)+' / '+customers.length;
}
document.getElementById('customerShare').addEventListener('click',async()=>{
 const item=activeCustomer;
 if(!item)return;
 const url=new URL(item.sharePath,'https://cards.worx365group.uk').href;
 if(navigator.share){
   try{await navigator.share({title:'View '+item.name+' card',url});return}
   catch(error){if(error.name==='AbortError')return}
 }
 try{
   await navigator.clipboard.writeText(url);
   customerStatus.textContent='Card link copied.';
   customerStatus.hidden=false;
 }catch{prompt('Copy this card link',url)}
});
document.getElementById('brandHome').addEventListener('click',event=>{
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 if(location.href!==location.origin+'/')history.pushState(null,'','/');
 document.title='Kinetic Cards';
 routeCustomer();
 cardMain.scrollTop=0;
 window.scrollTo(0,0);
});
window.addEventListener('hashchange',()=>{
 if (/^#(?:customer|business)\//.test(location.hash)) { location.reload(); return }
 document.title='Kinetic Cards';
 routeCustomer();
 window.scrollTo(0,0);
});
routeCustomer();

const cardShell=document.querySelector('main');
// A fitted card has no vertical content to reveal. Preserve zoom and scrolling in longer views.
cardShell.addEventListener('touchmove',event=>{
 if(!event.cancelable||event.touches.length!==1||document.querySelector('dialog[open]')||cardShell.dataset.view!=='home')return;
 if(window.visualViewport?.scale>1||getComputedStyle(cardShell).overflowY!=='auto')return;
 if(cardShell.scrollHeight<=cardShell.clientHeight+1)event.preventDefault();
},{passive:false});
function prepareOwnerShortcut(shortcutUrl){
 if(location.href!==shortcutUrl.href){
   history.pushState(null,'',shortcutUrl.href);
   routeCustomer();
 }
 document.title='Kinetic Cards';
}

window.openSaveOptions=configureSave(()=>activeCustomer||data[i],new URL('/',location.origin),'Kinetic Cards',prepareOwnerShortcut);
const refreshButton=document.getElementById('refreshCards');
const refreshStatus=document.getElementById('refreshStatus');
let dismissStatus;
refreshButton.addEventListener('click',async()=>{
 if(refreshButton.disabled)return;
 clearTimeout(dismissStatus);
 refreshButton.disabled=true;
 refreshButton.setAttribute('aria-busy','true');
 refreshStatus.textContent='Refreshing…';
 const next=new URL(location.href);
 next.searchParams.set('refresh',String(Date.now()));
 try{
   const [response]=await Promise.all([
     fetch(next,{cache:'reload'}),
     new Promise(resolve=>setTimeout(resolve,650))
   ]);
   if(!response.ok)throw new Error('Refresh failed');
   await response.text();
   location.replace(next.href);
 }catch{
   refreshButton.disabled=false;
   refreshButton.removeAttribute('aria-busy');
   refreshStatus.textContent='Couldn’t refresh. Tap to retry.';
 }
});
window.addEventListener('pageshow',()=>{
 const current=new URL(location.href);
 if(!current.searchParams.has('refresh'))return;
 current.searchParams.delete('refresh');
 history.replaceState(history.state,'',current.href);
 refreshStatus.textContent='Refreshed';
 dismissStatus=setTimeout(()=>{refreshStatus.textContent=''},3000);
});
enableGlassTraces();
