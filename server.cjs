const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {synth,translate}=require('./speech.cjs')
const voices=require('./voices.js')
const host='127.0.0.1:8787'
const origin=process.env.SITE_ORIGIN||`http://${host}`
const files={'index.html':'text/html','style.css':'text/css','cat.svg':'image/svg+xml','forest.svg':'image/svg+xml','lessons.js':'text/javascript','voices.js':'text/javascript','app.js':'text/javascript','practice.js':'text/javascript'}
const cache=new Map()
files['course.js']='text/javascript'
files['study.js']='text/javascript'
let active=0
let requests=[]
http.createServer(async(req,res)=>{
  const send=(status,type,body)=>{
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
    res.end(body)
  }
  const fail=status=>send(status,'text/plain','Speech request unavailable')
  if(req.headers.host!==host) return fail(403)
  const name=req.url==='/'?'index.html':req.url.slice(1)
  if(req.method==='GET'&&Object.hasOwn(files,name)){
    const file=fs.readFileSync(path.join(__dirname,name))
    return send(200,files[name],name==='index.html'?file.toString().replace('<html ','<html data-speech="azure" '):file)
  }
  if(req.method!=='POST'||req.headers.origin!==origin||!['api/speak','api/translate'].includes(name)) return fail(403)
  const tts=name==='api/speak'
  if(req.headers['content-type']!==(tts?'application/json':'audio/wav')) return fail(415)
  requests=requests.filter(time=>Date.now()-time<60000)
  if(active>=5||requests.length>=100) return fail(429)
  requests.push(Date.now())
  active++
  try{
    let length=0
    const chunks=[]
    for await(const chunk of req){
      length+=chunk.length
      if(length>(tts?2048:640044)) return fail(413)
      chunks.push(chunk)
    }
    const body=Buffer.concat(chunks)
    if(!tts){
      if(length<44||body.toString('ascii',0,4)!=='RIFF'||body.readUInt32LE(24)!==16000||body.readUInt16LE(22)!==1||body.readUInt16LE(34)!==16) return fail(400)
      return send(200,'application/json',JSON.stringify(await translate(body)))
    }
    const {text,voice,speed}=JSON.parse(body)
    if(typeof text!=='string'||!text.trim()||text.length>400||!Object.hasOwn(voices,voice)||![.65,.85,1].includes(speed)) return fail(400)
    const key=JSON.stringify([voice,speed,text])
    if(!cache.has(key)){
      const audio=await synth(text,voice,speed)
      if(cache.size>=120) cache.delete(cache.keys().next().value)
      cache.set(key,audio)
    }
    send(200,'audio/wav',cache.get(key))
  }catch(error){fail(error instanceof SyntaxError?400:502)}finally{active--}
}).listen(8787,'127.0.0.1',()=>console.log(`Tiaotiao English: http://${host}`))
