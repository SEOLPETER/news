const FEEDS = [
  "https://www.cnbc.com/id/100003114/device/rss/rss.html",
  "https://www.cnbc.com/id/10000664/device/rss/rss.html",
  "https://www.cnbc.com/id/10001147/device/rss/rss.html",
  "https://www.cnbc.com/id/19854910/device/rss/rss.html",
];
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

export default async (req) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=180",
    "Content-Type": "application/json",
  };
  if (req.method === "OPTIONS") return new Response("", { status: 204, headers: cors });

  try {
    const results = await Promise.allSettled(
      FEEDS.map(url =>
        fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(12000) })
          .then(r => r.ok ? r.text() : "")
      )
    );

    const seen = new Set();
    const articles = [];

    for (const res of results) {
      if (res.status !== "fulfilled" || !res.value) continue;
      const xml = res.value;
      const re = /<item>([\s\S]*?)<\/item>/g;
      let m;
      while ((m = re.exec(xml)) !== null) {
        const e = m[1];
        const txt = tag => {
          const r = e.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`));
          return r ? r[1].trim() : "";
        };
        const title = txt("title");
        const link = txt("link") || (e.match(/<link>(.*?)<\/link>/) || [])[1] || "";
        const desc = txt("description").replace(/<[^>]+>/g, "").slice(0, 300);
        const pub = txt("pubDate");
        const utc = pub ? new Date(pub).getTime() / 1000 : 0;
        const key = link.replace(/[?#].*/, "").slice(-60);
        if (title && link && !seen.has(key)) {
          seen.add(key);
          articles.push({ title, link, description: desc, pubDate: pub, utc, domain: "cnbc.com" });
        }
      }
    }

    articles.sort((a, b) => b.utc - a.utc);
    return new Response(JSON.stringify({ articles, count: articles.length }), { headers: cors });
  } catch (e) {
    return new Response(JSON.stringify({ articles: [], error: e.message }), { status: 500, headers: cors });
  }
};

export const config = { path: "/api/cnbc" };
