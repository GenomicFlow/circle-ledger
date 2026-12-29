/* Generic file bookkeeping — sequence equivalence only, never molecule classification. */
(function(root){
"use strict";
const MAX_FILE=20*1024*1024,MAX_TOTAL=60*1024*1024,MAX_RECORDS=1000,MAX_FILES=50;
function assert(ok,m){if(!ok)throw Error(m)}
function sequence(s){assert(s.length>0&&s.length<=MAX_FILE,"Empty or oversized sequence.");assert(/^[ACGTRYSWKMBDHVN]+$/i.test(s),"Invalid DNA alphabet.");return s.toUpperCase()}
function* parseRecords(text){let t=text.replace(/^\uFEFF/,"").trimStart();
 if(t.startsWith(">")){
  let id=null,lines=[],ordinal=0;
  function flush(){let out={id,ordinal:++ordinal,format:"FASTA",topology:"unknown"};try{assert(id,"Missing FASTA identifier.");out.sequence=sequence(lines.join(""))}catch(e){out.error=e.message}return out}
  for(const line of t.split(/\r?\n/)){if(line.startsWith(">")){if(id!==null)yield flush();id=line.slice(1).trim().split(/\s+/)[0];lines=[]}else if(line.trim())lines.push(line.trim())}
  if(id!==null)yield flush();return;
 }
 if(!/^LOCUS\s/.test(t))throw Error("Expected FASTA or GenBank.");
 let ordinal=0,record=null;
 for(const line of t.split(/\r?\n/)){
  if(/^LOCUS\s/.test(line)){
   if(record)yield {...record,lines:undefined,error:"Missing GenBank terminator."};
   const m=/\b(circular|linear)\b/i.exec(line),l=/\b(\d+)\s+bp\b/i.exec(line);
   record={id:line.trim().split(/\s+/)[1]||"",ordinal:++ordinal,format:"GenBank",topology:m?m[1].toLowerCase():"unknown",declared:l?Number(l[1]):null,origin:false,lines:[]};
   continue
  }
  if(!record)continue;
  if(/^ORIGIN\b/.test(line)){record.origin=true;continue}
  if(/^\/\/\s*$/.test(line)){
   const out={id:record.id,ordinal:record.ordinal,format:record.format,topology:record.topology};
   try{assert(record.origin,"GenBank ORIGIN missing.");out.sequence=sequence(record.lines.join(""));out.lengthCheck=record.declared===null?"not supplied":record.declared===out.sequence.length?"pass":"mismatch"}catch(e){out.error=e.message}
   yield out;record=null;continue
  }
  if(record.origin)record.lines.push(line.replace(/^\s*\d+\s*/,"").replace(/\s+/g,""))
 }
 if(record)yield {id:record.id,ordinal:record.ordinal,format:"GenBank",topology:record.topology,error:"Missing GenBank terminator."}
}
async function rawHash(s){const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("")}
async function run(files,engine,onProgress=()=>{}){
 assert(files.length>0&&files.length<=MAX_FILES,"Choose 1–50 files.");
 assert(files.reduce((a,f)=>a+f.size,0)<=MAX_TOTAL,"Combined file size exceeds 60 MB.");
 const rows=[],errors=[];let total=0,truncated=false;
 for(let f of files){if(f.size>MAX_FILE){errors.push({file:f.name,error:"File exceeds 20 MB."});continue}
  try{for(const r of parseRecords(await f.text())){if(total>=MAX_RECORDS){truncated=true;break}total++;
    const row={file:f.name,id:r.id,record:r.ordinal,format:r.format,declaredTopology:r.topology,length:r.sequence?.length??null,lengthCheck:r.lengthCheck??"not supplied",raw_sha256:null,circular_representation_sha256:null,representationStatus:"not calculated",error:r.error??null};
    if(r.sequence&&!r.error){try{row.raw_sha256=await rawHash(r.sequence);if(r.topology==="linear"){row.representationStatus="not applied — declared linear"}else{row.circular_representation_sha256=await engine.fingerprint(r.sequence);row.representationStatus=r.topology==="circular"?"declared circular; metadata only":"unknown topology — circle assumed for comparison"}}catch(e){row.error=e.message}}
    rows.push(row);if(total%20===0)onProgress({records:total,files:files.length})
   }
  }catch(e){errors.push({file:f.name,error:e.message})}
  onProgress({records:total,files:files.length})
  if(truncated)break
 }
 const groups=new Map();
 for(const r of rows){r.group=null;if(r.circular_representation_sha256&&!r.error){let key=r.circular_representation_sha256;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}}
 let duplicateGroups=0,groupIndex=0,extraRecords=0;
 for(const members of groups.values()){if(members.length>1){let g="G"+String(++groupIndex).padStart(3,"0");for(const r of members)r.group=g;duplicateGroups++;extraRecords+=members.length-1}}
 return {software:"CircleLedger Studio",reference:"https://github.com/GenomicFlow/circle-ledger",engine:engine.kind,method:"Exact representation equivalence under a circle assumption; no physical topology or biological identity inferred.",limits:{maxFiles:MAX_FILES,maxFileBytes:MAX_FILE,maxTotalBytes:MAX_TOTAL,maxRecords:MAX_RECORDS},truncated,summary:{records:rows.length,valid:rows.filter(r=>!r.error).length,recordErrors:rows.filter(r=>r.error).length,fileErrors:errors.length,duplicateGroups,extraRecords},rows,errors}
}
const api={parseRecords,run,MAX_FILE,MAX_TOTAL,MAX_RECORDS,MAX_FILES};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CircleLedgerBatch=api;
})(globalThis);
