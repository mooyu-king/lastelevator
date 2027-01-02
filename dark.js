import {standard,target,crossingEnd,isOver,outcome,hiddenAt,revealed,beatMs,actor, band, closed, decode, drill, encode, isFake, newRide, ready, result, review, setup, signature, single, variant} from './dark-rules.js?v=f48dec504d94'
import {scene} from './dark-scene.js?v=f48dec504d94'

const $=id=>document.getElementById('dg-'+id)
const frame=document.getElementById('dark-game'),draw=scene($('view'))
const paths=JSON.parse(document.getElementById('config').textContent).paths
const symbol=k=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const button=(key,text,icon='arrow',primary=false)=>`<button class="btn${primary?' primary':''}" data-do="${key}">${symbol(icon)}${text}</button>`
const label=(id,name,ico)=>{
 const b=$(id)
 b.title=name;b.setAttribute('aria-label',name);b.innerHTML=symbol(ico)
}
const storage={
 get(name,defaultValue){
   try{return JSON.parse(localStorage.getItem('tsd1-'+name))??defaultValue}catch{return defaultValue}
 },
 set(name,value){
   try{localStorage.setItem('tsd1-'+name,JSON.stringify(value))}catch{}
 }
}
let guidedRide=false,firstMiss=-1
let recent=storage.get('patterns',[])
if(!Array.isArray(recent))recent=[]
recent=recent.filter(x=>x&&typeof x.gate==='string').slice(-20)
const pref={slow:false,quiet:true,clues:false,scares:true,still:matchMedia('(prefers-reduced-motion: reduce)').matches,...storage.get('prefs',{})}
let audio
// Short non-musical mechanical effects. No downloads or autoplay.
function effect(type){
 if(pref.quiet)return
 try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume()
   const length=({gate:.29,loss:.45,safe:.11,step:.18,breath:.78,strike:.95})[type]
   const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*length),audio.sampleRate)
   const samples=buffer.getChannelData(0)
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**2
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
   source.buffer=buffer
   filter.type='lowpass'
   filter.frequency.value={gate:1100,step:340,loss:155,safe:1800,breath:1800,strike:2600}[type]
   gain.gain.value=type==='step' ? .19 : .25
   if(type==='strike'||type==='breath'){
     const now=audio.currentTime,hit=type==='strike'
     filter.type=hit?'lowpass':'bandpass'
     filter.Q.value=hit?3:1.2
     filter.frequency.exponentialRampToValueAtTime(hit?92:480,now+length*.76)
     gain.gain.setValueAtTime(.001,now)
     gain.gain.linearRampToValueAtTime(hit ? .38 : .12,now+(hit ? .016 : .23))
     gain.gain.exponentialRampToValueAtTime(.001,now+length)
   }
   source.connect(filter).connect(gain).connect(audio.destination)
   source.start()
 }catch{pref.quiet=true;refreshControls()}
}
let s,ride=[],record=[],aboard=[],moves=[],origin='title',step=0,manual=false,playing=false,frozen=false
let progress=0,previous=0,raf=0,lastDraw=0,friend=null
let lastCard='title',fromPractice=false
let impactTimer,loading=false,assetsSettled=false
let travel=null
let lastScene=''
const impact=$('impact')
draw.ready.then(()=>{assetsSettled=true;if(loading&&lastCard==='loading'){live();if(document.hidden)openPause()}})
let challenge=decode(location.hash)
const title=$('title'),surface=$('run'),panel=$('panel'),shut=$('shut'),wait=$('wait')
const actName=t=>standard(s)?(t<0?'Before entry':t===0?'At the first crossing':'After '+t+' beat'+(t===1?'':'s')):t===-1?'One step out':t===0?'First crossing':'Step +'+t
function status(text){$('status').textContent=text}
function refreshControls(){
 label('mute',pref.quiet?'Turn sound on':'Mute sound',pref.quiet?'mute':'sound')
 label('expand',frame.classList.contains('expanded')?'Exit expanded view':'Expand game',frame.classList.contains('expanded')?'shrink':'full')
 $('mode').textContent=playing?(standard(s)?'Rescue lift':s.kind==='check'?'Checkpoint':s.kind==='power'?'Backup power':'Water line'):'Rescue lift'
 $('quit').hidden=playing||lastCard==='title'
 if(playing)label('quit','Pause or end ride','close')
 else label('quit','Exit to title','close')
 $('settings').hidden=$('help').hidden=!(playing||lastCard==='title')
 if(lastCard==='title'||lastCard==='settings')status(location.hash.startsWith('#ride=')&&!challenge?'Invalid challenge · Play a new ride':(pref.quiet?'Sound off':'Sound on')+' · '+(pref.scares?'Sudden faces':'No close-ups'))
}
function expand(on){
 frame.classList.toggle('expanded',on)
 let el=frame
 while(el.parentElement&&el!==document.body){
   for(const node of el.parentElement.children)if(el!==node){
     if(on&&!node.inert){node.inert=true;node.dataset.dgInert=''}
     if(!on&&node.hasAttribute('data-dg-inert')){node.inert=false;delete node.dataset.dgInert}
   }
   el=el.parentElement
 }
 refreshControls()
}
function stopClock(){
 cancelAnimationFrame(raf);previous=0
 clearTimeout(impactTimer)
 impact.hidden=true
 loading=false
}
function focusFirst(){
 const target=panel.querySelector('.primary')||panel.querySelector('button')
 target?.focus({preventScroll:true})
}
function card(key,heading,kicker,info,choices){
 stopClock()
 lastCard=key;playing=false
 surface.hidden=title.hidden=true;panel.hidden=false
 panel.innerHTML=`<div class="dg-paper"><div class="dg-signal">${kicker}</div><h2 id="dg-panel-title">${heading}</h2>${info}<div class="dg-actions">${choices}</div></div>`
 panel.scrollTop=0
 refreshControls();focusFirst()
}
function home(){
 stopClock()
 travel=null;$('doors').hidden=true
 frozen=playing=false;lastCard='title'
 expand(false);frame.classList.remove('active')
 surface.hidden=panel.hidden=true;title.hidden=false
 $('play').querySelector('span').textContent=challenge?'Take this stop':'Play now'
 refreshControls()
}
function startView(){
 frame.classList.add('active')
 if(matchMedia('(max-width:760px),(max-height:550px)').matches)expand(true)
 if(!frame.classList.contains('expanded'))frame.scrollIntoView({block:'center',behavior:'instant'})
}
function startRide(untimed=false){
 guidedRide=untimed===true
 startView()
 const seed=crypto.getRandomValues(new Uint32Array(1))[0]
 try{ride=newRide(seed,recent)}catch{
   card('error','Lift unavailable','Dispatch','<p>We could not prepare this ride. Try another route.</p>',button('ride','Try again','retry',true))
   return
 }
 record=[];aboard=[];friend=null;fromPractice=false;firstMiss=-1
 nextStop()
}
function nextStop(){
 const actual=setup(ride[record.length],aboard,recent)
 recent=[...recent,signature(actual)].slice(-20);storage.set('patterns',recent)
 begin(actual,'ride')
}
function begin(stop,where){
 s=stop;origin=where;manual=(where==='ride'&&guidedRide)||where==='drill'||where==='retry'||where==='variation'
 step=manual&&!standard(s)?-1:-s.lead
 moves=[];progress=0
 travel=origin==='ride'?moving(true):null
 if(origin!=='ride'||!record.length)startView()
 if(!assetsSettled){
   card('loading','Lift arriving','Stand by','<p>Lighting the corridor…</p>',button('home','Back to title','back'))
   loading=true
 }else live()
}
function live(){
 stopClock()
 lastScene=''
 frozen=false;playing=true;lastCard='live'
 title.hidden=panel.hidden=true;surface.hidden=false
 frame.classList.toggle('manual',manual)
 wait.hidden=!manual||!!travel;frame.focus({preventScroll:true})
 refreshControls()
 if(travel){
   $('doors').dataset.token=''
   travelDisplay()
   if(travel.opening)drawNow()
 }else{sync();drawNow()}
 raf=requestAnimationFrame(tick)
}
function openPause(){
 if(!playing)return
 frozen=true
 card('pause','Ride paused','Lift 07','<p>Nothing moves while you are away. Your gate position is saved.</p>',
  button('resume','Resume','play',true)+button('help','How to play','book')+button('settings','Settings','pace')+button('home','End ride','close'))
}
function settings(){
 if(playing)frozen=true
 const toggle=(key,txt,on)=>`<button class="btn" aria-pressed="${on}" data-do="${key}">${symbol(on?'check':'plus')}${txt} · ${on?'On':'Off'}</button>`
 card('settings','Settings','Controls','<p>Turn off sudden faces to skip the close-up on a breach. Text clues label reflections and warn you when a double gets close.</p>',
   toggle('sound','Sound',!pref.quiet)+toggle('slow','Slow pace',pref.slow)+toggle('still','Reduced motion',pref.still)+toggle('scares','Sudden faces',pref.scares)+toggle('clues','Text clues',pref.clues)+button('back','Done','check',true))
}
function help(){
 if(playing)frozen=true
 card('help','Rescue eight','How to play',`<div class="dg-guide">
 <p><b>Lift floors.</b> Let the count rise, then close before the pursuer gets in. Close leaves the floor, even if it looks empty. One breach ends the ride.</p>
 <p><b>Water line.</b> On backup power, two ripples expose a double.</p>
 <p><b>Checkpoint.</b> A wristband matching either inside stub is a double. Look for both numbers.</p>
 <p><b>Amber light.</b> Only here, one close blocks two steps and opens again. If a human follows a double, close a step early.</p></div>`,
 button('back',frozen?'Resume':'Back','back',true))
}
function practice(){
 startView()
 card('practice','Choose a drill','No timer',`<p>Try all eight stops with no timer or pick a drill. Wait moves one step. Close leaves a chase floor. On amber floors it blocks two steps.</p>`,
  button('study','Untimed ride','clock',true)+button('chase','Pursuit','users')+button('water','Watch the water','echo')+button('tickets','Check wristbands','ticket')+button('home','Back to title','back'))
}
function repeatDrill(kind){
 friend=null;fromPractice=true
 const bits=s&&s.kind===kind?(s.bits+1+Math.floor(Math.random()*3))%4:undefined
 begin(drill(kind,Math.random,bits),'drill')
}
function shared(){
 friend=challenge;fromPractice=false
 startView()
 const dry=friend.s.kind==='check'
 card('invited','Take the controls','One stop · Friend challenge',
  standard(friend.s)?'<p>Wait for real passengers to board, then close before a double crosses. Close leaves this floor.</p>':'<p>'+(dry?'A wristband already inside is a double. Compare both stubs.':'Look at the water. A reflection ahead of its owner means a double.')+' One tap shuts the gate for two steps. '+(single(friend.s)?'You have one charge.':'The switch recharges when the gate opens.')+'</p>',
  button('accept','Start challenge','play',true)+button('ride','New ride','retry'))
}
// Use the same pausable clock for the moving doors and the trip between
// stops. Inputs during travel are discarded, never buffered into the next stop.
function moving(opening){
 const next=ride[record.length]
 const r=record.at(-1)?.r
 const dest=opening?s.floor:next?.floor??1
 const kind=opening?s.kind:next?.kind
 const interlock=kind==='check'||kind==='power'
 const info=opening?'8 lives · Reach 1F':r.missed.length?r.missed.length+' left behind':
   r.saved.length?'+'+r.saved.length+' rescued':r.blocked.length?'Threat locked out':'Hall clear'
 return {opening,time:0,from:s.floor,dest,info,interlock,
   duration:opening?740:(interlock?2450:1880),
   instruction:!kind?'Arriving at the lobby':kind==='check'?'Match stubs · One two-step close':kind==='power'?'Watch the water · One two-step close':'Close leaves this floor'}
}
function travelDisplay(){
 const {time,duration,dest,opening,from,interlock,info,instruction}=travel
 const k=time/duration
 const cover=opening?clamp01((1-k)*1.7):clamp01(k*6)
 const floor=Math.round(from+(dest-from)*clamp01((k-.16)*1.7))
 const next=opening||k>.57
 const token=[floor,next].join('/')
 const doors=$('doors')
 doors.hidden=false
 doors.style.setProperty('--cover',pref.still?(cover>.5?1:0):cover)
 if(doors.dataset.token===token)return
 doors.dataset.token=token
 $('floor').textContent=floor+'F'
 $('notice').textContent=next?instruction:info
 $('notice').classList.toggle('amber',next&&interlock)
 $('count').innerHTML='<b>'+floor+'F</b> '+aboard.length+' / '+target+' safe'
 $('rule').className=''
 $('rule').textContent=opening?'Opening':'Descending'
 $('readings').hidden=$('stubs').hidden=true
 $('now').textContent=next?(interlock?'Backup power':dest===1?'Lobby':'Lift doors'):info
 $('next').textContent=next?instruction:'Going down to '+dest+'F'
 shut.setAttribute('aria-disabled','true')
 shut.querySelector('span').textContent=opening?'Opening':'Moving'
 status('Lift 07 · '+aboard.length+' of '+target+' aboard')
}
const clamp01=value=>Math.min(1,Math.max(0,value))
function transitFrame(delta){
 travel.time+=delta
 if(travel.time>=travel.duration){
   const opening=travel.opening
   travel=null
   $('doors').hidden=true
   if(opening){
     wait.hidden=!manual
     previous=0;lastScene=''
     sync();drawNow();raf=requestAnimationFrame(tick)
   }else if(isOver(record,ride.length))ending()
   else nextStop()
   return
 }
 travelDisplay()
 frame.style.setProperty('--clock',String(travel.time/travel.duration))
}
function normalCues(state,at){
 const visible=s.times.findIndex((v,i)=>v>=step&&!hiddenAt(s,step,i))
 const counting=step<crossingEnd(s)
 const boarded=state.saved.length
 const justIn=s.times.some((v,i)=>v===step-1&&state.saved.includes(i))
 const guided=manual||pref.clues||!draw.illustrated()||origin==='ride'&&!record.length
 const danger=guided&&visible>=0&&revealed(s,step,visible)
 const known=visible>=0
 const line=danger&&justIn?'Aboard! Close now':justIn?'Passenger aboard':danger?'Double at the lift':
   at>=0?'At the threshold':known?'Watch the hallway':'Check the far end'
 $('now').textContent=!counting&&boarded?'Everyone aboard':line
 $('next').textContent=danger?'Close before it gets in':!counting?'Press Close to leave':
  at>=0?(guided?'Wait for the count to rise':'Human or double?'):justIn?'Count updated · Check behind':known?'Let humans cross before closing':'Close leaves this floor'
 status(manual?'Wait one beat · Close leaves this floor':'Close or Space · One breach ends the ride')
}

function sync(){
 $('doors').hidden=true
 $('readings').hidden=false
 const lift=standard(s)
 const checkpoint=s.kind==='check',show=manual||step>=-s.lead+1
 const statusNow=result(s,moves,step-1)
 const nextIndex=s.times.findIndex(t=>t>=step)
 const at=s.times.indexOf(step)
 const isClosed=!lift&&closed(moves,step),charged=single(s)&&moves.length>0
 const available=ready(s,moves,step)
 $('count').innerHTML=origin==='ride'?'<b>'+s.floor+'F</b> '+(aboard.length+statusNow.saved.length)+' / '+target+' safe':manual?'Practice':'Challenge'
 $('rule').textContent=lift?'Close to leave':single(s)?(charged?'Spent':'One close. Two steps.'):'2-step gate'
 $('rule').className=single(s)?charged?'used':'lit':''
 $('stubs').hidden=!checkpoint
 if(checkpoint)$('stubs').innerHTML='Inside '+s.inside.map(id=>'<b>'+band(id)+'</b>').join('')
 $('readings').innerHTML=s.times.map((t,i)=>{
   const done=t<step,assist=manual||pref.clues||!draw.illustrated()
   if(!done&&hiddenAt(s,step,i))return '<span aria-hidden="true"></span>'
   const clue=lift?(revealed(s,step,i)?'Double':'') : !show?'Look down':isFake(s,i)?'Ahead':'In sync'
   const tag=done?(statusNow.saved.includes(i)?'Safe':statusNow.missed.includes(i)?'Missed':'Blocked'):checkpoint?band(s.crowd[i]):assist?clue:''
   const distance=done?'':lift?(t===step?'At gate':tag?'':'Approaching'):t===step?'At gate':(t-step)+(t-step===1?' step':' steps')
   return `<span class="${done?'dg-done':t===step?'dg-cross':''}" role="img" aria-label="Visitor ${i+1}, ${tag||clue}, ${distance}"><b>${i+1}</b>${tag}<small>${distance}</small></span>`
 }).join('')
 if(lift){
   shut.setAttribute('aria-disabled','false')
   shut.querySelector('span').textContent='Close'
   wait.disabled=step>=crossingEnd(s)
   normalCues(statusNow,at)
   return
 }
 wait.disabled=false
 const line=at>=0?'Visitor '+(at+1)+' at gate':nextIndex<0?'All clear':'Visitor '+(nextIndex+1)+' · '+(s.times[nextIndex]-step)+' step'+(s.times[nextIndex]-step===1?'':'s')+' out'
 $('now').textContent=line
 let hint=checkpoint?'A matching band is a double':show?'Two ripples mean a double.':'Watch the water below their feet.'
 if(isClosed)hint=moves.includes(step)?'Down for this step and next':'Opens next step'
 else if(charged)hint='Open · No charge left'
 else if(available){
   const inRange=s.times.flatMap((t,i)=>t===step||t===step+1?['#'+(i+1)]:[])
   hint=inRange.length?'Close now blocks '+inRange.join(' and '):'Nobody in reach this step'
 }
 $('next').textContent=hint
 shut.setAttribute('aria-disabled',String(!available))
 shut.querySelector('span').textContent=isClosed?'Closed':charged?'Spent':available?'Close':'Watch'
 status((manual?'Wait advances one step':single(s)?'One close only':'Tap Close or use Space')+' · '+(checkpoint?'Block matches':manual||pref.clues?'Ahead = double':'Look for two ripples'))
}
const nowProgress=()=>manual ? .45 : progress
function drawNow(){
 const key=[step,moves.length,pref.still,$('view').clientWidth,$('view').clientHeight].join('/')
 if(!(pref.still||manual||standard(s)&&step>=crossingEnd(s))||lastScene!==key){
   draw(s,step,nowProgress(),moves,pref.still,manual||step>=-s.lead+1)
   lastScene=key
 }
 frame.style.setProperty('--clock',String(manual||standard(s)&&step>=crossingEnd(s)?1:1-progress))
}
function advance(){
 if(standard(s)&&step>=crossingEnd(s))return
 const r=result(s,moves,step)
 if(r.complete){finishStop();return}
 if(s.times.includes(step))effect(r.saved.includes(s.times.indexOf(step))?'safe':'step')
 else effect('step')
 step++;progress=0;sync();drawNow()
 if(!manual&&s.kind!=='check'&&(standard(s)?s.times.some((t,i)=>isFake(s,i)&&t-step===2):step===1-s.lead&&s.bits))effect('breath')
}
function tick(time){
 if(!playing)return
 if(previous&&time-previous>600){openPause();return}
 // A long paint should never spend the player's whole reaction window.
 const delta=previous?Math.min(50,time-previous):0
 previous=time
 if(travel){
   const current=travel
   transitFrame(delta)
   if(playing&&travel===current)raf=requestAnimationFrame(tick)
   return
 }
 if(!manual&&(!standard(s)||step<crossingEnd(s))){
   const beat=beatMs(s,step,pref.slow)
   progress+=delta/beat
   if(progress>=1)advance()
 }
 if(!playing||travel)return
 if(time-lastDraw>=1000/60-1){drawNow();lastDraw=time}
 raf=requestAnimationFrame(tick)
}
function closeGate(){
 if(!playing||travel||!ready(s,moves,step))return
 moves.push(step);effect('gate')
 if(standard(s)){finishStop();return}
 sync();drawNow()
 if(manual)advance()
}

const movesText=m=>m.map(actName).join(', ')||'Kept open'
function finishStop(){
 stopClock()
 const r=review(s,moves)
 if(origin==='ride'){
   if(!r.perfect&&firstMiss===-1)firstMiss=record.length
   record.push({s,moves,r})
   aboard.push(...r.saved.map(i=>s.crowd[i]))
   if(r.breach<0){
     if(!standard(s))effect('gate')
     travel=moving(false)
     live()
     return
   }
 }
 const portrait=r.breach>=0&&pref.scares&&!manual&&draw.portrait(actor(s.crowd[r.breach]))
 if(portrait){
   playing=false;lastCard='impact'
   title.hidden=surface.hidden=panel.hidden=true
   impact.hidden=false
   const face=impact.firstElementChild
   face.style.backgroundImage='url("'+portrait.src+'")'
   face.style.backgroundPosition=portrait.col*100+'% '+portrait.row*100+'%'
   impact.classList.toggle('still',pref.still)
   refreshControls()
   status('Visitor '+(r.breach+1)+' got inside · Tap to skip')
   impact.focus({preventScroll:true})
   effect('strike')
   impactTimer=setTimeout(afterImpact,1260)
   return
 }
 effect(r.perfect?'safe':'loss')
 afterImpact()
}
function afterImpact(){
 if(origin==='ride')ending()
 else showResult()
}
impact.onclick=()=>{if(lastCard==='impact')afterImpact()}
function timeline(){
 if(standard(s))return '<p>Your timing · '+(moves.length?movesText(moves):'Too late')+' · '+review(s,moves).saved.length+' boarded</p>'
 return '<div class="dg-timeline" aria-label="Gate review">'+Array.from({length:s.times.at(-1)+2},(_,i)=>{
   const t=i-1,person=s.times.indexOf(t),behind=rSkipped(t)
   return '<span class="'+(behind?'skipped':closed(moves,t)?'down':'up')+'">'+
     '<small>'+(t<0?'Early':t===0?'First':'+'+t)+'</small><b>'+(behind?'—':person<0?'·':isFake(s,person)?'Fake':'Real')+'</b>'+
     '<small>'+(behind?'—':closed(moves,t)?'Shut':'Open')+'</small></span>'
 }).join('')+'</div>'
 function rSkipped(t){
   const fail=result(s,moves).breach
   return fail>=0&&t>s.times[fail]
 }
}
function showResult(full=false){
 const r=review(s,moves)
 const replay=origin==='retry'||origin==='variation'
 const heading=r.perfect?'Perfect stop':r.breach>=0?'Breach':'Left behind'
 const mode=origin==='ride'?'Stop '+record.length+' / '+ride.length:origin==='friend'?'Friend challenge':origin==='variation'?'Changed stub':origin==='archive'?'Ride record · '+s.floor+'F':replay?'Replay · Practice':'Practice'
 const compared=origin==='friend'?'<p>Friend: '+movesText(friend.moves)+' · You: '+movesText(moves)+'</p>':''
 const stubs=origin==='ride'&&r.saved.length?'<div class="dg-boarded">Boarded '+r.saved.map(i=>'<b>'+band(s.crowd[i])+'</b>').join('')+'</div>':''
 const feedback='<p>'+r.message+'</p>'+compared+stubs
 const insight=r.turn===null?'Clean run':'Turning point: '+actName(r.turn)
 const recap='<p><strong>'+insight+'</strong> · You: '+movesText(moves)+'<br>Perfect route: '+movesText(r.tip)+'</p>'
 const next=fromPractice?button('more','Next drill','next',true):friend?button('ride','New ride','play',true):
   button('ending','Ride report','back',true)
 const extra=s.kind==='check'&&(origin==='friend'||origin==='drill')?button('variant','Change one stub','ticket'):''
 const options=button('retry','Retry stop','retry')+button('copy','Copy challenge','share')+extra
 card('result',heading,mode,feedback+(full||!r.perfect?timeline():'')+(full?recap:''),
    next+button(full?'summary':'review',full?'Summary':'Review',full?'back':'eye')+options+(fromPractice?button('ride','New ride','play'):''))
 status(r.saved.length+' rescued · '+r.blocked.length+' blocked'+(origin==='retry'&&!fromPractice?' · First result kept':''))
}
function ending(){
 const name=outcome(record,aboard.length),fatal=name==='Breach'
 const quote=fatal?record.at(-1).r.message:!aboard.length?'The lift reaches the lobby empty. Go back for the eight survivors.':
   name==='Daybreak'?'“You waited for me. All eight of us made it out.”':'“I can still hear them calling upstairs.”'
 const stops=record.map(({s,r},i)=>'<button class="btn'+(r.breach>=0?' breach':'')+'" aria-label="Review floor '+s.floor+'" data-do="stop-'+i+'">'+symbol(r.perfect?'check':r.breach>=0?'close':'eye')+s.floor+'F</button>').join('')
 card('ending',name,fatal?'Ride over · '+record.at(-1).s.floor+'F':'Lobby · 1F',
   '<p><strong>'+aboard.length+' / '+target+(fatal?' aboard at breach':' rescued')+'</strong> · '+quote+'</p><p>Review a floor</p><div class="dg-actions dg-log">'+stops+'</div>',
   button(guidedRide?'study':'ride',guidedRide?'Untimed ride':'New ride','retry',true)+(firstMiss>=0?button('fix','Retry '+record[firstMiss].s.floor+'F','eye'):button('last','Retry last floor','eye'))+button('copylast','Copy last stop','share')+button('home','Title','back'))
 status(firstMiss>=0?'Retry your first mistake · Score kept':'First results kept · Replays are practice')
}
async function copyChallenge(btn,item={s,moves}){
 const u=new URL(location.pathname,location.origin)
 u.hash=encode(item.s,item.moves)
 try{
   await navigator.clipboard.writeText(u.href)
   btn.innerHTML=symbol('check')+'Copied'
   status('Challenge copied · Their result comes first')
 }catch{
   if(!btn.isConnected)return
   const input=document.createElement('input')
   input.readOnly=true;input.value=u.href;input.setAttribute('aria-label','Challenge link')
   btn.replaceWith(input);input.focus();input.select()
   status('Copy the selected challenge link')
 }
}
function setPref(k){
 pref[k]=!pref[k];storage.set('prefs',pref);refreshControls()
 if(k==='quiet'&&!pref.quiet)effect('safe')
 if(lastCard==='settings'){
   settings()
   panel.querySelector('[data-do="'+(k==='quiet'?'sound':k)+'"]').focus({preventScroll:true})
 }
}
function leave(){
 home()
 $('play').focus({preventScroll:true})
 frame.scrollIntoView({block:'center',behavior:'instant'})
}
const actions={
 study:()=>startRide(true),fix:()=>begin(record[firstMiss].s,'retry'),
 last:()=>begin(record.at(-1).s,'retry'),copylast:b=>copyChallenge(b,record.at(-1)),
 chase:()=>repeatDrill('lift'),ride:startRide,accept:()=>begin(friend.s,'friend'),practice,home:leave,
 tickets:()=>repeatDrill('check'),water:()=>repeatDrill('power'),more:()=>repeatDrill(s.kind),
 resume:live,help,settings,back:()=>frozen?live():leave(),
 sound:()=>setPref('quiet'),still:()=>setPref('still'),slow:()=>setPref('slow'),
 clues:()=>setPref('clues'),scares:()=>setPref('scares'),
 retry:()=>begin(s,'retry'),variant:()=>begin(variant(s),'variation'),
 review:()=>showResult(true),summary:()=>showResult(),copy:copyChallenge,ending
}
panel.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]')
 if(!b)return
 const name=b.dataset.do
 if(name.startsWith('stop-')){
   const i=Number(name.slice(5))
   s=record[i].s
   moves=record[i].moves
   origin='archive'
   showResult(true)
 }else actions[name]?.(b)
})
$('play').onclick=()=>challenge?shared():startRide()
window.addEventListener('hashchange',()=>{
 const incoming=decode(location.hash)
 if(challenge||incoming||location.hash.startsWith('#ride=')){
   challenge=incoming
   if(lastCard==='title')home()
   else if(incoming)openPause()
 }
})
$('practice').onclick=practice
$('settings').onclick=settings
$('help').onclick=help
$('quit').onclick=()=>playing?openPause():leave()
$('pause').onclick=openPause
$('mute').onclick=actions.sound
$('expand').onclick=()=>{
 expand(!frame.classList.contains('expanded'))
 if(!frame.classList.contains('expanded'))frame.scrollIntoView({block:'center',behavior:'instant'})
 if(playing)frame.focus({preventScroll:true})
}
shut.onclick=closeGate
wait.onclick=()=>{if(playing&&manual&&!travel)advance()}
for(const b of document.querySelectorAll('[data-practice]'))b.onclick=()=>repeatDrill(b.dataset.practice)
frame.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.code==='Escape'){
   if(lastCard==='impact')afterImpact()
   else if(playing)openPause()
   else if(frozen)live()
   else if(lastCard!=='title')leave()
   else expand(false)
   return
 }
 if(e.repeat&&['Space','Enter'].includes(e.code)){e.preventDefault();return}
 if(!playing)return
 if(e.code==='Space'&&(e.target===frame||e.target===shut)){
   e.preventDefault();closeGate()
 }
 if(e.code==='KeyW'&&manual&&!travel&&!wait.disabled&&!e.repeat){e.preventDefault();advance()}
 if(e.code==='KeyP')openPause()
})
window.addEventListener('blur',openPause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)openPause()})
matchMedia('(orientation: portrait)').addEventListener('change',openPause)
new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)openPause()}).observe(frame)
home()
