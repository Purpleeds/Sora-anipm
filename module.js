/**
 * Ani.pm Module for Shirox/Sora
 * 
 * Fixes the "function not found" error by ensuring global scope registration.
 * Uses fetchv2 for native network bridging as required by the Sora runtime.
 */

// Helper: Native Fetch Bridge Wrapper
async function soraFetch(url, options = { headers: {}, method: 'GET', body: null }) {
  const headers = options.headers || {};
  if (!headers["User-Agent"]) {
    headers["User-Agent"] = "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.77 Mobile Safari/537.36";
  }
  
  try {
    // Use the native bridge injected by the host app
    return await fetchv2(url, headers, options.method || 'GET', options.body || null);
  } catch (e) {
    console.error("fetchv2 failed:", e);
    return null;
  }
}

// A. Search Anime Titles by Keyword
// This function MUST be in the global scope for the host to find it.
async function searchResults(keyword) {
  try {
    const baseUrl = "https://ani.pm/?s=";
    const url = `${baseUrl}${encodeURIComponent(keyword)}`;
    
    const response = await soraFetch(url, { method: 'GET' });
    
    if (!response) {
      return JSON.stringify([]);
    }
    
    const htmlText = await response.text();
    const results = [];
    
    // Regex to parse anime cards from the HTML
    // Adjust selectors based on actual ani.pm structure if needed
    const cardRegex = /<div class="anime-card"[^>]*href="([^"]+)"[^>]*>.*?<img src="([^"]+)".*?alt="([^"]+)"/gi;
    let match;
    while ((match = cardRegex.exec(htmlText)) !== null) {
      results.push({
        title: match[3],
        image: match[2],
        href: match[1]
      });
    }

    // Fallback: If specific regex fails, try a more generic link extraction
    if (results.length === 0) {
       const linkRegex = /<a href="([^"]+)"[^>]*title="([^"]+)"/gi;
       while ((match = linkRegex.exec(htmlText)) !== null) {
          // Avoid duplicates
          if (!results.find(r => r.href === match[1])) {
             results.push({
                title: match[2],
                image: "",
                href: match[1]
             });
          }
       }
    }

    return JSON.stringify(results);
  } catch (error) {
    console.error("Search Error:", error);
    return JSON.stringify([]);
  }
}

// B. Extract Metadata Details of a Given Anime
async function extractDetails(url) {
  try {
    const response = await soraFetch(url, { method: 'GET' });
    if (!response) return JSON.stringify([]);
    
    const htmlText = await response.text();
    const details = {
      description: "",
      aliases: "",
      airdate: ""
    };

    // Extract Description
    const descIdx = htmlText.indexOf('id="description"');
    if (descIdx !== -1) {
      const endDesc = htmlText.indexOf('</div>', descIdx);
      if (endDesc !== -1) {
        details.description = htmlText.substring(descIdx + 13, endDesc).trim();
      }
    }

    // Extract Aliases and Airdate using Regex
    const aliasMatch = htmlText.match(/class="aliases">([\s\S]*?)<\/span>/);
    if (aliasMatch) details.aliases = aliasMatch[1].trim();

    const dateMatch = htmlText.match(/class="airdate">([\d\-]+)/);
    if (dateMatch) details.airdate = dateMatch[1];

    // Output Schema: Array containing exactly one object
    return JSON.stringify([details]);
  } catch (error) {
    return JSON.stringify([]);
  }
}

// C. Extract Episodes for a Given Anime
async function extractEpisodes(url) {
  try {
    const response = await soraFetch(url, { method: 'GET' });
    if (!response) return JSON.stringify([]);
    
    const htmlText = await response.text();
    const episodes = [];
    
    // Regex to find episode links: <a href="/watch/ep-1...">Ep 1</a>
    const epRegex = /<a href="([^"]+)"[^>]*>Episode (\d+)<\/a>/gi;
    let match;
    while ((match = epRegex.exec(htmlText)) !== null) {
      episodes.push({
        href: match[1],
        number: parseInt(match[2], 10)
      });
    }

    return JSON.stringify(episodes);
  } catch (error) {
    return JSON.stringify([]);
  }
}

// D. Extract Streaming Options and Subtitles
async function extractStreamUrl(url) {
  try {
    const response = await soraFetch(url, { method: 'GET' });
    if (!response) return JSON.stringify({ streams: [] });
    
    const htmlText = await response.text();
    const streams = [];

    // Look for HLS sources or direct video links
    // Pattern: source src="..." type="application/x-mpegURL"
    const sourceRegex = /<source src="([^"]+)"(?:\s+type="application\/x-mpegURL")?(?:\s+data-quality="([^"]+)")?/gi;
    let match;
    while ((match = sourceRegex.exec(htmlText)) !== null) {
      streams.push({
        title: match[2] ? `${match[2]} • Source` : "Default Stream",
        streamUrl: match[1],
        headers: { "Referer": "https://ani.pm/" }
      });
    }

    // Check for subtitles
    let subtitles = "";
    const subMatch = htmlText.match(/<track kind="subtitles" src="([^"]+)"/);
    if (subMatch) subtitles = subMatch[1];

    return JSON.stringify({
      streams: streams,
      subtitles: subtitles
    });
  } catch (error) {
    return JSON.stringify({ streams: [] });
  }
}
