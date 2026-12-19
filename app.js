const paths = {
  book:'M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',
  map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
  mark:'M5 4Q5 2 7 2h10q2 0 2 2v18l-7-5-7 5Z',
  gear:'M10 2h4l.8 2.5 2 .9 2.4-1.1 2.1 3.5-2 2V14l2 2-2.1 3.5-2.4-1-2 .9L14 22h-4l-.8-2.6-2-.9-2.4 1-2.1-3.5 2-2V9.8l-2-2 2.1-3.5 2.4 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  star:'M12 2l3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1Z',
  flag:'M5 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
  tiles:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  pen:'M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20ZM15 5l4 4',
  audio:'M3 15v-4a9 9 0 0 1 18 0v4M3 13h4v8H5q-2 0-2-2ZM21 13h-4v8h2q2 0 2-2Z',
  bulb:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4',
  sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  check:'M4 12l5 5L20 6',next:'M3 12h17m-7-7 7 7-7 7'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
const find = selector => document.querySelector(selector)
const main = find('main')
const key = 'foxtrail-v1'
const count = lessons.length
const levels = Math.ceil(count/10)
const places = ['起点森林','溪流营地','风车小镇','星光湖畔','云端草甸','日落海湾','月影峡谷','极光山顶']
const place = level => places[Math.floor(level*places.length/levels)]
const number = level => String(level+1).padStart(2,'0')
const range = level => Array.from({length:Math.min(10,count-level*10)},(_,offset)=>level*10+offset)
const valid = value => Number.isInteger(value) && value>=0 && value<count
function read(text){
  const data = JSON.parse(text)
  if(!valid(data.index) || ![data.done,data.errors].every(list=>Array.isArray(list)&&list.every(valid))) throw Error()
  return {index:data.index, done:[...new Set(data.done)], errors:[...new Set(data.errors)], speed:[.65,.85,1].includes(data.speed)?data.speed:.85, voice:data.voice===true}
}
let timer
function notify(message){
  clearTimeout(timer)
  find('#notice').textContent=message
  timer=setTimeout(()=>find('#notice').textContent='',3400)
}
let state={index:0,done:[],errors:[],speed:.85,voice:true}
try { if(localStorage.getItem(key)) state=read(localStorage.getItem(key)) } catch { notify('无法读取进度，请检查浏览器存储权限') }
function save(){
  try {localStorage.setItem(key,JSON.stringify(state))} catch {notify('进度未保存，请在设置中导出进度')}
  find('#score').innerHTML=icon('star')+state.done.length*10+' XP'
}
function localSpeak(text){
  const fallback=()=>notify('朗读不可用，请安装系统英语语音或切换到看图文练习')
  if(!window.speechSynthesis) return fallback()
  speechSynthesis.cancel()
  const speech=new SpeechSynthesisUtterance(text)
  speech.lang='en-US'
  speech.rate=state.speed
  speech.onerror=event=>{if(!['interrupted','canceled'].includes(event.error)) fallback()}
  speechSynthesis.speak(speech)
}
function shuffle(items){
  const copy=items.slice()
  for(let pos=copy.length-1;pos>0;pos--){
    const other=Math.floor(Math.random()*(pos+1))
    ;[copy[pos],copy[other]]=[copy[other],copy[pos]]
  }
  if(copy.join(' ')==items.join(' ')) copy.push(copy.shift())
  return copy
}
const modes=['拼句挑战','选词填空','听音拼句']
let mode=0, review=null, current, level, words, bank, chosen, blank, won, wrong, message, hint
function selectView(view){
  document.querySelectorAll('nav button').forEach(button=>button.classList.toggle('active',Number(button.dataset.view)===view))
  stopPractice()
}
function start(index, isReview=false){
  review=isReview?index:null
  if(!isReview) state.index=index
  current=index
  level=Math.floor(current/10)
  selectView(isReview?2:0)
  words=lessons[current][0].replace(/[.,!?;:“”"]/g,'').split(/\s+/).filter(Boolean)
  const candidates=words.map((word,pos)=>pos).filter(pos=>words[pos].length>=3 && pos>0)
  blank=candidates[current%candidates.length]??words.length-1
  const pool=[...new Set(words.concat(['today','often','need','always','here','school']))].filter(word=>word!==words[blank])
  bank=shuffle(mode===1?[words[blank],...shuffle(pool).slice(0,3)]:words)
  hint=false
  save()
  reset()
  if(mode===2) speak(lessons[current][0])
}
function reset(){
  chosen=[]
  wrong=won=false
  message=''
  draw()
}
const target=()=>mode===1?[words[blank]]:words
const matches=pos=>bank[chosen[pos]]===target()[pos]
function draw(){
  const [english,chinese]=lessons[current]
  const group=range(level)
  const slots=target().map((word,pos)=>pos>=chosen.length?'<span class="slot"></span>':`<button class="tile ${wrong&&!matches(pos)?'bad':''}" data-remove="${pos}" ${won?'disabled':''}>${bank[chosen[pos]]}</button>`)
  const answer=mode===1?words.map((word,pos)=>pos===blank?slots[0]:`<span class="fixed">${word}</span>`):slots
  const prompts=['点击下方单词拼出句子，再点一次可撤回','选出最符合中文意思的单词','点击喇叭重听，再按顺序点选单词']
  main.innerHTML=`<section class="hero"><div class="level">${icon('flag')}${review!==null?'错题复习 · ':''}第 ${number(level)} 关</div><h1>${place(level)}</h1>
  <div class="progress"><div class="track">${group.map(id=>`<i class="${state.done.includes(id)?'done':id===current?'now':''}"></i>`).join('')}</div>${current%10+1} / ${group.length}</div></section>
  <section class="panel"><div class="row"><div class="modes">${modes.map((name,pos)=>`<button data-mode="${pos}" class="${mode===pos?'active':''}">${icon(['tiles','pen','audio'][pos])}${name}</button>`).join('')}</div>
  <div class="tools"><button data-action="hint" ${won?'disabled':''}>${icon('bulb')}提示</button></div></div>
  ${speechPanel()}
  <div class="prompt"><button class="listen" data-action="listen" aria-label="朗读英文">${icon('sound')}</button>${mode===2&&!won&&!hint?'听一听，这句话怎么说？':chinese}</div>
  <div class="answer">${answer.join('')}</div>
  <div role="status" class="feedback ${won?'good':wrong?'error':''}">${message||prompts[mode]}</div>
  <div class="bank">${won?`<button data-action="listen">${icon('sound')} 再听一遍，跟读试试</button>`:bank.map((word,pos)=>`<button class="tile ${chosen.includes(pos)?'used':''}" data-add="${pos}" ${chosen.includes(pos)?'disabled':''}>${word}</button>`).join('')}</div>
  <div class="actions"><button data-action="${won?'repeat':'reset'}">${icon('reset')}${won?'再练一次':'重新拼写'}</button>
  <button class="primary" data-action="${won?'next':'check'}" ${chosen.length!==target().length?'disabled':''}>${won?(review!==null?'继续复习':current===group.at(-1)?'查看成果':'下一句'):'检查答案'}${icon(won?'next':'check')}</button></div></section>
  <div class="foot">${review!==null?'<button data-view="2">返回错题本</button>':`第 ${current+1} 句 · 共 ${count.toLocaleString('en-US')} 句　<button data-action="skip">${won?'查看地图':'暂时跳过 →'}</button>`}</div>`
  updateSpeech()
}
function check(){
  if(won||chosen.length!==target().length) return
  wrong=!chosen.every((value,pos)=>matches(pos))
  if(wrong){
    if(!state.errors.includes(current)) state.errors.push(current)
    message=mode===1?'再试一个词吧，已加入错题本':'橙色词的位置和原句不同，点一下就能改。已加入错题本'
  }else{
    won=true
    const fresh=!state.done.includes(current)
    if(fresh) state.done.push(current)
    state.errors=state.errors.filter(id=>id!==current||review===null)
    message=`${fresh?'太棒了！ +10 XP':review!==null?'复习成功！已移出错题本':'答对了！'}<br>${lessons[current][0]}`
    speak(lessons[current][0])
  }
  save()
  draw()
}
function next(){
  stopPractice()
  if(review!==null) return state.errors.length?start(state.errors[0],true):show(2)
  const group=range(level)
  if(current!==group.at(-1)) return start(current+1)
  const missing=group.filter(id=>!state.done.includes(id))
  const pending=lessons.findIndex((row,id)=>!state.done.includes(id))
  const resume=missing[0]??(current+1<count?current+1:pending)
  if(resume>=0) state.index=resume
  save()
  main.innerHTML=`<section class="panel center"><img src="cat.svg" alt=""><h2>${pending===-1?'全程通关！':missing.length?'还有几句等你挑战':'第 '+number(level)+' 关完成！'}</h2><p>本关已完成 ${group.length-missing.length} / ${group.length} 句 · 累计 ${state.done.length*10} XP</p>${resume>=0?`<button class="primary" data-start="${resume}">${missing.length||current+1===count?'补练未完成的句子':'出发，下一关'}</button>`:'<button class="primary" data-view="1">回到地图</button>'}</section>`
}
function show(view){
  if(view===0) return start(state.index)
  selectView(view)
  if(view===1){
    const completed=new Set(state.done)
    main.innerHTML=`<section class="panel"><h2>关卡地图</h2><p>已完成 ${completed.size} / ${count} 句 · 任选一关开始练习</p><div class="grid">${Array.from({length:levels},(_,id)=>{
      const group=range(id)
      const pending=group.filter(index=>!completed.has(index))
      return `<button class="${pending.length?'':'passed'} ${group.includes(state.index)?'current':''}" data-start="${pending[0]??group[0]}">第 ${number(id)} 关<small>${place(id)} · ${group.length-pending.length}/${group.length}</small></button>`
    }).join('')}</div></section>`
  }else{
    main.innerHTML=`<section class="panel"><h2>错题本 · ${state.errors.length}</h2>${state.errors.length?'<p>点选一句重新挑战，答对就能移出错题本。</p>'+state.errors.map(id=>`<button class="review" data-review="${id}">${lessons[id][1]}<small>第 ${id+1} 句 · ${place(Math.floor(id/10))}</small></button>`).join(''):'<div class="center"><img src="cat.svg" alt=""><h2>暂时没有错题</h2><button class="primary" data-view="0">继续练习</button></div>'}</section>`
  }
  window.scrollTo(0,0)
}
document.querySelectorAll('[data-icon]').forEach(button=>button.insertAdjacentHTML('afterbegin',icon(button.dataset.icon)))
document.addEventListener('click',event=>{
  const button=event.target.closest('button')
  if(!button||button.disabled) return
  const data=button.dataset
  if(data.view!==undefined) return show(+data.view)
  if(data.start!==undefined||data.review!==undefined){
    window.scrollTo(0,0)
    return start(Number(data.start??data.review),data.review!==undefined)
  }
  if(data.mode!==undefined){
    if(+data.mode===mode) return
    mode=+data.mode
    return start(current,review!==null)
  }
  if(data.add!==undefined||data.remove!==undefined){
    if(data.add!==undefined){
      if(mode===1) chosen=[]
      chosen.push(+data.add)
      if(state.voice) speak(bank[+data.add])
    }else chosen.splice(+data.remove,1)
    message=''
    wrong=false
    draw()
  }
  switch(data.action){
    case 'listen':return speak(lessons[current][0])
    case 'check':return check()
    case 'reset':return reset()
    case 'repeat':return start(current,review!==null)
    case 'next':return next()
    case 'skip':return won?show(1):next()
    case 'hint':{
      hint=true
      const pos=target().findIndex((word,index)=>!matches(index))
      message=pos===-1?'顺序正确，检查答案吧！':mode===1?`首字母是 ${words[blank][0]}，共 ${words[blank].length} 个字符`:`第 ${pos+1} 个词是 ${target()[pos]}`
      draw()
    }
  }
})
find('#settings').onclick=()=>{
  find('#voice').checked=state.voice
  find('#speed').value=state.speed
  find('dialog').showModal()
}
find('#speed').onchange=event=>{state.speed=+event.target.value;save()}
find('#voice').onchange=event=>{state.voice=event.target.checked;save()}
find('#backup').onclick=()=>{
  const link=document.createElement('a')
  link.download='Tiaotiao-English-progress.json'
  link.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(state))
  link.click()
}
find('#restore').onclick=()=>find('#file').click()
find('#file').onchange=async event=>{
  const file=event.target.files[0]
  if(!file) return
  event.target.value=''
  try{
    const imported=read(await file.text())
    if(!confirm('用备份替换当前学习进度？')) return
    state=imported
    find('dialog').close()
    show(0)
  }catch{alert('无法读取，请选用本站导出的 JSON 进度文件。')}
}
show(0)
