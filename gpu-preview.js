/* CircleLedger experimental WebGPU rendering of supplied coordinate geometry only. */
(function(root){
"use strict";
const TAU=Math.PI*2;
const WGSLSOURCE=`
struct Params { rotation: f32, tilt: f32, zoom: f32, aspect: f32 };
@group(0) @binding(0) var<uniform> p: Params;
struct Input { @location(0) pos: vec3f, @location(1) normal: vec3f, @location(2) color: vec3f };
struct Out { @builtin(position) clip: vec4f, @location(0) normal: vec3f, @location(1) color: vec3f };
fn spin(v:vec3f)->vec3f{
 let x=v.x*cos(p.rotation)-v.y*sin(p.rotation);
 let y=v.x*sin(p.rotation)+v.y*cos(p.rotation);
 return vec3f(x,y*cos(p.tilt)-v.z*sin(p.tilt),y*sin(p.tilt)+v.z*cos(p.tilt));
}
@vertex fn vs(v:Input)->Out{
 var o:Out;
 let pos=spin(v.pos)*p.zoom;
 let perspective=1.0+pos.z*0.17;
 o.clip=vec4f(pos.x*perspective, -pos.y*p.aspect*perspective,0.5-pos.z*0.25,1.0);
 o.normal=spin(v.normal); o.color=v.color; return o;
}
@fragment fn fs(v:Out)->@location(0) vec4f{
 let n=normalize(v.normal);
 let k=normalize(vec3f(-0.45,-0.45,0.78));
 let r=normalize(vec3f(0.65,0.25,0.72));
 let view=vec3f(0.0,0.0,1.0);
 let diffuse=max(dot(n,k),0.0);
 let fill=max(dot(n,r),0.0);
 let gloss=pow(max(dot(n,normalize(k+view)),0.0),24.0);
 let gloss2=pow(max(dot(n,normalize(r+view)),0.0),44.0);
 let edge=pow(1.0-max(dot(n,view),0.0),3.0)*fill;
 let linear=v.color*(0.16+0.70*diffuse+0.27*fill)+vec3f(0.72,0.90,1.0)*(0.65*gloss+0.3*gloss2+0.17*edge);
 return vec4f(clamp(linear,vec3f(0.0),vec3f(1.0)),1.0);
}
`;
function makeMesh(arcs=[]){
 const vertices=[];
 function band(from,to,r,radial,height,zbase,color,segments,sides){
  function point(a,b){const cb=Math.cos(b),sb=Math.sin(b),ca=Math.cos(a),sa=Math.sin(a);
   return [(r+radial*cb)*ca,(r+radial*cb)*sa,zbase+height*sb,cb*ca,cb*sa,sb,...color]}
  for(let i=0;i<segments;i++){let a=from+(to-from)*i/segments,b=from+(to-from)*(i+1)/segments;
   for(let j=0;j<sides;j++){let x=TAU*j/sides,y=TAU*(j+1)/sides;
    let u=point(a,x),v=point(b,x),w=point(b,y),t=point(a,y);vertices.push(...u,...v,...w,...u,...w,...t)}}
 }
 band(0,TAU,.56,.071,.071,0,[.22,.44,.60],180,32);
 for(const a of arcs.slice(0,250)){
  if(!Number.isFinite(a.from)||!Number.isFinite(a.to)||a.to<=a.from||a.to-a.from>TAU+.00001)continue;
  const col=a.color.match(/^#([0-9a-f]{6})$/i);if(!col)continue;const rgb=[0,2,4].map(i=>parseInt(col[1].slice(i,i+2),16)/255);
  const radius=.56+.071+.03+Math.min(2,Math.max(0,a.lane|0))*.033;
  const tube=a.active?.024:.018;
  band(a.from,a.to,radius,tube,tube,.045,rgb,Math.max(2,Math.ceil((a.to-a.from)/.03)),12);
 }
 return new Float32Array(vertices);
}
async function createRenderer(canvas, onLost){
 if(!globalThis.navigator?.gpu)throw Error("WebGPU API unavailable in this browser.");
 const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("No compatible GPU adapter was returned.");
 const device=await adapter.requestDevice();
 const context=canvas.getContext("webgpu");if(!context){device.destroy();throw Error("WebGPU canvas unavailable.")}
 const format=navigator.gpu.getPreferredCanvasFormat();let destroyed=false,meshBuffer=null,count=0;
 try{
  context.configure({device,format,alphaMode:"opaque"});
  let shader=device.createShaderModule({code:WGSLSOURCE,label:"CircleLedger geometry lighting"});
  const info=await shader.getCompilationInfo();let errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(x=>x.message).join("; "));
  const pipeline=await device.createRenderPipelineAsync({
    label:"CircleLedger visual mesh",
    layout:"auto",vertex:{module:shader,entryPoint:"vs",buffers:[{arrayStride:36,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32x3"}]}]},
    fragment:{module:shader,entryPoint:"fs",targets:[{format}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:true,depthCompare:"less"}
  });
  const uniform=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const depth=device.createTexture({size:[canvas.width,canvas.height],format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT});
  const bindings=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniform}}]});
  device.lost.then(info=>{if(!destroyed)onLost?.("GPU device lost: "+(info.message||"Unavailable"));});
  device.addEventListener("uncapturederror",e=>{if(!destroyed)onLost?.("GPU error: "+e.error.message);});
  return {
   setGeometry(arcs){if(destroyed)return;let v=makeMesh(arcs);meshBuffer?.destroy();meshBuffer=device.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});device.queue.writeBuffer(meshBuffer,0,v);count=v.length/9;},
   draw(rotation,tilt,zoom){if(destroyed||!meshBuffer)return;device.queue.writeBuffer(uniform,0,new Float32Array([rotation,tilt,Math.min(1.12,zoom,0.94/(Math.max(0.65,Math.cos(tilt))*.82*canvas.width/canvas.height)),canvas.width/canvas.height]));
    let encoder=device.createCommandEncoder();let pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:"clear",storeOp:"store",clearValue:{r:.025,g:.05,b:.09,a:1}}],depthStencilAttachment:{view:depth.createView(),depthLoadOp:"clear",depthStoreOp:"store",depthClearValue:1}});
    pass.setPipeline(pipeline);pass.setBindGroup(0,bindings);pass.setVertexBuffer(0,meshBuffer);pass.draw(count);pass.end();device.queue.submit([encoder.finish()]);},
   async ready(){await device.queue.onSubmittedWorkDone()},
   destroy(){if(destroyed)return;destroyed=true;meshBuffer?.destroy();uniform.destroy();depth.destroy();context.unconfigure();device.destroy();}
  }
 }catch(e){try{context.unconfigure();device.destroy()}catch{}throw e}
}
const api={makeMesh,createRenderer,WGSLSOURCE};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CircleLedgerGPU=api;
})(globalThis);
