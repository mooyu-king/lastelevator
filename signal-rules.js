export const shapes=['Circle','Triangle','Star','Diamond','Square']
export const modes={
  study:{name:'Study',hearts:3,seconds:0,marks:3},
  normal:{name:'Normal',hearts:3,seconds:8,marks:3},
  expert:{name:'Expert',hearts:1,seconds:5,marks:4}
}
export const target=15, stops=24
export function correctOrder(stop){
  return stop.mirror?[...stop.radio].reverse():stop.radio
}
export function difference(stop){
  return correctOrder(stop).findIndex((v,i)=>v!==stop.pass[i])
}
export function makeRoute(mode,random=Math.random){
  const pick=n=>Math.floor(random()*n)
  function shuffle(list){
    for(let i=list.length-1;i>0;i--){
      const j=pick(i+1)
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  const floors=[50,...shuffle(Array.from({length:48},(_,i)=>i+2)).slice(0,stops-1).sort((a,b)=>b-a)]
  // One honest ticket and one false ticket introduce both decisions.
  const fake=[false,true,...shuffle(Array.from({length:stops-2},(_,i)=>i<stops-target-1))]
  return floors.map((floor,i)=>{
    const mirror=i>=6&&(i%4===2||mode==='expert'&&i%4===0)
    const count=i<2?3:modes[mode].marks
    const radio=i===0?[0,1,2]:shuffle(shapes.map((_,j)=>j)).slice(0,count)
    const pass=mirror?[...radio].reverse():[...radio]
    if(fake[i]){
      const j=pick(count)
      // Some intruders have every correct stamp, just in the wrong order.
      if(i>1&&pick(2)){
        const k=(j+1+pick(count-1))%count
        ;[pass[j],pass[k]]=[pass[k],pass[j]]
      }else{
        const unused=shapes.map((_,k)=>k).filter(k=>!pass.includes(k))
        pass[j]=unused[pick(unused.length)]
      }
    }
    return {floor,radio,pass,mirror,hall:pick(4),actor:pick(4),tutorial:i<2}
  })
}
export function judge(stop,choice){
  const wrong=difference(stop), real=wrong<0
  // A time-out seals the doors. It never earns a correct answer.
  const admit=choice==='admit'
  const saved=admit&&real,missed=!admit&&real,breach=admit&&!real
  const right=choice!=='timeout'&&!missed&&!breach
  const headline=choice==='timeout'?'Time up':saved?'Passenger safe':breach?'Intruder inside':missed?'Left behind':'Intruder blocked'
  const evidence=real?'All stamps match.':'Stamp '+(wrong+1)+' should be '+shapes[correctOrder(stop)[wrong]].toLowerCase()+'.'
  const result=saved?'One more aboard.':missed?'You shut out a passenger.':breach?'You lost one heart.':'The door held.'
  return {choice,headline,evidence,result,saved,missed,breach,right,wrong}
}
export function totals(mode,log){
  const count=key=>log.filter(x=>x.call[key]).length
  const hearts=modes[mode].hearts-count('breach')
  const end=hearts<=0||log.length===stops
  const saved=count('saved'),right=count('right')
  const title=!hearts?'Signal lost':right===stops?'Perfect reception':saved===target?'All aboard':saved?'Dawn patrol':'Empty lift'
  return {saved,right,missed:count('missed'),breaches:count('breach'),hearts,end,title}
}
