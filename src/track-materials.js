import { PBRMaterial, DynamicTexture, Texture, Color3, MeshBuilder, ShaderMaterial } from '@babylonjs/core';
import { seeded } from './track-layout.js';
// Original seam-free procedural road maps, generated offline in the browser, in metre-scale UVs.
export function roadMaterial(scene,mat,name,color,roughness){
 const size=256,seed=seeded(name==='asphalt'?8723:4197),height=new Float32Array(size*size);
 for(let i=0;i<height.length;i++)height[i]=seed();
 const albedo=new DynamicTexture(name+' color',{width:size,height:size},scene,true);
 const normal=new DynamicTexture(name+' normal',{width:size,height:size},scene,true);
 const a=albedo.getContext(),n=normal.getContext(),p=a.createImageData(size,size),q=n.createImageData(size,size);
 const h=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
 const rgb=color.match(/\w\w/g).map(v=>parseInt(v,16));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  const gx=x/16,gy=y/16,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
  const hash=(xx,yy)=>h((xx%16+16)%16*13,(yy%16+16)%16*13);
  const coarse=((1-fy)*((1-fx)*hash(ix,iy)+fx*hash(ix+1,iy))+fy*((1-fx)*hash(ix,iy+1)+fx*hash(ix+1,iy+1))-.5)*2;
  const fine=(h(x,y)-.5)*roughness;
  for(let k=0;k<3;k++)p.data[i+k]=rgb[k]+fine+coarse*5;
  p.data[i+3]=255;
  let dx=(h(x+1,y)-h(x-1,y))*.36,dy=(h(x,y+1)-h(x,y-1))*.36;
  const len=Math.hypot(dx,dy,1);q.data[i]=128+127*dx/len;q.data[i+1]=128+127*dy/len;q.data[i+2]=128+127/len;q.data[i+3]=255;
 }
 a.putImageData(p,0,0);n.putImageData(q,0,0);
 for(const t of [albedo,normal]){t.wrapU=Texture.WRAP_ADDRESSMODE;t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.update();}
 mat.diffuseColor=Color3.White();mat.diffuseTexture=albedo;mat.bumpTexture=normal;mat.bumpTexture.level=.38;mat.specularColor=new Color3(.06,.06,.06);mat.specularPower=24;
 return {albedo,normal};
}
export function createSky(scene){
 const sky=MeshBuilder.CreateSphere('daylight sky',{diameter:3400,segments:20,sideOrientation:2},scene);
 const photo=new Texture(import.meta.env.BASE_URL+'assets/scenery/kloppenheim_sky.webp',scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);photo.wrapU=Texture.WRAP_ADDRESSMODE;photo.wrapV=Texture.CLAMP_ADDRESSMODE;
 const shader=new ShaderMaterial('photographic daylight',scene,{
  vertexSource:`
  precision highp float;
  attribute vec3 position;
  uniform mat4 worldViewProjection;
  varying vec3 vPosition;
  void main(){vPosition=position;gl_Position=worldViewProjection*vec4(position,1.0);}
  `,
  fragmentSource:`
  precision highp float;
  varying vec3 vPosition;uniform sampler2D panorama;uniform float photoReady;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  float fbm(vec2 p){return noise(p)*.55+noise(p*2.03)*.27+noise(p*4.1)*.13+noise(p*8.2)*.05;}
  void main(){
   vec3 d=normalize(vPosition);float height=max(0.,d.y);
   vec3 c=mix(vec3(.74,.81,.84),vec3(.24,.48,.69),pow(height,.5));
   vec2 uv=d.xz/(height+.22)*3.0;
   float cloud=smoothstep(.51,.71,fbm(uv))*smoothstep(.025,.20,height);
   c=mix(c,vec3(.9,.92,.92),cloud*.83);
   float sun=pow(max(0.,dot(d,normalize(vec3(-.55,.65,.4)))),64.);
   c+=vec3(.12,.10,.07)*sun;
   if(photoReady>.5){
    float u=atan(d.z,d.x)/6.2831853+.5;float v=.5+asin(clamp(d.y,0.,1.))/3.14159265;
    vec3 image=texture2D(panorama,vec2(u,v)).rgb;
    c=mix(vec3(.66,.76,.82),image,smoothstep(0.,.045,d.y));
   }
   gl_FragColor=vec4(c,1.);
  }`
 },{attributes:['position'],uniforms:['worldViewProjection','photoReady'],samplers:['panorama']});
 shader.setTexture('panorama',photo);shader.setFloat('photoReady',0);sky.metadata={photoReady:false};
 photo.onLoadObservable.addOnce(()=>{shader.setFloat('photoReady',1);sky.metadata.photoReady=true;});
 shader.backFaceCulling=false;shader.disableDepthWrite=true;sky.material=shader;sky.isPickable=false;sky.infiniteDistance=true;sky.alwaysSelectAsActiveMesh=true;sky.renderingGroupId=0;
 return sky;
}

// Official CC0 scanned maps bundled in the game. Keep a cheap diffuse-only
// material for the performance preset and a metallic/roughness PBR material.
export function scannedSurface(scene,standard,asset,tint='#ffffff'){
 const pbr=new PBRMaterial(asset+' scanned',scene);pbr.albedoColor=Color3.FromHexString(tint).toLinearSpace();
 pbr.metallic=0;pbr.roughness=.91;pbr.backFaceCulling=false;pbr.environmentIntensity=.35;
 const maps={standard,pbr,ready:false,color:null,normal:null,arm:null};
 function load(key,linear){
  return new Promise((resolve,reject)=>{
   const t=new Texture(import.meta.env.BASE_URL+'assets/materials/'+asset+'_'+key+'.webp',scene,false,true,Texture.TRILINEAR_SAMPLINGMODE,()=>resolve(t),(_,e)=>reject(e??new Error(asset+' '+key)));
   t.gammaSpace=!linear;t.wrapU=Texture.WRAP_ADDRESSMODE;t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;
  });
 }
 maps.promise=Promise.all([load('diff',false),load('nor_gl',true),load('arm',true)]).then(([color,normal,arm])=>{
  maps.color=color;maps.normal=normal;maps.arm=arm;
  standard.diffuseColor=Color3.FromHexString(tint);standard.diffuseTexture=color;standard.bumpTexture=null;
  pbr.albedoTexture=color;pbr.bumpTexture=normal;pbr.bumpTexture.level=.58;
  pbr.metallicTexture=arm;pbr.useAmbientOcclusionFromMetallicTextureRed=true;pbr.useRoughnessFromMetallicTextureGreen=true;pbr.useMetallnessFromMetallicTextureBlue=true;pbr.useRoughnessFromMetallicTextureAlpha=false;
  pbr.invertNormalMapY=true;maps.ready=true;return maps;
 });
 return maps;
}
