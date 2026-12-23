import {clamp} from './physics.js';
// Balanced mode takes deliberate, infrequent steps; fixed quality/performance presets stay fixed.
export function nextResolutionScale(scale,fps){
 if(!Number.isFinite(fps)||fps<=0)return scale;
 if(fps<22)return clamp(scale+.32,1,2.4);
 if(fps<38)return clamp(scale+.18,1,2.4);
 if(fps>58)return clamp(scale-.08,1,2.4);
 return scale;
}
