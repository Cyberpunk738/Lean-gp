import {firingSpectrum,engineMix,relativeVoice} from './audio-mix.js';
export function createAudio(){
 let ctx=null,master=null,voice=null,wind=null,road=null,scrub=null,enabled=true,status='idle',flyby=null,flybyPromise=null;
 const aiVoices=[],lastPass=new Map(),passSources=new Set();
 const set=(param,value,time=.06)=>param.setTargetAtTime(value,ctx.currentTime,time);
 function voiceNode(wave,spatial=false){
  const src=ctx.createOscillator(),g=ctx.createGain(),filter=ctx.createBiquadFilter(),pan=spatial?ctx.createStereoPanner():null;
  src.setPeriodicWave(wave);src.frequency.value=16;filter.type='lowpass';filter.frequency.value=1600;filter.Q.value=.6;g.gain.value=0;
  src.connect(filter);filter.connect(g);if(pan){g.connect(pan);pan.connect(master)}else g.connect(master);src.start();
  return {src,g,filter,pan};
 }
 function noiseNode(buffer,filterType,cutoff){
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  src.buffer=buffer;src.loop=true;f.type=filterType;f.frequency.value=cutoff;f.Q.value=.55;g.gain.value=0;
  src.connect(f);f.connect(g);g.connect(master);src.start();return {g,f};
 }
 function start(){
  if(ctx){ctx.resume().catch(()=>{});return}
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(!AudioContext){status='unsupported';return}
  ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;
  const compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-18;compressor.ratio.value=3;master.connect(compressor);compressor.connect(ctx.destination);
  const {real,imag}=firingSpectrum();const wave=ctx.createPeriodicWave(real,imag);
  voice=voiceNode(wave);
  const intake=ctx.createOscillator(),intakeGain=ctx.createGain(),intakeFilter=ctx.createBiquadFilter();
  intake.type='triangle';intake.frequency.value=64;intakeGain.gain.value=0;intakeFilter.type='bandpass';intakeFilter.frequency.value=1400;intakeFilter.Q.value=.7;intake.connect(intakeFilter);intakeFilter.connect(intakeGain);intakeGain.connect(master);intake.start();voice.intake=intake;voice.intakeGain=intakeGain;
  for(let i=0;i<3;i++)aiVoices.push(voiceNode(wave,true));
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);let seed=1337;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/4294967296*2-1}
  wind=noiseNode(buffer,'lowpass',1000);road=noiseNode(buffer,'lowpass',430);scrub=noiseNode(buffer,'bandpass',1600);
  ctx.resume().then(()=>status='running').catch(()=>status='suspended');
  // Public CC0 preview, trimmed and faded. Not the player engine loop.
  flybyPromise=fetch(import.meta.env.BASE_URL+'assets/audio/sportsbike-flyby.ogg')
    .then(r=>{if(!r.ok)throw Error('flyby '+r.status);return r.arrayBuffer()})
    .then(ab=>ctx.decodeAudioData(ab)).then(b=>flyby=b).catch(e=>console.warn('Flyby sample unavailable',e));
 }
 function update(b,running,opponents=[]){
  if(!ctx)return;
  set(master.gain,enabled&&running?.68:0,.09);
  const t=engineMix(b);
  set(voice.src.frequency,t.frequency,.035);set(voice.g.gain,t.volume,.045);set(voice.filter.frequency,t.cutoff,.06);
  set(voice.intake.frequency,t.frequency*4,.035);set(voice.intakeGain.gain,t.intake);
  set(wind.g.gain,t.wind,.09);set(wind.f.frequency,500+b.speed*20);set(road.g.gain,t.road);set(road.f.frequency,b.surface==='gravel'?1400:500);
  set(scrub.g.gain,t.scrub);
  const near=opponents.filter(e=>e.finish===null).map(e=>({entry:e,mix:relativeVoice(b,e.bike)})).sort((a,b)=>a.mix.distance-b.mix.distance);
  for(let i=0;i<aiVoices.length;i++){
   const v=aiVoices[i],other=near[i];
   if(!other||!running){set(v.g.gain,0);continue}
   const p=engineMix(other.entry.bike),m=other.mix;
   set(v.src.frequency,p.frequency*m.doppler);set(v.g.gain,m.gain*(.35+.65*other.entry.bike.throttle));
   set(v.pan.pan,m.pan);set(v.filter.frequency,Math.min(2200,p.cutoff));
  }
  if(!running||!enabled){for(const src of passSources){try{src.stop()}catch{}}passSources.clear();lastPass.clear();return}
  if(flyby&&passSources.size===0){
   for(const {entry,mix:m} of near){
    if(m.closing<10||m.distance>m.closing*2||m.distance<5||ctx.currentTime-(lastPass.get(entry.id)??-100)<12)continue;
    const source=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner();
    source.buffer=flyby;g.gain.value=.27;p.pan.value=m.pan*.55;source.connect(g);g.connect(p);p.connect(master);
    source.onended=()=>{passSources.delete(source);source.disconnect();g.disconnect();p.disconnect()};
    passSources.add(source);lastPass.set(entry.id,ctx.currentTime);source.start();break;
   }
  }
 }
 return {start,update,toggle(){enabled=!enabled;return enabled},get enabled(){return enabled},get status(){return status},get sampleReady(){return !!flyby}};
}
