// Standard gamepad layout. Read once per rendered frame; edge actions never repeat
// during multiple fixed physics steps. Rescale outside the stick deadzone.
export function readGamepad(pad,previous=[]){
 const blank={steer:0,throttle:0,brake:0,rearBrake:0,buttons:[],actions:[]};
 if(!pad?.connected||pad.mapping!=='standard')return blank;
 const value=i=>Math.max(0,Math.min(1,Number(pad.buttons[i]?.value)||0));
 const buttons=Array.from({length:17},(_,i)=>Boolean(pad.buttons[i]?.pressed||value(i)>.5));
 const x=Math.max(-1,Math.min(1,Number(pad.axes[0])||0)),deadzone=.13;
 const steer=Math.abs(x)<=deadzone?0:Math.sign(x)*(Math.abs(x)-deadzone)/(1-deadzone);
 const actions=Object.entries({1:'reset',3:'camera',4:'down',5:'up',9:'pause',8:'auto'}).filter(([i])=>buttons[i]&&!previous[i]).map(([,action])=>action);
 return {steer,throttle:value(7),brake:value(6),rearBrake:value(0),buttons,actions};
}

// A key tap requests a modest lean; a sustained press progressively unlocks
// the full range. Analogue sticks bypass this keyboard-only conditioning.
export function keyboardSteer(previous,direction,speed,dt){
 const target=Math.sign(direction),same=target!==0&&Math.sign(previous)===target;
 if(!target)return previous*Math.exp(-10*dt);
 const start=same?Math.abs(previous):0;
 const rise=(.95+1.15*(1-Math.min(1,Math.max(0,speed)/65)));
 const value=Math.min(1,start+rise*dt);
 return target*value;
}
export function steeringCommand(keyboard,analog){
 const shaped=Math.sign(keyboard)*Math.pow(Math.abs(keyboard),1.25);
 return Math.max(-1,Math.min(1,shaped+analog));
}
