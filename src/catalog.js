export const models = [
 ...['魚妹','小塗','鋒兄','牙妹'].map((name,i)=>({id:i+1,name:`${name} · 原版`,format:'GLB',url:`/models/${i+1}/base_basic_pbr.glb`,preview:`/models/${i+1}/preview.webp`})),
 ...[['Yamei','牙妹'],['Gugugaga-pose','Gugugaga'],['Miabyby-pose','Miabyby'],['Dpskmusume','Dpskmusume'],['Yumei-pose','魚妹'],['fengbro-pose','鋒兄'],['Tu-pose','小塗'],['Miabubu-pose','Miabubu'],['gptmusume-pose','GPT 娘']].map(([file,name],i)=>({id:i+5,name,format:'FBX',url:`/models/fbx/${file}.fbx`}))
];
export const performanceModelIds=[10,5,11,9];
export const modelById=id=>models.find(m=>m.id===id);
