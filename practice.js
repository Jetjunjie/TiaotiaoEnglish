const cloud=location.origin==='http://127.0.0.1:8787'||document.documentElement.dataset.speech==='azure'
let selectedVoice=Object.keys(voices)[0]
try{
  const saved=localStorage.getItem('tiaotiao-voice')
  if(Object.hasOwn(voices,saved)) selectedVoice=saved
}catch{}
let playback, session, resultText=''
function speechPanel(){
  if(!cloud) return '<div class="speech">本机朗读 · <a href="http://127.0.0.1:8787/">打开 Azure 音色与跟读版 ↗</a></div>'
  return `<div class="speech"><label>音色 <select id="speaker">${Object.entries(voices).map(([id,name])=>`<option value="${id}" ${id===selectedVoice?'selected':''}>${name}</option>`).join('')}</select></label>
    <button id="sample">${icon('sound')}试听</button><button id="record">${session?.label||'开始跟读'}</button>
    <button id="cancel" ${session?'':'hidden'}>取消</button></div>
    <div class="transcript" aria-live="polite"></div>`
}
function updateSpeech(){
  if(!find('#record')) return
  find('#record').textContent=session?.label||'开始跟读'
  find('#record').disabled=!!session&&!session.recording
  find('#cancel').hidden=!session
  find('.transcript').textContent=resultText
}
function stopPlayback(){
  window.speechSynthesis?.cancel()
  playback?.request.abort()
  playback?.audio.pause()
  if(playback?.url) URL.revokeObjectURL(playback.url)
  playback=null
}
function stopPractice(){
  stopPlayback()
  const previous=session
  session=null
  clearTimeout(previous?.timer)
  previous?.request.abort()
  previous?.stream?.getTracks().forEach(track=>track.stop())
  resultText=''
  updateSpeech()
}
async function speak(text){
  if(!cloud) return localSpeak(text)
  if(session) return notify('请先结束或取消跟读')
  stopPlayback()
  const job={audio:new Audio(),request:new AbortController()}
  playback=job
  try{
    const response=await fetch('/api/speak',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,voice:selectedVoice,speed:state.speed}),signal:job.request.signal})
    if(!response.ok) throw Error()
    const blob=await response.blob()
    if(job!==playback) return
    job.url=URL.createObjectURL(blob)
    job.audio.src=job.url
    await job.audio.play()
  }catch{
    if(job!==playback) return
    notify('Azure 朗读不可用，已改用本机语音')
    localSpeak(text)
  }
}
async function toWav(blob){
  const decoder=new OfflineAudioContext(1,1,16000)
  const decoded=await decoder.decodeAudioData(await blob.arrayBuffer())
  const samples=decoded.getChannelData(0).subarray(0,16000*18)
  const buffer=new ArrayBuffer(44+samples.length*2)
  const view=new DataView(buffer)
  const write=(offset,text)=>new Uint8Array(buffer,offset,text.length).set(new TextEncoder().encode(text))
  write(0,'RIFF')
  view.setUint32(4,buffer.byteLength-8,true)
  write(8,'WAVEfmt ')
  view.setUint32(16,16,true)
  view.setUint16(20,1,true)
  view.setUint16(22,1,true)
  view.setUint32(24,16000,true)
  view.setUint32(28,32000,true)
  view.setUint16(32,2,true)
  view.setUint16(34,16,true)
  write(36,'data')
  view.setUint32(40,buffer.byteLength-44,true)
  samples.forEach((value,pos)=>view.setInt16(44+pos*2,Math.max(-1,Math.min(1,value))*32767,true))
  return buffer
}
async function finish(record){
  if(!record||!record.recording||session!==record) return
  clearTimeout(record.timer)
  record.recording=false
  record.label='识别中…'
  resultText='正在识别英文并翻译成中文…'
  updateSpeech()
  try{
    const recorded=new Promise((resolve,reject)=>{
      record.recorder.onstop=resolve
      record.recorder.onerror=reject
    })
    record.recorder.stop()
    record.stream.getTracks().forEach(track=>track.stop())
    await recorded
    const body=await toWav(new Blob(record.chunks))
    if(session!==record) return
    const response=await fetch('/api/translate',{method:'POST',headers:{'Content-Type':'audio/wav'},body,signal:record.request.signal})
    if(!response.ok) throw Error()
    const result=await response.json()
    if(session===record) resultText=result.text?`你读的是：${result.text}\n中文翻译：${result.translation}`:'没有听清，请靠近麦克风再读一次。'
  }catch{
    if(session===record) resultText='未能完成识别，请确认录音清晰且 Azure 登录有效。'
  }finally{
    record.stream.getTracks().forEach(track=>track.stop())
    if(session===record){session=null;updateSpeech()}
  }
}
async function recordSpeech(){
  if(session) return finish(session)
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder) return notify('当前浏览器不支持录音，请使用新版 Chrome 或 Edge')
  if(!confirm('跟读最长 18 秒。结束后，录音会发送到 Azure Speech（美国东部）识别和翻译。本站不保存录音。是否开始？')) return
  stopPlayback()
  const record={label:'等待授权…',request:new AbortController(),chunks:[]}
  session=record
  resultText=''
  updateSpeech()
  try{
    record.stream=await navigator.mediaDevices.getUserMedia({audio:true})
    if(record!==session) return record.stream.getTracks().forEach(track=>track.stop())
    record.recorder=new MediaRecorder(record.stream)
    record.recorder.ondataavailable=event=>record.chunks.push(event.data)
    record.recorder.start()
    record.recording=true
    record.label='结束并翻译'
    resultText='正在录音，读完后点「结束并翻译」，或点取消丢弃。'
    record.timer=setTimeout(()=>finish(record),18000)
    updateSpeech()
  }catch{
    if(record!==session) return
    stopPractice()
    notify('无法录音，请检查麦克风权限')
  }
}
document.addEventListener('change',event=>{
  if(event.target.id!=='speaker') return
  stopPlayback()
  selectedVoice=event.target.value
  try{localStorage.setItem('tiaotiao-voice',selectedVoice)}catch{}
})
document.addEventListener('click',event=>{
  switch(event.target.closest('button')?.id){
    case 'sample':return speak('Hello! Let’s learn English together.')
    case 'record':return recordSpeech()
    case 'cancel':return stopPractice()
  }
})
window.addEventListener('pagehide',stopPractice)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&session) stopPractice()})
