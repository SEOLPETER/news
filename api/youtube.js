const KNOWN_IDS = {
  mijooeun:"UCNnwmqZOxSuOiF3_c7mAGWA",
  orlandocampus:"UCwSSqi-s0wcH6pJbH3YPZqQ",
  futuresnow:"UC_JJ_NhRqPKcIOj5Ko3W_3w",
};
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Cache-Control","public,max-age=120");
  if(req.method==="OPTIONS"){res.status(204).end();return;}
  const handle=(req.query.handle||"").replace("@","").toLowerCase();
  if(!handle){res.status(400).json({videos:[],error:"missing handle"});return;}
  try{
    const channelId=KNOWN_IDS[handle]||null;
    if(!channelId){res.json({videos:[],error:"채널 ID 없음: @"+handle,handle});return;}
    const r=await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,{headers:{"User-Agent":UA},signal:AbortSignal.timeout(12000)});
    if(!r.ok){res.json({videos:[],error:`RSS ${r.status}`,handle,channelId});return;}
    const xml=await r.text();
    if(!xml.includes("<entry>")){res.json({videos:[],error:"영상 없음",handle,channelId});return;}
    const tag=(s,t)=>{const m=s.match(new RegExp(`<(?:\\w+:)?${t}[^>]*>([\\s\\S]*?)</(?:\\w+:)?${t}>`));return m?m[1].replace(/<[^>]+>/g,"").trim():"";};
    const attr=(s,t,a)=>{const m=s.match(new RegExp(`<(?:\\w+:)?${t}[^>]* ${a}="([^"]*)"`));return m?m[1]:"";};
    const channelName=(xml.match(/<author>\s*<n>([^<]+)<\/name>/)||[])[1]?.trim()||handle;
    const all=[]; const re=/<entry>([\s\S]*?)<\/entry>/g; let m2;
    while((m2=re.exec(xml))!==null){
      const e=m2[1],vid=tag(e,"videoId"),title=tag(e,"title");
      if(!vid||!title)continue;
      const pub=tag(e,"published");
      all.push({videoId:vid,title,published:pub,publishedMs:pub?new Date(pub).getTime():0,
        description:(e.match(/<media:description>([\s\S]*?)<\/media:description>/)||[])[1]?.trim().slice(0,600)||"",
        thumbnail:attr(e,"thumbnail","url"),link:"https://www.youtube.com/watch?v="+vid});
    }
    const now=Date.now(),h12=now-12*3600000,h24=now-24*3600000,h48=now-48*3600000;
    const wd=all.filter(v=>v.publishedMs>0);
    const v12=wd.filter(v=>v.publishedMs>h12),v24=wd.filter(v=>v.publishedMs>h24),v48=wd.filter(v=>v.publishedMs>h48);
    const videos=v12.length>0?v12:v24.length>0?v24:v48.length>0?v48.slice(0,2):all.slice(0,2);
    res.json({videos,within12h:v12.length,channelId,channelName,handle,totalInFeed:all.length,latestPublished:all[0]?.published||null});
  }catch(e){res.status(500).json({videos:[],error:e.message,handle});}
}
