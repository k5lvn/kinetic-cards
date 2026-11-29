// The two equal paths follow the real rounded border, including on narrow pill buttons.
function drawGlassTrace(panel){
 const width=panel.clientWidth,height=panel.clientHeight;
 if(!width||!height)return;
 const pad=1.4,right=width-pad,bottom=height-pad;
 const radius=Math.max(.1,Math.min(parseFloat(getComputedStyle(panel).borderTopLeftRadius)||0,width/2,height/2)-pad);
 const leftCentre=pad+radius,topCentre=pad+radius,rightCentre=right-radius,bottomCentre=bottom-radius;
 const diagonal=radius*Math.SQRT1_2;
 const start='M '+(leftCentre-diagonal)+' '+(topCentre-diagonal);
 const end=(rightCentre+diagonal)+' '+(bottomCentre+diagonal);
 const clockwise=' A '+radius+' '+radius+' 0 0 1 ';
 const counter=' A '+radius+' '+radius+' 0 0 0 ';
 const paths=[
   start+clockwise+leftCentre+' '+pad+' H '+rightCentre+clockwise+right+' '+topCentre+' V '+bottomCentre+clockwise+end,
   start+counter+pad+' '+topCentre+' V '+bottomCentre+counter+leftCentre+' '+bottom+' H '+rightCentre+counter+end
 ];
 let svg=panel.querySelector(':scope > .glass-trace');
 if(!svg){
   const ns='http://www.w3.org/2000/svg';
   svg=document.createElementNS(ns,'svg');
   svg.classList.add('glass-trace');
   svg.setAttribute('aria-hidden','true');
   svg.setAttribute('focusable','false');
   for(const direction of paths){
     const group=document.createElementNS(ns,'g');
     for(const layer of ['trace-tail','trace-tip']){
       const path=document.createElementNS(ns,'path');
       path.classList.add(layer);
       path.setAttribute('pathLength','100');
       group.append(path);
     }
     svg.append(group);
   }
   panel.append(svg);
 }
 svg.setAttribute('viewBox','0 0 '+width+' '+height);
 for(let i=0;i<paths.length;i++){
   for(const path of svg.children[i].children)path.setAttribute('d',paths[i]);
 }
}
function enableGlassTraces(){
 if(!window.ResizeObserver||!window.IntersectionObserver)return;
 const size=new ResizeObserver(entries=>{for(const {target} of entries)drawGlassTrace(target)});
 const visibility=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
     if(isIntersecting)drawGlassTrace(target);
     target.classList.toggle('trace-visible',isIntersecting);
   }
 });
 const surfaces=document.querySelectorAll('.glass,.contact-row>*,.customer-links>*,.share-main,.review-action,.review-pill,.customer-review summary,.customers-pill,.directory a.btn,.secondary-action,dialog,.save-pill');
 for(const panel of surfaces){
   if(panel.closest('[inert]'))continue;
   if(getComputedStyle(panel).position==='static')panel.classList.add('trace-surface');
   visibility.observe(panel);
   size.observe(panel);
 }
}
