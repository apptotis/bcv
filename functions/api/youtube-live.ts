// Cloudflare Pages Function: /api/youtube-live
// Deteta automaticamente transmissões ao vivo no canal oficial @BCValenca do YouTube

interface Env {}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=30, s-maxage=30"
};

export async function onRequest(context: { request: Request; env: Env }) {
  if (context.request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const CHANNEL_URL = "https://www.youtube.com/@BCValenca/live";
  const CHANNEL_ID = "UCEQdDGlXUdcHK5Ym5jqFQUg";

  try {
    const resp = await fetch(CHANNEL_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "pt-PT,pt;q=0.9,en;q=0.8"
      }
    });

    if (!resp.ok) {
      return new Response(JSON.stringify({ isLive: false, videoId: null, error: `HTTP ${resp.status}` }), {
        status: 200,
        headers: corsHeaders
      });
    }

    const html = await resp.text();
    const isLive = html.includes('"isLiveNow":true') || html.includes('"isLive":true');

    let videoId: string | null = null;
    const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/i);
    if (canonicalMatch && canonicalMatch[1]) {
      videoId = canonicalMatch[1];
    } else {
      const vidMatch = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
      if (vidMatch && vidMatch[1]) {
        videoId = vidMatch[1];
      }
    }

    let title = "";
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      title = titleMatch[1].replace(/\s*-\s*YouTube\s*$/i, "").trim();
    }

    return new Response(JSON.stringify({
      isLive: Boolean(isLive && videoId),
      videoId: isLive ? videoId : null,
      title: isLive ? title : "",
      channelId: CHANNEL_ID,
      watchUrl: isLive && videoId ? `https://www.youtube.com/watch?v=${videoId}` : "https://www.youtube.com/@BCValenca",
      embedUrl: isLive && videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0` : null
    }), {
      status: 200,
      headers: corsHeaders
    });
  } catch (err: any) {
    return new Response(JSON.stringify({
      isLive: false,
      videoId: null,
      error: err?.message || "Erro ao consultar YouTube"
    }), {
      status: 200,
      headers: corsHeaders
    });
  }
}
