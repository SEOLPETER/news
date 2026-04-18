export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin","*");
  if(req.method==="OPTIONS"){res.status(204).end();return;}
  const url=req.query.u;
  if(!url){res.status(400).json({error:"missing u"});return;}
  try{
    const r=await fetch(decodeURIComponent(url),{headers:{"User-Agent":"Mozilla/5.0","Accept":"application/json,application/rss+xml,application/xml,text/xml,*/*"},signal:AbortSignal.timeout(14000),redirect:"follow"});
    const body=await r.text();
    res.setHeader("Content-Type",r.headers.get("content-type")||"application/json");
    res.setHeader("Cache-Control","public,max-age=90");
    res.status(r.status).send(body);
  }catch(e){res.status(502).json({error:e.message});}
}
