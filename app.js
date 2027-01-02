'use strict'
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)]
const {domain,paths,game,oldLinks}=JSON.parse($('#config').textContent)
const icon=k=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}" ${k==='play'?'fill="currentColor"':''}/></svg>`
const track=(name,props={})=>{
 if(location.hostname!==domain)return
 window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)}
 window.plausible(name,{props})
}
const nav=$('#nav'),menu=$('#menu'),more=$('#moreGames')
const setMenu=open=>{
 if(!open)more.open=false
 nav.classList.toggle('open',open)
 menu.setAttribute('aria-expanded',String(open))
 menu.setAttribute('aria-label',menu.title=open?'Close navigation':'Open navigation')
 menu.innerHTML=icon(open?'close':'menu')
}
setMenu(false)
menu.setAttribute('aria-controls','nav')
menu.onclick=e=>{
 const open=!nav.classList.contains('open')
 setMenu(open)
 if(open&&!e.detail)more.querySelector('summary').focus()
}
document.addEventListener('click',e=>{
 const path=e.composedPath()
 if(!path.includes(more)||e.target.closest('a'))more.open=false
 if(nav.classList.contains('open')&&!path.includes(menu)&&(!path.includes(nav)||e.target.closest('a')))setMenu(false)
})
nav.addEventListener('focusout',e=>{
 if(!e.relatedTarget)return
 if(!more.contains(e.relatedTarget))more.open=false
 if(!nav.contains(e.relatedTarget)&&e.relatedTarget!==menu)setMenu(false)
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return
 if(more.open){more.open=false;more.querySelector('summary').focus()}
 else if(nav.classList.contains('open')){setMenu(false);menu.focus()}
})
for(const dialog of all('dialog')){
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
 })
}
const box=$('#installBox')
let promptEvent,installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
if(installed){
 track('PWA Page View')
 try{if(!sessionStorage.getItem('session')){track('PWA Session');sessionStorage.setItem('session','1')}}catch{}
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;track('PWA Install Available')})
window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;track('PWA Installed');box.close()})
const nativeInstall=document.createElement('button')
nativeInstall.className='btn primary'
nativeInstall.innerHTML=icon('download')+'Install now'
$('#copy').before(nativeInstall)
nativeInstall.onclick=async()=>{
 if(promptEvent&&!installed){
  const pending=promptEvent;promptEvent=null
  nativeInstall.hidden=true
  try{await pending.prompt();const {outcome}=await pending.userChoice;track('PWA Install Result',{outcome});if(outcome==='accepted')box.close()}catch{track('PWA Install Result',{outcome:'unavailable'})}
 }
}
$('#install').onclick=()=>{
 track('PWA Install Click')
 nativeInstall.hidden=installed||!promptEvent
 $('#notice').textContent=''
 $('#installTitle').textContent=installed?'Guide installed':'Install the guide'
 $('#instructions').textContent=installed?'Open The Last Elevator from your app list to return.':/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'Open this page in Safari. Tap Share, then Add to Home Screen.':'Open your browser menu and choose Install app or Add to Home screen if available. You can also bookmark this page with Ctrl+D or ⌘D.'
 box.showModal()
 track('PWA Install Help')
}
$('#dismiss').onclick=()=>box.close()
$('#copy').onclick=async()=>{
 const url='https://'+domain+'/'
 try{await navigator.clipboard.writeText(url);$('#notice').textContent='Site link copied';track('PWA Link Copied')}catch{$('#notice').textContent='Select and copy '+url}
}
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>track('PWA Service Worker Error'))
const ticker=$('.news')
if(ticker){
 const toggle=$('#news-pause')
 toggle.onclick=()=>{
   const paused=ticker.classList.toggle('is-paused')
   toggle.setAttribute('aria-pressed',String(paused))
   toggle.setAttribute('aria-label',toggle.title=paused?'Resume updates':'Pause updates')
   toggle.innerHTML=icon(paused?'play':'pause')
 }
 // The clipped marquee must not leave a keyboard user on an invisible link.
 const strip=$('.news-view'),track=$('.news-track')
 strip.addEventListener('focusin',e=>{
   if(!e.target.matches(':focus-visible'))return
   const motion=track.getAnimations()[0]
   if(!motion)return
   const group=track.firstElementChild
   const offset=e.target.getBoundingClientRect().left-group.getBoundingClientRect().left
   motion.currentTime=4000+96000*offset/group.offsetWidth
   strip.scrollLeft=0
 })
 strip.addEventListener('focusout',()=>{strip.scrollLeft=0})
}
if(oldLinks){
 const followBookmark=()=>{
  const key=location.hash.slice(1)
  if(Object.hasOwn(oldLinks,key))location.replace(oldLinks[key])
 }
 followBookmark()
 window.addEventListener('hashchange',followBookmark)
}
if(game&&!game.frame)$('#launch').onclick=()=>track('Original Link')
if(game?.frame){
 const player=$('#player'),screen=$('#screen'),curtain=$('#curtain'),launch=$('#launch')
 const reload=$('#reload'),closeGame=$('#quit'),expand=$('#fullscreen'),status=$('#loading')
 const ready=status.textContent
 let timer,frame
 function active(playing){
  for(const b of [reload,closeGame,expand])b.hidden=!playing
  curtain.hidden=playing
 }
 function wide(on){
  player.classList.toggle('wide',on)
  // Keep keyboard and assistive navigation inside the maximized player.
  for(const node of all('header, footer, .skip, .game-heading, .game-page aside, .game-page .reading'))node.inert=on
  expand.setAttribute('aria-pressed',String(on))
  expand.setAttribute('aria-label',expand.title=on?'Restore player size':'Full screen or maximize')
  expand.innerHTML=on?'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/></svg>':icon('full')
  if(!on&&document.fullscreenElement===player)document.exitFullscreen().catch(()=>{})
 }
 function remove(){
  clearTimeout(timer)
  frame?.remove()
  frame=null
 }
 function quit(focus=true){
  remove()
  wide(false)
  active(false)
  status.textContent=ready
  if(focus)launch.focus({preventScroll:true})
 }
 function start(){
  remove()
  if(!navigator.onLine){
   quit()
   status.textContent='Offline. Reconnect and press Play to retry.'
   return
  }
  active(true)
  status.textContent='Loading '+game.name+'…'
  const next=document.createElement('iframe')
  frame=next
  next.title=game.name+' game'
  next.allow='fullscreen; autoplay; gamepad'
  next.allowFullscreen=true
  next.referrerPolicy='strict-origin-when-cross-origin'
  next.src=game.frame
  next.onload=()=>{
   if(next!==frame)return
   clearTimeout(timer)
   status.textContent=game.hash==='saigon'?'Click inside to use the keyboard.':'Tap CLOSE or press Space.'
  }
  timer=setTimeout(()=>{if(next===frame)status.textContent='Still waiting? Retry or use the source arrow.'},12000)
  screen.append(next)
  next.focus({preventScroll:true})
 }
 quit(false)
 launch.onclick=()=>{
  if(game.hash==='tower'&&matchMedia('(max-width:700px), (max-height:540px) and (orientation:landscape)').matches)wide(true)
  start()
  if(frame){
   if(!player.classList.contains('wide'))player.scrollIntoView({block:'nearest',behavior:'instant'})
   track('Player Open',{game:game.name})
  }
 }
 closeGame.onclick=()=>quit()
 reload.onclick=start
 expand.onclick=async()=>{
  if(player.classList.contains('wide'))return wide(false)
  wide(true)
  try{await player.requestFullscreen()}catch{if(frame)status.textContent='Maximized in this window.'}
 }
 document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)wide(false)})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&player.classList.contains('wide'))wide(false)
 })
 window.addEventListener('pagehide',()=>quit(false))
}
function group(id,change){
 const buttons=all('#'+id+' button')
 buttons.forEach((b,i)=>b.onclick=()=>{buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));change(i)})
 if(buttons.length)change(0)
}
group('tips',i=>all('[data-tip]').forEach((s,j)=>s.hidden=i!==j))
if($('#onboard')){
 const meter=$('#onboard')
 let arrived=false
 function recount(){
  const n=meter.valueAsNumber
  $('#count').textContent=n+' / 15'
  $('#calculation').textContent=arrived
   ?n===15?'15 rescued. Everyone made it to the lobby.':n+' rescued. You finished '+(15-n)+' short of a full car.'
   :'0 rescued. '+n+' aboard when the ride ended. '+(15-n)+' never boarded.'
 }
 meter.oninput=recount
 group('outcome',i=>{arrived=i===1;recount()})
}
group('clues',i=>all('[data-group]').forEach(s=>s.hidden=!!i&&Number(s.dataset.group)!==i))
group('shifts',i=>all('[data-shift]').forEach((s,j)=>s.hidden=i!==j))
if($('#clear')){
 const checks=all('.checks input')
 const review=()=>{$('output').textContent=checks.filter(c=>c.checked).length+' / '+checks.length}
 checks.forEach(c=>c.onchange=review)
 $('#clear').onclick=()=>{checks.forEach(c=>c.checked=false);review()}
 review()
}
if($('#log')){
 const items=all('#log details').map(d=>[d.querySelector('input'),d.querySelector('textarea')])
 const key='saigon-journal-v1'
 function tally(){$('#total').textContent=items.filter(([c])=>c.checked).length+' / 5 recorded'}
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'[]')
  items.forEach(([c,t],i)=>{c.checked=saved[i]?.[0]===true;t.value=typeof saved[i]?.[1]==='string'?saved[i][1]:''})
  tally()
 }catch{$('#saveState').textContent='Local notes unavailable'}
 $('#log').oninput=()=>{
  tally()
  try{localStorage.setItem(key,JSON.stringify(items.map(([c,t])=>[c.checked,t.value])));$('#saveState').textContent='Saved on this device'}
  catch{$('#saveState').textContent='Unable to save. Copy your notes.'}
 }
}
if($('#quiz')){
 const card=$('#quiz'),scenes=all('[data-human]'),result=$('#result'),calls=$('#calls'),next=$('#next'),title=$('#caseTitle'),msg=$('#decision'),score=$('#score')
 const hint=msg.textContent,keys=$('#keys')
 let list=scenes,position=0,missed=[]
 function show(focus=true){
  title.className=''
  title.textContent=list[position].dataset.name
  msg.textContent=hint
  $('#counter').textContent=[position+1,list.length].map(n=>String(n).padStart(2,'0')).join(' / ')
  scenes.forEach(s=>s.hidden=s!==list[position])
  calls.hidden=keys.hidden=false
  result.hidden=next.hidden=true
  if(focus){calls.firstElementChild.focus({preventScroll:true});card.scrollIntoView({block:'nearest'})}
 }
 function decide(value){
  if(calls.hidden)return
  const scene=list[position],good=value===scene.dataset.human
  if(!good)missed.push(scene)
  calls.hidden=true
  title.textContent=(good?'Correct':'Missed')+' · '+(scene.dataset.human==='true'?'Human':'Monster')
  title.className=good?'good':'bad'
  msg.textContent=scene.dataset.explain
  score.textContent=(position+1-missed.length)+' correct'
  next.hidden=false
  next.lastElementChild.textContent=position+1===list.length?'See score':'Next scene'
  next.focus({preventScroll:true})
  next.scrollIntoView({block:'nearest'})
 }
 all('[data-call]').forEach(b=>b.onclick=()=>decide(b.dataset.call))
 next.onclick=()=>{
  if(++position<list.length)return show()
  result.hidden=false
  keys.hidden=next.hidden=true
  $('#retry').hidden=!missed.length
  title.textContent=(list.length-missed.length)+' / '+list.length+' correct'
  title.className=''
  msg.textContent=missed.length?'Review your missed calls or try all six in a different order.':'All clear. Try a shuffled round or take your skills to the elevator.'
  $('#counter').textContent='Complete'
  $(missed.length?'#retry':'#again').focus({preventScroll:true})
  result.scrollIntoView({block:'nearest'})
 }
 function restart(set,focus=true){
  list=[...set]
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
  if(list.length>1&&list[0]===lastFirst)list.push(list.shift())
  lastFirst=list[0]
  score.textContent='0 correct';position=0;missed=[];show(focus)
 }
 let lastFirst
 restart(scenes,false)
 $('#again').onclick=()=>restart(scenes)
 $('#retry').onclick=()=>restart(missed)
 document.addEventListener('keydown',e=>{
  const r=card.getBoundingClientRect()
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||r.bottom<120||r.top>innerHeight-130||$('dialog[open]')||nav.classList.contains('open'))return
  if(['1','2'].includes(e.key))decide(String(e.key==='1'))
 })
}
