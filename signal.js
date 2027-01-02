import {modes,shapes,makeRoute,judge,totals,target,stops} from './signal-rules.js?v=f48dec504d94'

const $=id=>document.getElementById('ns-'+id)
const area=$('game'),hud=$('hud'),view=$('view'),controls=$('controls'),notice=$('status')
const label=area.getAttribute('aria-label'),startHud=hud.innerHTML
const {paths}=JSON.parse(document.getElementById('config').textContent)
const icon=k=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const button=(action,name,k,cls='')=>'<button class="btn '+cls+'" data-ns="'+action+'">'+icon(k)+name+'</button>'
const stamps=['M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18','M12 2 22 21H2Z','m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z','M12 2 22 12 12 22 2 12Z','M3 3h18v18H3Z']
const code=(row,bad=-1)=>'<div class="ns-code" role="img" aria-label="'+row.map(n=>shapes[n]).join(', ')+'">'+row.map((n,i)=>'<svg class="'+(bad===i?'ns-wrong':'')+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+stamps[n]+'"/></svg>').join('')+'</div>'
const labels=(stop,bad=-1)=>'<div class="ns-radio"><span>'+icon('radio')+' Radio</span>'+code(stop.radio)+'</div><div class="ns-pass"><span>'+icon('ticket')+' Pass</span>'+code(stop.pass,bad)+'</div>'
const modePicker=$('modes'),start=$('start'),title=$('title')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let mode='normal',state='home',route=[],log=[],errors=[],practice=false,index=0,retried=0
let remaining=0,duration=0,previous=0,raf=0,deadline=0
const stop=()=>route[index]
const key=()=>'lastelevator.signal.best.'+mode
function best(){
  try{
    const n=Number(localStorage.getItem(key()))
    return Number.isInteger(n)&&n>0&&n<=target?n:0
  }catch{return 0}
}
function describeMode(){
  const chosen=modes[mode],record=best()
  notice.textContent=(chosen.seconds?chosen.seconds+'s per call':'No timer')+' · '+chosen.hearts+(chosen.hearts===1?' heart':' hearts')+(record?' · Best '+record+'/15':'')
}
function focus(el){el?.focus({preventScroll:true})}
function stopClock(){cancelAnimationFrame(raf);raf=previous=0}
function stateTo(next){
  stopClock()
  state=area.dataset.state=next
  if(next!=='call'){area.setAttribute('aria-label',label);$('timer').textContent=''}
  title.hidden=modePicker.hidden=next!=='home'
  view.hidden=controls.hidden=next==='home'
  $('pause').disabled=next!=='call'&&next!=='pause'
  $('pause').innerHTML=icon(next==='pause'?'play':'pause')
  $('pause').title=next==='pause'?'Resume shift':'Pause shift'
  $('pause').setAttribute('aria-label',$('pause').title)
  $('exit').hidden=next==='home'||next==='call'||next==='pause'
}
function enlarge(on){
  area.classList.toggle('ns-large',on)
  document.documentElement.classList.toggle('ns-lock',on)
  for(const el of document.querySelectorAll('header,footer,.skip,.game-heading,.game-page aside,.game-page .reading,.stamp,.ns-route'))el.inert=on
  $('expand').innerHTML=icon(on?'shrink':'full')
  $('expand').title=on?'Restore game size':'Maximize game'
  $('expand').setAttribute('aria-label',$('expand').title)
  $('expand').setAttribute('aria-pressed',String(on))
  if(!on)area.scrollIntoView({block:'center',behavior:'instant'})
}
function home(){
  stateTo('home')
  if(area.classList.contains('ns-large'))enlarge(false)
  hud.innerHTML=startHud
  describeMode();focus(start)
}
function begin(review=false){
  practice=review
  if(!practice){route=makeRoute(mode);log=[];errors=[]}
  else {route=errors.slice();retried=0}
  index=0
  if(matchMedia('(max-height:530px)').matches)enlarge(true)
  else area.scrollIntoView({block:'center',behavior:'instant'})
  present()
}
function progress(){
  const r=totals(mode,log)
  hud.innerHTML=practice?'Review '+(index+1)+' / '+route.length+' · '+stop().floor+'F':
    '<strong>'+(r.end&&r.hearts?1:stop().floor)+'F</strong><span>'+icon('users')+r.saved+'/15</span><span class="ns-life">'+icon('heart')+r.hearts+'</span><span class="ns-index">'+(index+1)+' / '+stops+'</span>'
}
function scene(s){
  return '<div class="ns-hall ns-hall-'+s.hall+'" aria-hidden="true"><div class="ns-figure ns-person-'+s.actor+'"></div><i></i><i></i></div>'
}
function present(resume=false){
  stateTo('call')
  const s=stop()
  progress()
  if(!resume){
    duration=practice||s.tutorial?0:modes[mode].seconds*1000
    remaining=duration
  }
  view.innerHTML=scene(s)+'<div class="ns-direction">'+icon(s.mirror?'back':'arrow')+(s.mirror?'Mirror · read radio backwards':'Read both left to right')+'</div>'+
    labels(s)+'<div class="ns-meter"><div></div></div>'
  controls.innerHTML=button('admit','Let in','users','safe')+button('seal','Close','door','primary')
  const instruction='Same order? Let in. Different? Close.'
  notice.textContent=s.tutorial&&!practice?(index===0?'Same order. Let this passenger in.':'One stamp changed. Close the door.'):s.mirror?'Reverse the radio only. Admit a match.':instruction
  area.setAttribute('aria-label',label+'. '+(s.mirror?'Read radio backwards. ':'Read left to right. ')+'Radio '+s.radio.map(v=>shapes[v]).join(', ')+'. Pass '+s.pass.map(v=>shapes[v]).join(', ')+'.')
  focus(area)
  renderTime()
  if(duration)raf=requestAnimationFrame(clock)
}
function renderTime(){
  const ratio=duration?remaining/duration:.72
  view.style.setProperty('--left',String(duration?ratio:1))
  view.classList.toggle('ns-urgent',duration>0&&remaining<=2000)
  const figure=view.querySelector('.ns-figure')
  if(figure&&!reduced.matches){
    figure.style.height=(45+(1-ratio)*42)+'%'
    figure.style.backgroundPositionY=(!duration?0:[0,200/3,0,200/3][Math.floor((duration-remaining)/340)%4])+'%'
  }
  $('timer').textContent=duration?Math.ceil(remaining/1000)+'s':'Untimed'
}
function clock(t){
  if(state!=='call')return
  if(previous&&t-previous>650){pause();return}
  if(previous)remaining=Math.max(0,remaining-(t-previous))
  previous=t
  renderTime()
  if(!remaining)decide('timeout')
  else raf=requestAnimationFrame(clock)
}
function pause(){
  if(state!=='call')return
  stateTo('pause')
  view.innerHTML='<div class="ns-summary"><h2>Shift paused</h2><p>Read the radio in the direction shown. Read the pass from left to right. Let in an exact match.</p></div>'
  controls.innerHTML=button('resume','Resume','play','primary')+button('home','End shift','close')
  notice.textContent='Your time is saved.'
  focus(controls.firstElementChild)
}
function decide(choice){
  if(state!=='call')return
  stateTo('feedback')
  const s=stop(),call=judge(s,choice)
  if(practice)retried+=Number(call.right)
  else {
    log.push({stop:s,call})
    if(!call.right)errors.push(s)
  }
  progress()
  const last=practice?index+1===route.length:totals(mode,log).end
  view.innerHTML=scene(s)+'<div class="ns-feedback '+(call.right?'ns-good':'ns-bad')+'"><h2>'+call.headline+'</h2><p>'+call.evidence+' '+call.result+'</p></div>'
  if(call.wrong!==-1)view.querySelector('.ns-figure').classList.add('ns-revealed')
  if(choice!=='admit')view.querySelector('.ns-hall').classList.add('ns-sealed')
  else if(call.breach)view.querySelector('.ns-hall').classList.add('ns-breach')
  notice.textContent=practice?'Practice only · Original score kept':call.right?'Good call':s.mirror?'Read the radio from the right.':'Compare stamps from the left.'
  controls.innerHTML=button('evidence','Compare','eye')+button(last?'end':'next',last?'Report':'Next stop',last?'book':'next','primary')
  deadline=performance.now()+240
  focus(controls.lastElementChild)
}
function evidence(){
  stateTo('evidence')
  const s=stop(),call=judge(s,'seal')
  view.innerHTML='<div class="ns-direction">'+(s.mirror?'Read radio right to left':'Read both left to right')+'</div>'+labels(s,call.wrong)
  notice.textContent=call.evidence
  controls.firstElementChild.remove()
  focus(controls.lastElementChild)
}
function report(){
  stateTo('report')
  const r=totals(mode,log)
  if(!practice&&r.hearts&&r.saved>best()){
    try{localStorage.setItem(key(),String(r.saved))}catch{}
  }
  const stats=practice?retried+' of '+route.length+' corrected. Your original score is unchanged.':
    r.saved+' / 15 '+(r.hearts?'rescued':'aboard at breach')+' · '+r.missed+' missed · '+r.breaches+(r.breaches===1?' breach':' breaches')
  const rank=best()
  view.innerHTML='<div class="ns-summary"><span>'+modes[mode].name+' · '+(practice?'Review':r.hearts?'1F lobby':'Shift ended')+'</span><h2>'+(practice?'Retry report':r.title)+'</h2><p>'+stats+'</p></div>'
  controls.innerHTML=(errors.length?button('retry','Retry errors','retry'):'')+button('again','New shift','play','primary')
  notice.textContent=r.right+' / '+log.length+' correct'+(rank?' · Best rescue '+rank+'/15':'')
  focus(controls.lastElementChild)
}
const actions={home,admit:()=>decide('admit'),seal:()=>decide('seal'),evidence,next:()=>{index++;present()},end:report,retry:()=>begin(true),again:()=>begin(),resume:()=>present(true)}
controls.addEventListener('click',event=>{
  const el=event.target.closest('[data-ns]')
  if(!el||!controls.contains(el))return
  if(state==='feedback'&&performance.now()<deadline&&el.dataset.ns!=='evidence')return
  actions[el.dataset.ns]?.()
})
modePicker.onchange=()=>{mode=modePicker.querySelector(':checked').value;describeMode()}
start.disabled=false
start.onclick=()=>begin()
$('pause').onclick=()=>state==='pause'?present(true):pause()
$('exit').onclick=home
$('expand').onclick=()=>enlarge(!area.classList.contains('ns-large'))
area.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return
  if(e.repeat&&['Enter','Space','KeyP','KeyA','KeyD','Escape'].includes(e.code)){e.preventDefault();return}
  if(e.code==='Escape'||e.code==='KeyP'){
    e.preventDefault()
    if(state==='call')pause()
    else if(state==='pause')present(true)
    else if(area.classList.contains('ns-large'))enlarge(false)
    else if(e.code==='Escape'&&state!=='home')home()
  }else if(state==='call'&&(e.code==='KeyA'||e.code==='KeyD')){
    e.preventDefault();decide(e.code==='KeyA'?'admit':'seal')
  }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('blur',pause)
new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)pause()}).observe(area)
window.addEventListener('pageshow',()=>{if(state==='home')modePicker.onchange()})
modePicker.onchange()
