/** Procedural audio placeholder. No third-party recordings; intentionally not a measured V4 sample set. */
export function createAudio(){
 let ctx=null,master=null,osc=[],wind=null,windGain=null,enabled=true;
 function start(){
  if(ctx){ctx.resume().catch(()=>{});return}
  const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;
  ctx=new AudioContext();master=ctx.createGain();master.gain.value=.15;master.connect(ctx.destination);
  const lowpass=ctx.createBiquadFilter();lowpass.type='lowpass';lowpass.frequency.value=1400;lowpass.Q.value=.6;lowpass.connect(master);
  for(let i=1;i<=3;i++){const src=ctx.createOscillator(),g=ctx.createGain();src.type=i===1?'triangle':'sine';src.frequency.value=60*i;g.gain.value=.08/i;src.connect(g);g.connect(lowpass);src.start();osc.push({src,g,i})}
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const data=buffer.getChannelData(0);let seed=1337;
  for(let i=0;i<data.length;i++){seed=(seed*1664525+1013904223)>>>0;data[i]=seed/4294967296*2-1}
  wind=ctx.createBufferSource();wind.buffer=buffer;wind.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=900;windGain=ctx.createGain();windGain.gain.value=0;wind.connect(filter);filter.connect(windGain);windGain.connect(master);wind.start();ctx.resume().catch(()=>{});
 }
 function update(b,running){
  if(!ctx)return;const now=ctx.currentTime;
  master.gain.setTargetAtTime(enabled&&running?.24:0,now,.08);
  const base=b.rpm/60*2;
  for(const {src,g,i} of osc){src.frequency.setTargetAtTime(base*i,now,.045);g.gain.setTargetAtTime((.04+.18*b.throttle)/i,now,.055)}
  windGain.gain.setTargetAtTime(Math.min(.2,(b.speed/95)**2*.2),now,.09);
 }
 return {start,update,toggle(){enabled=!enabled;return enabled},get enabled(){return enabled}};
}
