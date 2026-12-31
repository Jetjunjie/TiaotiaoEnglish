const sdk = require('microsoft-cognitiveservices-speech-sdk')
const {AzureCliCredential,ManagedIdentityCredential} = require('@azure/identity')
const subscription = process.env.AZURE_SUBSCRIPTION_ID
const region = process.env.SPEECH_REGION || 'eastus'
const resource = `/subscriptions/${subscription}/resourceGroups/${process.env.SPEECH_GROUP}/providers/Microsoft.CognitiveServices/accounts/${process.env.SPEECH_ACCOUNT}`
const credential = process.env.SITE_ORIGIN ? new ManagedIdentityCredential() : new AzureCliCredential({subscription})
let cached
async function authorization(){
  if(!subscription || !process.env.SPEECH_GROUP || !process.env.SPEECH_ACCOUNT) throw Error('Missing Azure Speech configuration')
  if(!cached || cached.expiresOnTimestamp < Date.now()+120000){
    cached = await credential.getToken('https://cognitiveservices.azure.com/.default')
  }
  return `aad#${resource}#${cached.token}`
}
async function synth(text,voice,speed){
  const config=sdk.SpeechConfig.fromAuthorizationToken(await authorization(),region)
  config.speechSynthesisOutputFormat=sdk.SpeechSynthesisOutputFormat.Riff16Khz16BitMonoPcm
  const speaker=new sdk.SpeechSynthesizer(config,null)
  const escaped=text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const ssml=`<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice name="${voice}"><prosody rate="${Math.round(speed*100)-100}%">${escaped}</prosody></voice></speak>`
  try{
    const result=await new Promise((resolve,reject)=>speaker.speakSsmlAsync(ssml,resolve,reject))
    if(!result.audioData?.byteLength) throw Error(result.errorDetails||'No audio')
    return Buffer.from(result.audioData)
  }finally{speaker.close()}
}
async function translate(wav){
  const config=sdk.SpeechTranslationConfig.fromAuthorizationToken(await authorization(),region)
  config.speechRecognitionLanguage='en-US'
  config.addTargetLanguage('zh-Hans')
  const audio=sdk.AudioConfig.fromWavFileInput(wav)
  const recognizer=new sdk.TranslationRecognizer(config,audio)
  try{
    const result=await new Promise((resolve,reject)=>recognizer.recognizeOnceAsync(resolve,reject))
    if(result.reason===sdk.ResultReason.NoMatch) return {text:'',translation:''}
    if(result.reason!==sdk.ResultReason.TranslatedSpeech) throw Error(result.errorDetails||'No translation')
    return {text:result.text,translation:result.translations.get('zh-Hans')}
  }finally{recognizer.close();audio.close()}
}
module.exports={synth,translate}
async function check(){
  const config=sdk.SpeechConfig.fromAuthorizationToken(await authorization(),region)
  const speaker=new sdk.SpeechSynthesizer(config,null)
  try{
    const result=await speaker.getVoicesAsync()
    console.log(result.voices?.filter(voice=>/Xiaoxiao|AnaNeural|Maisie|RyanNeural|YanNeural|LunaNeural|Xiaoshuang|Xiaoyou/.test(voice.shortName)).map(voice=>voice.shortName))
  }finally{speaker.close()}
  for(const voice of process.argv.slice(2)){
    const wav=await synth('I need to be here every day.',voice,.85)
    console.log(voice,wav.length,await translate(wav))
  }
}
if(require.main===module) check().catch(error=>{
  console.error(String(error).replace(/aad#\S+|eyJ\S+/g,'[redacted]').slice(0,240))
  process.exitCode=1
})
