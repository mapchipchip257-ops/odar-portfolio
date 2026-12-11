const MAX_AGE=90*60*1000;
let cached;
export function latestSample(series,now=Date.now()){
 const rows=series.find(s=>s.name==='Roblox Global CCUs')?.data;
 if(!rows||typeof rows!=='object')throw Error('Missing Roblox series');
 const samples=Object.entries(rows).map(([date,playing])=>({playing,sampledAt:Date.parse(date.replace(' ','T')+'Z')}))
  .filter(s=>Number.isSafeInteger(s.playing)&&s.playing>0&&Number.isFinite(s.sampledAt)&&s.sampledAt<=now&&now-s.sampledAt<=MAX_AGE)
  .sort((a,b)=>b.sampledAt-a.sampledAt);
 if(!samples.length)throw Error('No recent platform sample');
 return samples[0];
}
export default async function handler(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
 try{
  const now=Date.now();
  if(!cached||now-cached.fetchedAt>60000){
   const url=new URL('https://romonitorstats.com/api/v1/charts/get');
   url.searchParams.set('name','platform-ccus');url.searchParams.set('timeslice','half-hourly');
   url.searchParams.set('start',new Date(now-86400000).toISOString().slice(0,10)+'T00:00:00.000Z');
   url.searchParams.set('ends',new Date(now).toISOString().slice(0,10)+'T23:59:59.999Z');
   const response=await fetch(url,{signal:AbortSignal.timeout(6000)});
   if(!response.ok)throw Error('Platform feed unavailable');
   cached={...latestSample(await response.json(),now),fetchedAt:now};
  }
  res.setHeader('Cache-Control','public, s-maxage=60');return res.status(200).json(cached);
 }catch{res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Platform count temporarily unavailable'});}
}
