function configureSave(currentItem, shortcutUrl, shortcutName, prepareShortcut = () => {}) {
  const saveDialog=document.getElementById('installHelp');
  const shortcutButton=document.getElementById('saveShortcut');
  const walletButton=document.getElementById('saveWallet');
  const shortcutSteps=document.getElementById('shortcutSteps');
  const shortcutLink=document.getElementById('shortcutLink');
  const shortcutText=document.getElementById('shortcutText');
  const isAppleMobile=/iPad|iPhone|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const isAndroid=/Android/i.test(navigator.userAgent);
  const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;

  let walletUrl;
  const appleNotice=document.getElementById('appleSaveNotice');
  const appleFallback=document.getElementById('appleSaveFallback');
  const copyShortcutStatus=document.getElementById('copyShortcutStatus');
  const manualShortcut=document.getElementById('manualShortcut');

  function showAppleSaveNotice(){
   if(saveDialog.open)saveDialog.close();
   const installed=isStandalone();
   const firstStep=document.getElementById('appleOpenMenu');
   document.getElementById('appleInstalled').hidden=!installed;
   document.getElementById('appleSaveSteps').hidden=installed;
   appleFallback.hidden=installed;
   appleFallback.open=false;
   manualShortcut.hidden=true;
   copyShortcutStatus.textContent='';
   if(!installed){
     const chrome=/CriOS\//.test(navigator.userAgent);
     firstStep.textContent=chrome
       ? 'Tap the square with the up arrow beside Chrome’s address bar.'
       : 'Tap the square with the up arrow in your browser. In Safari, look in the page menu.';
     try{prepareShortcut(shortcutUrl)}catch{
       firstStep.textContent='Copy the link below and open it in Safari, then tap the square with the up arrow.';
       appleFallback.open=true;
     }
   }
   if(!appleNotice.open)appleNotice.showModal();
  }
  appleNotice.addEventListener('click',event=>{
   if(event.target!==appleNotice)return;
   const bounds=appleNotice.getBoundingClientRect();
   if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)appleNotice.close();
  });
  window.addEventListener('pagehide',()=>{if(appleNotice.open)appleNotice.close()});

  function openSaveOptions(){
   const item = currentItem();
   const provider=isAppleMobile?'apple':isAndroid?'google':null;
   walletUrl=provider?item.wallet?.[provider]:null;
   if(isAppleMobile&&!walletUrl)walletUrl=item.applePass;
   document.getElementById('installTitle').textContent='Save '+item.name;
   shortcutButton.textContent=isAppleMobile||isAndroid?'Add '+shortcutName+' to Home Screen':'Save desktop shortcut';
   shortcutSteps.hidden=true;
   walletButton.hidden=!provider;
   if(provider){
     walletButton.textContent='Add to '+(isAppleMobile?'Apple':'Google')+' Wallet';
     walletButton.disabled=!walletUrl;
     if(!walletUrl){
       const status=document.createElement('small');
       status.textContent='Unavailable';
       walletButton.append(status);
     }
   }
   saveDialog.showModal();
  }
  walletButton.addEventListener('click',()=>{if(walletUrl)location.assign(walletUrl)});
  document.getElementById('copyShortcut').addEventListener('click',async()=>{
   const link=shortcutUrl.href;
   try{
     await navigator.clipboard.writeText(link);
     copyShortcutStatus.textContent='Link copied. Paste it into Safari’s address bar.';
   }catch{
     manualShortcut.value=link;
     manualShortcut.hidden=false;
     manualShortcut.focus();
     manualShortcut.select();
     copyShortcutStatus.textContent='Copy the selected link and paste it into Safari.';
   }
  });
  shortcutButton.addEventListener('click',()=>{
   if(isAppleMobile){showAppleSaveNotice();return}
   const installed=isStandalone();
   if(!installed)prepareShortcut(shortcutUrl);
   shortcutLink.href=shortcutUrl.href;
   shortcutLink.hidden=!installed;
   if(isAndroid){
     shortcutText.textContent=(installed?'Tap Open '+shortcutName+', then open the menu':'Open the menu')+', choose Add to Home screen or Install and create shortcut, then Create shortcut and Add.';
   }else if(/Win/.test(navigator.platform)||/Mac/.test(navigator.platform)){
     const mac=/Mac/.test(navigator.platform);
     const contents=mac
       ? '<?xml version="1.0"?><plist version="1.0"><dict><key>URL</key><string>'+shortcutUrl.href.replace(/&/g,'&amp;')+'</string></dict></plist>'
       : '[InternetShortcut]\r\nURL='+shortcutUrl.href+'\r\n';
     const link=document.createElement('a');
     const fileUrl=URL.createObjectURL(new Blob([contents],{type:'application/octet-stream'}));
     link.href=fileUrl;
     link.download=shortcutName+(mac?'.webloc':'.url');
     document.body.append(link);
     link.click();
     link.remove();
     setTimeout(()=>URL.revokeObjectURL(fileUrl),30000);
     shortcutText.textContent='Move the downloaded shortcut to your desktop to open '+shortcutName+'.';
   }else{
     shortcutText.textContent='In Chrome, open the menu, choose Cast, save, and share, then Create shortcut. You can also bookmark '+shortcutName+'.';
   }
   shortcutSteps.hidden=false;
  });

  return openSaveOptions;
}
