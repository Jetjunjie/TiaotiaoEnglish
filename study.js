const dictionary=new Map(course.cards.map(card=>[card[0],card]))
const tokens=text=>text.replace(/[.,!?;:“”"]/g,'').split(/\s+/).filter(Boolean)
function keyWord(index,pos){
  const word=tokens(lessons[index][0])[pos].toLowerCase()
  const lemma=course.labels[index][pos][2]
  return dictionary.has(lemma)?lemma:word
}
function validSaved(entry){
  return Array.isArray(entry)&&entry.length===2&&valid(entry[0])&&Number.isInteger(entry[1])&&entry[1]>=0&&entry[1]<course.labels[entry[0]].length
}
function readStudy(data){
  const studied=Array.isArray(data.studied)?[...new Set(data.studied.filter(word=>dictionary.has(word)))]:[]
  const saved=Array.isArray(data.saved)?data.saved.filter(validSaved):[]
  const round=Number.isInteger(data.round)&&course.units[data.round]?data.round:firstUnit
  const step=Number.isInteger(data.step)&&data.step>=0&&data.step<20?data.step:0
  return {studied,saved,round,step}
}
const grammarTargets=[
  /^(some|any|somebody|anybody|nobody|someone|anyone|something)$/i,
  /^(one|two|three|four|first|second|third|fourth|hundred|million|thousand|twice|percent)$/i,
  /^(more|most|best|lighter|largest|clearest|smaller|longer|safer|brighter|smallest|fastest|healthier)$/i,
  /^(as|less|well|worse|better|best|farther|faster|cheaper|smallest|biggest|most)$/i,
  /^(has|have|since|for|yet|already|ever|never)$/i,
  /^(has|have|hid|opened|left|performed|carried|found|entered|succeeded|heard|asked)$/i,
  /^(if|unless|will|can|not)$/i,
  /^(more|most|faster|often|as|\w+ly)$/i
]
function makeBlanks(){
  const total=level<baseLevels?Math.max(2,Math.min(4,Math.ceil(words.length/4))):senior()?4:3
  const grammar=grammarTargets[level-baseLevels-firstUnit]
  const weight=pos=>(grammar?.test(words[pos])?10:0)+(dictionary.has(keyWord(current,pos))?5:0)+(['动词','名词','形容词','副词'].includes(course.labels[current][pos][0])?3:0)+(pos>0?1:0)
  return shuffle(words.map((word,pos)=>pos)).sort((first,second)=>weight(second)-weight(first)).slice(0,total).sort((first,second)=>first-second)
}
const savedIndex=word=>state.saved.findIndex(entry=>keyWord(...entry)===word)
function remember(entry){
  if(savedIndex(keyWord(...entry))<0) state.saved.push(entry)
  save()
}
function analysisPanel(){
  const groups=[]
  words.forEach((word,pos)=>{
    const [tag,role]=course.labels[current][pos]
    if(groups.at(-1)?.role!==role) groups.push({role,items:[]})
    const lemma=keyWord(current,pos)
    const meaning=dictionary.get(lemma)?.[1]
    const added=savedIndex(lemma)>=0
    groups.at(-1).items.push(`<div class="token"><button data-pronounce="${pos}" aria-label="朗读 ${word}"><small>/${course.sounds[word.toLowerCase()]}/</small><em>${tag}</em><b>${word}</b>${meaning?`<span>${meaning}</span>`:''}</button><button class="keep" data-keep="${pos}" aria-pressed="${added}">${added?'✓ 已收藏':'＋ 生词'}</button></div>`)
  })
  return `<section class="analysis"><h3>句子解析</h3><small>点词听发音 · 美式参考音标，· 分音节，ˈ 标主重音${current<course.base?' · 基础篇句法为自动分析':''}</small>
  <div class="chunks">${groups.map(group=>`<div class="chunk" data-role="${group.role}"><div>${group.items.join('')}</div><strong>${group.role}</strong></div>`).join('')}</div></section>`
}
function unitMenu(forWords=false){
  return [['八上','沪教版 · 八年级上册'],['初二','初二 · 深圳生活与科创'],['初三','初三 · 综合提升']].map(([grade,heading])=>`<section class="panel units"><h2>${heading}</h2><div class="unitGrid">${course.units.map(([year,title,focus,topic],unit)=>{
    if(year!==grade) return ''
    const group=range(unit+baseLevels)
    const pending=group.filter(id=>!state.done.includes(id))
    const seen=course.cards.slice(unit*20,unit*20+20).filter(([word])=>state.studied.includes(word)).length
    return `<button ${forWords?`data-round="${unit}"`:`data-start="${pending[0]??group[0]}"`}><small>${topic?'UNIT '+number(unit-firstUnit):'场景 '+number(unit)} · ${forWords?seen+'/20 词':(group.length-pending.length)+'/'+group.length+' 句'}</small><b>${title}</b>${topic?`<span lang="en">${topic}</span>`:''}<small>${focus}</small></button>`
  }).join('')}</div></section>`).join('')
}
function dashboard(){
  const advanced=state.done.filter(id=>id>=course.base).length
  return `<section class="hero"><div class="level">${icon('flag')} TIAOTIAO ENGLISH</div><h1>今天想练什么？</h1><div class="progress">已学 ${state.studied.length} 词 · ${state.done.length} 句</div></section>
    <div class="modules">${[[4,'单词背诵','每组 20 词 · 看词忆义','book'],[0,'句子挑战','继续练习 · '+place(levelOf(state.index)),'pen'],[5,'生词本',state.saved.length+' 词待复习','mark'],[2,'错题本',state.errors.length+' 句待订正','reset']].map(([view,title,note,symbol])=>`<button data-view="${view}"><span>${icon(symbol)}</span><span><b>${title}</b><small>${note}</small></span></button>`).join('')}</div>
    <div class="row courseTitle"><h2>教材与场景练习</h2><small>已完成 ${advanced} / ${course.extra.length} 句</small></div>${unitMenu()}
    <button class="legacy" data-view="1">${icon('map')} 基础篇 · ${course.base.toLocaleString('en-US')} 句和全部关卡 →</button>`
}
let reviewing=null
let reviewStep=0
let revealed=false
function studyPage(view){
  window.scrollTo(0,0)
  reviewing=null
  revealed=false
  if(view===3) main.innerHTML=dashboard()
  if(view===4) main.innerHTML=`<section class="hero"><div class="level">${icon('book')} 每组 20 词 · 共 ${course.units.length} 组</div><h1>单词背诵</h1><div class="progress">已学 ${state.studied.length} / ${course.cards.length} 词</div></section><div class="resume"><span>${course.units[state.round][1]} · 第 ${state.step+1} 词</span><button class="primary" data-round="${state.round}">${state.step?'继续背诵':'开始背诵'}</button></div>${unitMenu(true)}`
  if(view===5) main.innerHTML=`<section class="panel"><div class="row"><h2>生词本 · ${state.saved.length}</h2>${state.saved.length?'<button class="primary" data-vocab="review">开始复习</button>':''}</div><p>${state.saved.length?'每次最多 20 词，复习时选择「已掌握」即可移出。':'背词时选择「不认识」，或在句子解析里点「＋ 生词」。'}</p>${state.saved.map((entry,index)=>{
    const [word,meaning,tag,example]=entryCard(entry)
    return `<div class="saved"><button data-hear="${index}">${icon('sound')} ${word}</button><div><small>/${course.sounds[word]}/ · ${tag}</small><br>${meaning||lessons[example][1]}</div><button data-forget="${index}">移出</button></div>`
  }).join('')}<button data-view="4">去背单词 →</button></section>`
}
function entryCard(entry){
  const word=keyWord(...entry)
  return dictionary.get(word)??[word,'',course.labels[entry[0]][entry[1]][0],entry[0]]
}
function activeCard(){
  return reviewing?entryCard(reviewing[reviewStep]):course.cards[state.round*20+state.step]
}
function flashcard(){
  const [word,meaning,tag,index]=activeCard()
  const [english,chinese]=lessons[index]
  const step=reviewing?reviewStep:state.step
  const size=reviewing?reviewing.length:20
  main.innerHTML=`<section class="panel flash"><div class="row"><button data-view="${reviewing?5:4}">← ${reviewing?'生词复习':course.units[state.round][1]}</button><b>${step+1} / ${size}</b></div><progress value="${step+1}" max="${size}"></progress>
    <h1 lang="en">${word}</h1><button class="sound" data-vocab="speak">${icon('sound')} /${course.sounds[word]}/</button>
    ${revealed?`<h2>${tag} · ${meaning||'结合例句理解'}</h2><button class="example" data-vocab="example">${icon('sound')} ${english}</button><p>${chinese}</p><div class="actions"><button data-vocab="hard">${reviewing?'还需复习':'不认识 · 加入生词本'}</button><button class="primary" data-vocab="easy">${reviewing?'已掌握':'认识'} ✓</button></div>`:'<p>想一想，它是什么意思？</p><div class="actions reveal"><button class="primary" data-vocab="reveal">查看释义和例句</button></div>'}</section>`
}
function markCard(easy){
  const [word,,,index]=activeCard()
  if(dictionary.has(word)&&!state.studied.includes(word)) state.studied.push(word)
  const total=reviewing?reviewing.length:20
  const round=state.round
  if(reviewing){
    const found=savedIndex(word)
    if(found>=0){
      const [item]=state.saved.splice(found,1)
      if(!easy) state.saved.push(item)
    }
    reviewStep++
  }else{
    if(!easy){
      const pos=course.labels[index].findIndex((item,pos)=>keyWord(index,pos)===word)
      remember([index,pos])
      notify('已加入生词本 · '+word)
    }
    state.step++
  }
  const finished=reviewing?reviewStep===total:state.step===20
  if(!reviewing&&finished){state.step=0;state.round=(round+1)%course.units.length}
  save()
  revealed=false
  stopPractice()
  if(!finished) return flashcard()
  main.innerHTML=`<section class="panel center"><img src="cat.svg" alt=""><h2>${total} 词${reviewing?'复习':'背诵'}完成！</h2><p>生词本还有 ${state.saved.length} 词</p><button data-view="5">查看生词本</button>${reviewing?'<button data-view="4">继续背词</button>':`<button class="primary" data-start="${course.groups[round][0]}">练本组句子 →</button><button data-round="${state.round}">下一组 20 词</button>`}</section>`
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button')
  if(!button||button.disabled) return
  const data=button.dataset
  if(data.round!==undefined){
    selectView(4)
    if(state.round!==+data.round) state.step=0
    state.round=+data.round
    reviewing=null
    revealed=false
    save()
    window.scrollTo(0,0)
    return flashcard()
  }
  if(data.pronounce!==undefined) return speak(words[+data.pronounce])
  if(data.keep!==undefined){
    const entry=[current,+data.keep]
    const saved=savedIndex(keyWord(...entry))
    if(saved<0) remember(entry)
    else {state.saved.splice(saved,1);save()}
    return draw()
  }
  if(data.hear!==undefined) return speak(keyWord(...state.saved[+data.hear]))
  if(data.forget!==undefined){state.saved.splice(+data.forget,1);save();return show(5)}
  switch(data.vocab){
    case 'review':reviewing=state.saved.slice(0,20);reviewStep=0;revealed=false;return flashcard()
    case 'reveal':revealed=true;return flashcard()
    case 'speak':return speak(activeCard()[0])
    case 'example':return speak(lessons[activeCard()[3]][0])
    case 'easy':return markCard(true)
    case 'hard':return markCard(false)
  }
})
