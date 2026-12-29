"use strict";
importScripts("rust-engine.js","batch-core.js");
self.onmessage=async e=>{
 try{
  const engine=await self.CircleLedgerRust.load();
  const result=await self.CircleLedgerBatch.run(e.data.files,engine,p=>self.postMessage({type:"progress",...p}));
  self.postMessage({type:"done",result});
 }catch(err){self.postMessage({type:"error",message:err.message||String(err)})}
};
