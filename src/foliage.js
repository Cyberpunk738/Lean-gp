import {Mesh,VertexData,ShaderMaterial,Texture,Vector3} from '@babylonjs/core';
// Three pre-rendered views of the licensed broadleaf tree. Each tree is a
// camera-facing, alpha-tested quad; three batched draws regardless of count.
export function createFoliage(scene,trees){
 const meshes=[],materials=[],textures=[];
 for(let variant=0;variant<3;variant++){
  const p=[],u=[],colors=[],indices=[];
  for(const t of trees.filter(t=>t.tone===variant)){
   const base=p.length/3,size=t.h*5.2/4.564,wide=size*(.92+.16*Math.sin(t.angle));
   for(let i=0;i<4;i++){
    p.push(t.x,t.y,t.z);u.push(i%2,Math.floor(i/2));colors.push(wide,size,.83+.17*Math.cos(t.angle),1);
   }
   indices.push(base,base+1,base+2,base+1,base+3,base+2);
  }
  if(!p.length)continue;
  const mesh=new Mesh('broadleaf impostors '+variant,scene),v=new VertexData();v.positions=p;v.uvs=u;v.colors=colors;v.indices=indices;v.applyToMesh(mesh);
  const tex=new Texture(import.meta.env.BASE_URL+'assets/scenery/broadleaf_'+variant+'.webp',scene,false,true,Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;textures.push(tex);
  const shader=new ShaderMaterial('tree impostor '+variant,scene,{
   vertexSource:`
   precision highp float;
   attribute vec3 position;attribute vec2 uv;attribute vec4 color;
   uniform mat4 worldViewProjection;uniform vec3 eye;
   varying vec2 vUV;varying float vDistance;varying float vTint;
   void main(){
    vec3 d=eye-position;vec2 horizontal=d.xz;vec2 n=horizontal/max(length(horizontal),.001);
    vec3 right=vec3(n.y,0.,-n.x);
    vec3 world=position+right*(uv.x-.5)*color.x+vec3(0.,(uv.y-.061)*color.y,0.);
    vUV=uv;vDistance=length(d);vTint=color.z;
    gl_Position=worldViewProjection*vec4(world,1.);
   }`,
   fragmentSource:`
   precision highp float;uniform sampler2D foliage;
   varying vec2 vUV;varying float vDistance;varying float vTint;
   void main(){vec4 c=texture2D(foliage,vUV);if(c.a<.37)discard;
   float visible=exp(-pow(vDistance*.00085,2.));
   gl_FragColor=vec4(mix(vec3(.66,.76,.82),c.rgb*(.88+.12*vTint),visible),1.);}
   `
  },{attributes:['position','uv','color'],uniforms:['worldViewProjection','eye'],samplers:['foliage']});
  shader.setTexture('foliage',tex);shader.setVector3('eye',Vector3.Zero());shader.backFaceCulling=false;materials.push(shader);
  mesh.material=shader;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.freezeWorldMatrix();meshes.push(mesh);
 }
 const before=scene.onBeforeRenderObservable.add(()=>{const eye=scene.activeCamera?.globalPosition??Vector3.Zero();for(const m of materials)m.setVector3('eye',eye);});
 return {meshes,textures,isReady:()=>textures.length>0&&textures.every(t=>t.isReady())&&meshes.every(m=>m.isReady(true)),dispose(){scene.onBeforeRenderObservable.remove(before);for(const m of meshes)m.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();}};
}
