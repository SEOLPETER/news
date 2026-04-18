const FEEDS = {
  top:     "https://www.cnbc.com/id/100003114/device/rss/rss.html",
  markets: "https://www.cnbc.com/id/10000664/device/rss/rss.html",
  business:"https://www.cnbc.com/id/10001147/device/rss/rss.html",
  tech:    "https://www.cnbc.com/id/19854910/device/rss/rss.html",
  politics:"https://www.cnbc.com/id/10000113/device/rss/rss.html",
};
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1)";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Cache-Control","public,max-age=180");
  if(req.method==="OPTIONS"){res.status(204).end();return;}
  try{
    const results = await Promise.allSettled(Object.entries(FEEDS).map(async([sec,url])=>{
      const r = await fetch(url,{headers:{"User-Agent":UA},signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw new Error(r.status);
      const xml = await r.text();
      const items=[]; const re=/<item>([\s\S]*?)<\/item>/g; let m;
      while((m=re.exec(xml))!==null){
        const e=m[1];
        const txt=t=>{const r=e.match(new RegExp(`<${t}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${t}>`));return r?r[1].trim():"";};
        const title=txt("title"),link=txt("link")||e.match(/<link>(.*?)<\/link>/)?.[1]||"";
        const desc=txt("description").replace(/<[^>]+>/g,"").slice(0,400);
        const pub=txt("pubDate");
        if(title&&link)items.push({title,link,description:desc,pubDate:pub,section:sec,utc:pub?new Date(pub).getTime()/1000:0,domain:"cnbc.com"});
      }
      return items;
    }));
    const seen=new Set(); const articles=[];
    results.forEach(r=>{if(r.status==="fulfilled")r.value.forEach(a=>{const k=a.link.slice(-60);if(!seen.has(k)){seen.add(k);articles.push(a);}});});
    res.json({articles,count:articles.length});
  }catch(e){res.status(500).json({articles:[],error:e.message});}
}
