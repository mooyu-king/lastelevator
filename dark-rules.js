// Each time is a footfall relative to the lead passenger. The first legal
// shutter press is -1. Two closed beats include the one the player taps.
export const leads = [[],[0,1],[0,2],[0,3],[0,4],[0,1,3],[0,1,4],[0,2,3],[0,2,4],[0,3,4]]
export const bands = [17,42,63,28,35,54,86,91,52,76,23,58,34,82,47,65,84,25,67,94]
export const shapes = ['●','■','▲','◆']
export const band = i => shapes[i%4]+' '+bands[i]
const end = s => s.times.at(-1)
const mask = (s,i) => !!(s.bits & (1<<i))
export const single = s => s.kind==='check'||s.kind==='power'
export const isFake = (s,i) => s.kind==='check' ? s.inside.includes(s.crowd[i]) : mask(s,i)
export const closed = (moves,t) => moves.includes(t)||moves.includes(t-1)
export const ready = (s,moves,t) => standard(s)?!moves.length&&t>=-s.lead&&t<=crossingEnd(s):t>=-1 && t<=end(s) && !closed(moves,t) && (!single(s)||!moves.length)
export const standard=s=>s.kind==='lift'
export const target=8
export const topFloor=17
export const crossingEnd=s=>s.times.length?end(s)+1:0
const people=s=>s.times.filter((_,i)=>!isFake(s,i)).length

// A normal lift leaves this floor on the first tap. A visitor standing in the
// doorway has not boarded until their tick ends. Commit the same order for
// pointer, keyboard, replay, assisted play and challenge links.
function landing(s,moves,through){
 const saved=[],missed=[],blocked=[]
 const shut=moves.length>0&&moves[0]<=through
 let breach=-1
 for(let i=0;i<s.times.length;i++){
   if(shut&&s.times[i]>=moves[0]){
     ;(isFake(s,i)?blocked:missed).push(i)
   }else if(s.times[i]<=through){
     if(isFake(s,i)){breach=i;break}
     saved.push(i)
   }
 }
 const complete=shut||breach>=0
 return {saved,missed,blocked,breach,complete,perfect:complete&&breach<0&&!missed.length}
}
function landingReport(s,moves){
 const r=landing(s,moves,Infinity)
 const last=people(s)-1
 const tip=[last<0?-s.lead:s.times[last]+1]
 const turn=r.breach>=0?s.times[r.breach]:r.missed.length?moves[0]:null
 const message=r.breach>=0?'Visitor '+(r.breach+1)+' got in. Close before the double crosses.':
   r.missed.length?'You left '+r.missed.length+' behind. Wait for the rescue count to rise.':
   !s.times.length?'The hallway stayed empty. You left safely.':
   !r.saved.length?'No human was waiting. The double stayed outside.':
   r.blocked.length?'You got the last passenger in and shut out the pursuer.':'You picked up everyone on this floor.'
 return {...r,turn,tip,message}
}
export const isOver=(log,total)=>log.length>=total||log.some(x=>x.r.breach>=0)
export function outcome(log,count){
 if(log.some(x=>x.r.breach>=0))return 'Breach'
 if(!count)return 'Empty car'
 return count===target?'Daybreak':'Left behind'
}
export function hiddenAt(s,t,i){
 if(!standard(s))return false
 if(s.veil&&t+s.lead<2)return true
 // Shadows behind an evacuee stay small until the last three beats.
 return i>0&&isFake(s,i)&&s.times[i]-t>3
}
export const revealed=(s,t,i)=>standard(s)&&isFake(s,i)&&s.times[i]-t<=2
export function beatMs(s,t,slow){
 if(slow)return 1580
 if(!standard(s))return t< -1?855:1080
 if(t>=0)return 1180
 return t===-1?990:810
}

export function result(s,moves,through=standard(s)?Infinity:end(s)){
 if(standard(s))return landing(s,moves,through)
 const saved=[],missed=[],blocked=[]
 let breach=-1
 for(let i=0;i<s.times.length;i++){
   const t=s.times[i]
   if(t>through) break
   if(isFake(s,i)){
     if(!closed(moves,t)){breach=i;break}
     blocked.push(i)
   }else (closed(moves,t)?missed:saved).push(i)
 }
 const complete=breach>=0||through>=end(s)
 return {saved,missed,blocked,breach,complete,perfect:complete&&breach<0&&!missed.length}
}
function inputs(s,code,offset=1){
 const moves=[]
 for(let t=-1;t<=end(s);t++)if((code & (1<<(t+offset))) && ready(s,moves,t))moves.push(t)
 return moves
}
const solutions=new Map()
export function solve(s,allowEmpty=false){
 const key=[s.times,s.bits,+single(s),+allowEmpty].join('/')
 if(!solutions.has(key)){
   const answers=[]
   for(let code=0;code<(2<<(end(s)+1));code++){
     const moves=inputs(s,code)
     if(result(s,moves).perfect && (allowEmpty||moves.every(t=>s.times.includes(t)||s.times.includes(t+1)))
       && !answers.some(a=>a.join()===moves.join())) answers.push(moves)
   }
   answers.sort((a,b)=>a.length-b.length)
   solutions.set(key,answers)
 }
 return solutions.get(key)
}
// Find the first decision which eliminated the last possible rescue, including
// cases where the user simply waited. Do not blame the last footstep by default.
export function review(s,moves){
 if(standard(s))return landingReport(s,moves)
 const r=result(s,moves)
 // A harmless press between visitors cannot be the cause of a later breach.
 let possible=solve(s,true),turn=null
 if(!r.perfect){
   for(let t=-1;t<=end(s);t++){
     const next=possible.filter(a=>a.includes(t)===moves.includes(t))
     if(!next.length){turn=t;break}
     possible=next
   }
 }
 const tip=possible[0]
 const early=s.times.some((t,i)=>s.times[i+1]===t+1 && isFake(s,i)&&!isFake(s,i+1)&&moves.includes(t-1))
 const message=r.perfect ? (early?'You reopened just in time for the passenger behind.':
   !r.blocked.length?'Everyone was human. Leaving the gate open was the right call.':
   !r.saved.length?'Only impostors came through the hall. None got inside.':'Every human boarded. The impostors stayed outside.')
   : r.breach>=0?'Visitor '+(r.breach+1)+' slipped through the open gate.':
   'The shutter blocked a real passenger at position '+(r.missed[0]+1)+'.'
 return {...r,tip,turn,early,message}
}
export function seedRandom(value){
 let state=value>>>0
 return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}
const pick=(rand,arr)=>arr[Math.floor(rand()*arr.length)]
// The face is tied to the ticket. A challenge therefore uses the same cast
// without storing player data or changing the fragment format.
export const actor=id=>id%4
function cast(ride,rand){
 const tickets=bands.map((_,i)=>i)
 let firstSaved=-1,distinct=false
 for(const [j,s] of ride.entries()){
   const available=[0,1,2,3]
   const yellow=j===0?Math.floor(rand()*s.times.length):-1
   s.crowd=s.times.map((_,i)=>{
     // Keep the first two real witnesses visually distinct, even when
     // their rescues occur on separate floors before the checkpoint.
     const real=!mask(s,i)
     const options=available.filter(face=>(i>=yellow||face!==0)&&(!real||distinct||face!==firstSaved))
     const left=face=>tickets.filter(id=>actor(id)===face)
     const count=Math.max(...options.map(face=>left(face).length))
     const face=i===yellow?0:pick(rand,options.filter(f=>left(f).length===count))
     if(real){
       if(firstSaved===-1)firstSaved=face
       else if(face!==firstSaved)distinct=true
     }
     available.splice(available.indexOf(face),1)
     const id=pick(rand,left(face))
     tickets.splice(tickets.indexOf(id),1)
     return id
   })
 }
 return ride
}
export function setup(s,passengers=[],history=[]){
 // An earlier checkpoint may have switched to water on this same ride.
 if(s.kind==='power'&&history.slice(-8).some(item=>item.gate===signature(s).gate)){
   const lead=[4,5,6,7].find(k=>!history.slice(-8).some(item=>item.gate===signature({...s,lead:k}).gate))
   return {...s,lead:lead??s.lead}
 }
 // Actual ticket stubs come only from successful boardings in this ride.
 if(s.kind!=='check')return s
 if(passengers.length<2){
   const reserve={...s,kind:'power',inside:[],reserve:true}
   const fresh=[s.lead,4,5,6,7].find(lead=>!history.slice(-8).some(item=>item.gate===signature({...reserve,lead}).gate))
   return {...reserve,lead:fresh??s.lead}
 }
 const newest=passengers.at(-1)
 const other=passengers.findLast(id=>actor(id)!==actor(newest))??passengers.at(-2)
 const inside=[other,newest]
 // Keep fresh bands from the dispatch so an unrelated rescue never reuses
 // a ticket from a different floor. Only impostors can copy a boarded ID.
 const crowd=s.crowd.map((id,i)=>mask(s,i)?inside[(i+s.flip)%2]:id)
 if((s.bits===1||s.bits===2)&&actor(crowd[0])===actor(crowd[1])){
   const i=s.bits===1?0:1
   crowd[i]=inside[1-inside.indexOf(crowd[i])]
   if(actor(crowd[0])===actor(crowd[1]))crowd[1-i]=s.crowd[i]
 }
 return {...s,crowd,inside}
}
export function drill(kind,rand=Math.random,bits=Math.floor(rand()*4)){
 if(kind==='lift')return newRide(Math.floor(rand()*4294967296))[0]
 const [a,b,c,d]=cast([{times:[0,1,2,3]}],rand)[0].crowd
 return setup({kind,times:leads[1],bits,crowd:[a,b],inside:[],lead:4,flip:rand()<.5?1:0},[c,d])
}
export function variant(s){
 const i=1, crowd=[...s.crowd],inside=[...s.inside]
 if(s.kind==='check'){
   const slot=inside.indexOf(crowd[i])
   if(slot>=0)inside[slot]=bands.findIndex((_,id)=>!inside.includes(id)&&!crowd.includes(id))
   else inside[Number(inside[0]===crowd[0])]=crowd[i]
 }
 return {...s,bits:s.bits^2,inside,crowd}
}
export function signature(s){
 // Include the entrance delay: equal queues with different entry times
 // can have different windows. Do not use the floor number as novelty.
 const gate=[s.kind,s.times.join('.'),s.bits,s.lead,+!!s.veil].join('/')
 return {gate,shape:[s.kind,s.times.length,s.bits].join('/')}
}
function shuffle(rand,list){
 const copy=[...list]
 for(let j=copy.length-1;j>0;j--){
   const k=Math.floor(rand()*(j+1)),v=copy[k]
   copy[k]=copy[j];copy[j]=v
 }
 return copy
}
function assignStop(rand,slot,recent,index){
 const singleGate=slot.kind!=='lift'
 const size=slot.humans+slot.fakes
 const times=singleGate?[[0,1]]:size===0?[[]]:size===1?[[0]]:size===2?[[0,1],[0,2],[0,3]]:[[0,1,2],[0,1,3],[0,2,3],[0,2,4]]
 const masks=singleGate&&slot.humans===1?[1,2]:[((1<<slot.fakes)-1)<<slot.humans]
 const choices=[]
 for(const seq of times)for(const bits of masks)for(const lead of [4,5,6,7]){
   if(!index&&lead>6)continue
   const stop={kind:slot.kind,times:seq,bits,lead,inside:[],crowd:[],flip:rand()<.5?0:1,veil:!!slot.veil}
   const key=signature(stop)
   const seen=recent.slice(-8).some(x=>x.gate===key.gate)
   if(!seen&&(index===0||recent.at(-1)?.shape!==key.shape))choices.push(stop)
 }
 return choices.length?pick(rand,choices):null
}
// Two distinct service interruptions, one silent floor, one concealed
// encounter, one unopposed rescue and at least three pursuit windows.
// Ordinary floors only place doubles after humans. Cutting the power or
// getting no survivors before the checkpoint never makes a ride unsolvable.
export function newRide(seed,prior=[]){
 const rand=seedRandom(seed)
 for(let attempt=0;attempt<1024;attempt++){
   const power=Math.floor(rand()*3),check=Math.floor(rand()*3)
   if(power+check<1)continue
   const amounts=shuffle(rand,[0,1,2,3].map(i=>i<4-power-check?2:1))
   const lift=(humans,fakes,veil=false)=>({kind:'lift',humans,fakes,veil})
   const blocks=shuffle(rand,[
     lift(0,0),lift(0,1,true),lift(amounts[0],0,rand()<.45),
     ...amounts.slice(1).map((n,i)=>lift(n,1,i===1&&rand()<.5)),
     {kind:'power',humans:power,fakes:2-power},
     {kind:'check',humans:check,fakes:2-check}
   ])
   const opening=pick(rand,blocks.filter(x=>x.kind==='lift'&&x.fakes&&x.humans&&!x.veil))
   blocks.splice(blocks.indexOf(opening),1);blocks.unshift(opening)
   const a=blocks.findIndex(x=>x.kind==='power'),b=blocks.findIndex(x=>x.kind==='check')
   const first=blocks[0],last=blocks.at(-1)
   // Keep at least one rescue unresolved until the last stop. The last
   // decision can be a pursuit, a clear passage or an emergency gate.
   if(!first.humans||!first.fakes||first.veil||first.kind!=='lift'||!last.humans||
     b<3||Math.abs(a-b)<2||blocks.slice(0,b).reduce((n,x)=>n+x.humans,0)<2)continue
   const plan=[],recent=prior.slice(-8)
   for(const slot of blocks){
     const s=assignStop(rand,slot,recent,plan.length)
     if(!s)break
     plan.push(s);recent.push(signature(s))
   }
   if(plan.length!==8)continue
   const floors=[topFloor,...shuffle(rand,Array.from({length:topFloor-2},(_,i)=>i+2)).slice(0,7).sort((x,y)=>y-x)]
   const halls=shuffle(rand,[0,1,2,3])
   halls.push(...shuffle(rand,halls.filter(h=>h!==halls[3])))
   plan.forEach((s,i)=>{
     s.floor=floors[i]
     if(standard(s))s.hall=halls.shift()
   })
   return cast(plan,rand)
 }
 throw Error('No valid dispatch')
}
// Keep the legacy water codes stable. Landing code a is a solo visitor,
// b is the tight double rescue with a pursuer one beat behind.
const landingTimes=[...leads,[0],[0,1,2]]
function encodeLanding(s,moves){
 const idx=landingTimes.findIndex(a=>a.join()===s.times.join())
 if(idx<0)throw Error('Unknown landing sequence')
 return 'ride=2'+[idx,s.bits,s.lead,Number(s.veil)+2*(s.hall??0),...s.crowd,moves.length?moves[0]+8:0].map(x=>x.toString(36)).join('')
}
function decodeLanding(hash){
 if(!/^#ride=2[0-9a-z]{5,8}$/.test(hash))return null
 const [idx,bits,lead,veil,...rest]=[...hash.slice(7)].map(x=>parseInt(x,36))
 const times=landingTimes[idx]
 const code=rest.pop()
 if(!times||lead<4||lead>7||veil>7||times.length!==rest.length||new Set(rest).size!==rest.length||rest.some(i=>i>=bands.length))return null
 if(bits!==0&&(!times.length||bits!==(1<<(times.length-1))))return null
 const s={kind:'lift',bits,lead,veil:!!(veil%2),hall:veil>>1,times,crowd:rest,inside:[]}
 const moves=code?[code-8]:[]
 if(code&&(moves[0]<-lead||moves[0]>crossingEnd(s)||landing(s,moves,Infinity).breach>=0))return null
 if(!code&&!bits)return null
 return {s,moves}
}
// Small reproducible fragment. No names, free text, arbitrary HTML, or scores.
export function encode(s,moves){
 if(standard(s))return encodeLanding(s,moves)
 const idx=leads.findIndex(t=>t.join()===s.times.join())
 return 'ride='+[1,['water','power','check'].indexOf(s.kind),idx,s.bits,s.lead,
   ...s.crowd,...s.inside].map(v=>v.toString(36)).join('')+moves.reduce((b,t)=>b|(1<<(t+1)),0).toString(16).padStart(2,'0')
}
export function decode(hash){
 if(hash.startsWith('#ride=2'))return decodeLanding(hash)
 const match=/^#ride=(1[0-9a-z]{6,8}[0-3][0-9a-f])$/.exec(hash)
 if(!match)return null
 const data=[...match[1].slice(0,-2)].map(c=>parseInt(c,36)).concat(parseInt(match[1].slice(-2),16))
 const [,k,idx,bits,lead]=data,kind=['water','power','check'][k],times=leads[idx]
 if(!kind||!times||!idx||lead<4||lead>7||bits>=1<<times.length||(k&&idx!==1))return null
 if(data.length!==6+times.length+(k===2?2:0))return null
 const crowd=data.slice(5,5+times.length),inside=data.slice(5+times.length,-1)
 if([...inside,...crowd].some(n=>n>=bands.length)||new Set(crowd).size!==crowd.length||new Set(inside).size!==inside.length)return null
 const s={kind,times,lead,bits,crowd,inside}
 if(k===2&&crowd.some((_,i)=>isFake(s,i)!==mask(s,i)))return null
 const moves=inputs(s,data.at(-1))
 if('#'+encode(s,moves)!==hash||!solve(s).length)return null
 return {s,moves}
}
