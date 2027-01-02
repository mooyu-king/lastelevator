import {standard,hiddenAt,revealed,actor,closed,isFake} from './dark-rules.js?v=f48dec504d94'

const clamp=x=>Math.min(1,Math.max(0,x))
const strip=(c,x,y,X,Y,colors)=>{
 const g=c.createLinearGradient(x,y,X,Y)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
 return g
}
function pool(c,x,y,r,falloff,inner,outer){
 c.save()
 c.translate(x,y);c.scale(1,falloff)
 const g=c.createRadialGradient(0,0,0,0,0,r)
 g.addColorStop(0,inner);g.addColorStop(1,outer)
 c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)
 c.restore()
}
function load(key){
 const img=new Image()
 img.src='/lastelevator-dark-'+key+'.webp'+new URL(import.meta.url).search
 return img
}
// Four separate poses from the same cast. Perspective is projected from the
// distance to the sill. No change to hit timing or identity on a skipped frame.
function figure(c,atlas,face,pose,x,boot,h,flip=false,invert=false){
 const k=h/610
 c.save()
 c.translate(x,boot)
 c.scale(flip?-k:k,invert?-k:k)
 c.drawImage(atlas,face*312,pose*620,312,620,-156,-615,312,620)
 c.restore()
}
// A face rises from the water on the extra step. Only its reflection is
// interrupted by the ripples. The surface signal remains readable in silence.
function drowned(faces,id){
 const tile=document.createElement('canvas')
 tile.width=320;tile.height=200
 const c=tile.getContext('2d')
 c.drawImage(faces,(id%2)*768+110,(id>>1)*512+32,548,370,0,0,320,200)
 c.globalCompositeOperation='destination-in'
 c.scale(1,.625)
 const g=c.createRadialGradient(160,160,26,160,160,160)
 g.addColorStop(0,'#fff');g.addColorStop(.48,'#ffffffcf');g.addColorStop(1,'#fff0')
 c.fillStyle=g;c.fillRect(0,0,320,320)
 return tile
}
function wake(c,x,y,r,phase,two){
 c.save()
 c.lineWidth=1.2
 for(let j=0;j<3;j++){
   const a=(phase+j/3)%1
   c.globalAlpha=(1-a)*.78
   c.strokeStyle=two?'#ff9b73':'#d4fcff'
   c.beginPath();c.ellipse(x,y,r*(.56+a*.55),r*(.066+a*.048),0,.15,6.12);c.stroke()
 }
 c.globalAlpha=.9
 c.strokeStyle=two?'#ffe4c1':'#d3f7ff'
 c.beginPath();c.ellipse(x,y,r*.54,Math.max(1.5,r*.048),0,0,Math.PI*2);c.stroke()
 c.restore()
}
function gate(c,w,h,g){
 const edge=h*g
 c.save()
 c.fillStyle='#16151744';c.fillRect(0,0,w,edge)
 const rib=strip(c,0,0,0,edge,['#010406dd','#17202155','#10080288'])
 c.fillStyle=rib;c.fillRect(0,0,w,edge)
 for(let j=edge-20;j>0;j-=Math.max(20,h*.078)){
   c.fillStyle=strip(c,0,j,0,j+6,['#758080','#182024','#090b0c'])
   c.fillRect(0,j,w,6)
 }
 for(let i=w*.08;i<w;i+=w*.14){
   c.fillStyle='#090b0de6';c.fillRect(i,0,4,edge)
 }
 c.fillStyle=strip(c,0,edge-16,0,edge+2,['#adb3ae','#27231f','#0d1010'])
 c.fillRect(0,edge-16,w,18)
 c.strokeStyle='#d69237';c.lineWidth=6
 for(let j=0;j<w;j+=28){
   c.beginPath();c.moveTo(j,edge-12);c.lineTo(j+7,edge-5);c.stroke()
 }
 c.restore()
}
function jambs(c,w,h,red){
 const size=Math.max(8,w*.027)
 for(const side of [0,1]){
   c.save()
   if(side){c.translate(w,0);c.scale(-1,1)}
   c.fillStyle=strip(c,0,0,size,0,['#030407','#111518','#363e42','#0b0f12','#07080b','#545556'])
   c.fillRect(0,0,size,h)
   c.fillStyle=strip(c,0,0,0,h,['#020307ee','#1a131268','#24141540','#07090cfa'])
   c.fillRect(0,0,size,h)
   c.globalAlpha=.18+red*.28
   pool(c,size,h*.26,Math.max(62,w*.145),1.35,'#ff1c0b','#be050000')
   c.restore()
 }
}
export function scene(canvas){
 const c=canvas.getContext('2d')
 const atlas=load('actors'),faces=load('faces'),halls=load('halls'),ghosts=[]
 const present=img=>img.complete&&!!img.naturalWidth
 function draw(s,t,progress,moves,reduce,lit){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const ratio=Math.min(devicePixelRatio||1,2,1680/w,1180/h)
   const W=Math.round(w*ratio),H=Math.round(h*ratio)
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
   c.setTransform(ratio,0,0,ratio,0,0)
   c.clearRect(0,0,w,h)
   const dry=s.kind==='check',beat=t+s.lead+(reduce?0:progress),clock=reduce?0:beat
   const lift=standard(s),n=s.times.length,drop=!lift&&closed(moves,t)
   const threat=!dry&&lit&&s.times.some((v,i)=>v>=t&&isFake(s,i)&&(!lift||revealed(s,t,i)))
   if(lift&&present(halls)){
     const a=s.hall??0,tw=halls.naturalWidth/2,th=halls.naturalHeight/2
     const z=Math.max(w/(tw-5),h/(th-5)),sw=w/z,sh=h/z
     c.drawImage(halls,(a%2)*tw+(tw-sw)/2,(a>>1)*th+(th-sh)*.4,sw,sh,0,0,w,h)
   }
   if(lift&&s.veil&&beat<2){
     pool(c,w*.5,h*.45,w*.28,.83,'#05080bfc','#04050a00')
     pool(c,w*.5,h*.69,w*.16,.075,'#ffd39b85','#fef0be00')
   }
   const flick=reduce?0:Math.max(0,1-Math.abs(beat-1.28)*4)
   const red=drop?1:threat ? .65+.26*Math.sin(clock*3):.06
   c.fillStyle=strip(c,0,0,0,h,['#00060891','#08233017','#01131c25','#020c1644'])
   c.fillRect(0,0,w,h)
   if(dry){
     c.fillStyle=strip(c,0,h*.32,0,h,['#593c2700','#604226de','#251f1aff','#0a0d0eff'])
     c.fillRect(0,h*.32,w,h*.68)
   }
   // Spill from the overhead fluorescent and the two opposite emergency lights.
   pool(c,w*.5,h*.35,w*.47,1.02,dry?'#f3bc6930':'#8cb7c721','#040a1800')
   for(let i=n-1;i>=0;i--){
     const time=s.times[i],who=s.crowd[i],id=actor(who)
     if(time<t||hiddenAt(s,t,i))continue
     const dist=Math.max(0,time-t-(reduce?0:progress))
     const fake=isFake(s,i)
     const journey=clamp((beat+.35)/(time+s.lead+1))
     const rushed=fake&&i>0
     const depth=lift ? .14+.86*Math.pow(journey,rushed?3.4:1.65):1/(1+.17*dist)
     const stride=reduce?0:clock*(lift?(fake?2.4:1.85):1)+i*.24
     const sway=Math.sin(Math.PI*stride)
     const feet=h*(lift ? .44+.33*depth:.47+.258*depth)
     // In portrait leave the first 88 pixels for the two ticket stubs.
     const headroom=dry&&w<=h*1.4?Math.max(h*.32,feet-88):Infinity
     const body=Math.min(headroom,Math.min(h*(lift ? .715:dry ? .57:.655),w/n*2.16)*(lift ? .14+.86*depth:.38+.62*depth))
     const lane=(i+.5)/n-.5
     const x=w*(.5+lane*(lift ? .24+.76*depth:1))+body*.011*sway
     const behind=!lift&&lit&&fake&&!dry
     // The wet reflection gives the warning first. The double only holds
     // its true posture under a failing light or within two strides.
     const exposed=revealed(s,t,i)||behind&&(dist<=2.1||beat>=1.5&&beat<2.35)||(dry&&drop&&time===t&&fake)
     const passing=!reduce&&Math.abs(sway)>.84
     const pose=exposed?1:dry?3:passing?2:0
     const flip=!reduce&&!dry&&!exposed&&(Math.floor(stride+.5)%2===1)
     const width=Math.min(w/n*.36,body*.195)
     pool(c,x,feet,body*.31,.104,'#010305ed','#02070800')
     pool(c,x,feet-body*.53,body*.49,1.4,exposed?'#c530191e':'#c1f7ff0e','#080e1400')
     const extra=behind?Math.min(h*.086,40):0
     if(!dry){
       if(present(atlas)){
         c.save()
         c.globalAlpha=.47
         figure(c,atlas,id,behind?1:pose,x,feet+extra,body,behind?!flip:flip,true)
         c.restore()
       }
       if(!lift)wake(c,x,feet+1,width,stride%1,false)
       if(behind){
         const r=Math.min(w/n*.445,body*.37)
         const y=feet+extra
         pool(c,x,y,r,.51,'#9d240f7f','#73110600')
         if(present(faces)){
           const head=ghosts[id]??=drowned(faces,id)
           c.save()
           c.globalCompositeOperation='screen'
           c.globalAlpha=.87
           const height=Math.min(r*1.1,h*.218)
           c.drawImage(head,x-r,y-height*.39,r*2,height)
           c.restore()
         }
         wake(c,x,y,width*1.23,(stride+.41)%1,true)
       }
     }
     if(present(atlas)){
       figure(c,atlas,id,pose,x,feet,body,flip)
     }else{
       c.fillStyle='#fff';c.textAlign='center';c.font='bold 16px sans-serif'
       c.fillText(lift?(revealed(s,t,i)?'Double':'Visitor'):dry?'Ticket '+(i+1):!lit?'…':fake?'Ahead':'In sync',x,feet-body*.32)
     }
   }
   // The two inside witnesses occupy the near edges of the dry car.
   if(dry&&present(atlas)){
     for(const i of [0,1]){
       const height=Math.min(.91*h,.48*w)
       const inset=Math.max(8,w*.027)+.095*height
       c.save()
       c.globalAlpha=.86
       figure(c,atlas,actor(s.inside[i]),3,i?w-inset:inset,h+height*.56,height,!!i)
       c.restore()
     }
   }
   if(drop)gate(c,w,h,.795*(reduce||closed(moves,t-1)?1:clamp(.7+progress*5)))
   c.fillStyle=strip(c,0,0,w,0,['#030509ab','#03050800','#02071100','#02060900','#030408ba'])
   c.fillRect(0,0,w,h)
   jambs(c,w,h,red)
   if(flick&&!dry){c.fillStyle='rgba(0,4,8,'+flick*.52+')';c.fillRect(0,0,w,h)}
 }
 draw.ready=Promise.allSettled([atlas.decode(),faces.decode(),halls.decode()])
 draw.illustrated=()=>present(atlas)
 draw.portrait=id=>present(faces)?{src:faces.src,col:id%2,row:id>>1}:null
 return draw
}
