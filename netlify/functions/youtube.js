const CHANNEL_IDS = {
  mijooeun:      "UCNnwmqZOxSuOiF3_c7mAGWA",
  orlandocampus: "UCwSSqi-s0wcH6pJbH3YPZqQ",
  futuresnow:    "UC_JJ_NhRqPKcIOj5Ko3W_3w",
};
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0";

export default async (req) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=120",
    "Content-Type": "application/json",
  };
  if (req.method === "OPTIONS") return new Response("", { status: 204, headers: cors });

  const url = new URL(req.url);
  const handle = (url.searchParams.get("handle") || "").replace("@", "").toLowerCase();
  const channelId = CHANNEL_IDS[handle];

  if (!channelId) {
    return new Response(JSON.stringify({ videos: [], error: "알 수 없는 채널: " + handle }), { headers: cors });
  }

  try {
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
    const r = await fetch(rssUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) {
      return new Response(JSON.stringify({ videos: [], error: `RSS ${r.status}`, channelId }), { headers: cors });
    }
    const xml = await r.text();
    if (!xml.includes("<entry>")) {
      return new Response(JSON.stringify({ videos: [], error: "영상 없음", channelId }), { headers: cors });
    }

    const tagVal = (s, t) => {
      const m = s.match(new RegExp(`<(?:\\w+:)?${t}[^>]*>([\\s\\S]*?)</(?:\\w+:)?${t}>`));
      return m ? m[1].replace(/<[^>]+>/g, "").trim() : "";
    };
    const attrVal = (s, t, a) => {
      const m = s.match(new RegExp(`<(?:\\w+:)?${t}[^>]* ${a}="([^"]*)"`));
      return m ? m[1] : "";
    };

    const channelName = (xml.match(/<author>\s*<name>([^<]+)<\/name>/) || [])[1]?.trim() || handle;
    const all = [];
    const re = /<entry>([\s\S]*?)<\/entry>/g;
    let m;
    while ((m = re.exec(xml)) !== null) {
      const e = m[1];
      const vid = tagVal(e, "videoId");
      const title = tagVal(e, "title");
      if (!vid || !title) continue;
      const pub = tagVal(e, "published");
      const desc = (e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1]?.trim().slice(0, 600) || "";
      all.push({
        videoId: vid, title, published: pub,
        publishedMs: pub ? new Date(pub).getTime() : 0,
        description: desc,
        thumbnail: attrVal(e, "thumbnail", "url"),
        link: "https://www.youtube.com/watch?v=" + vid,
      });
    }

    const now = Date.now();
    const wd = all.filter(v => v.publishedMs > 0);
    const v12 = wd.filter(v => v.publishedMs > now - 12 * 3600000);
    const v24 = wd.filter(v => v.publishedMs > now - 24 * 3600000);
    const v48 = wd.filter(v => v.publishedMs > now - 48 * 3600000);
    const videos = v12.length > 0 ? v12 : v24.length > 0 ? v24 : v48.length > 0 ? v48.slice(0, 2) : all.slice(0, 2);

    return new Response(JSON.stringify({
      videos, within12h: v12.length, channelId, channelName,
      handle, totalInFeed: all.length, latestPublished: all[0]?.published || null,
    }), { headers: cors });
  } catch (e) {
    return new Response(JSON.stringify({ videos: [], error: e.message, channelId }), { status: 500, headers: cors });
  }
};

export const config = { path: "/api/youtube" };
