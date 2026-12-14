import {cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
const tag=process.argv[2];
if(!/^[a-zA-Z0-9._-]{1,48}$/.test(tag??'')||/^[.]/.test(tag))throw new Error('Provide a browser build tag.');
const root=new URL('../',import.meta.url),out=new URL('releases/'+tag+'/',root);
const sources=await readdir(root,{withFileTypes:true});
await mkdir(new URL('courses/',out),{recursive:true});
await Promise.all(sources.filter(x=>x.isFile()&&x.name.endsWith('.mjs')).map(async({name})=>{
 const from=new URL(name,root),to=new URL(name,out);
 const source=await readFile(from,'utf8');
 // Shared authored assets stay single-copy at the repository root.
 let code=source.replaceAll("'./golf-render-lab/","'../../golf-render-lab/")
                 .replaceAll('"./golf-render-lab/','"../../golf-render-lab/');
 if(name==='course-registry.mjs'){
  const asset="./courses/'+id+'.relief.json";
  if(code.split(asset).length!==2)throw new Error('Unexpected relief asset loader.');
  code=code.replace(asset,"../../courses/'+id+'.relief.json");
 }
 if(code===source)await cp(from,to);else await writeFile(to,code);
}));
for(const name of (await readdir(new URL('courses/',root))).filter(x=>x.endsWith('.mjs'))){
 const from=new URL('courses/'+name,root),to=new URL('courses/'+name,out);
 if(name!=='source-terrain.mjs'){await cp(from,to);continue;}
 const code=await readFile(from,'utf8'),asset='new URL(id+suffix,import.meta.url)';
 if(code.split(asset).length!==2)throw new Error('Unexpected survey asset loader.');
 await writeFile(to,code.replace(asset,"new URL('../../../courses/'+id+suffix,import.meta.url)"));
}
console.log('Versioned browser module graph created: releases/'+tag+'/');
