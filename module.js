// Standard Fetch Wrapper (Per Guide Section 3)
async function soraFetch(url, options = { headers: {}, method: 'GET', body: null }) {
  const headers = options.headers || {};
  if (!headers["User-Agent"]) {
    headers["User-Agent"] = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  }
  
  // Try native bridge first, fallback to standard fetch if environment allows
  try {
    return await fetchv2(url, headers, options.method || 'GET', options.body || null);
  } catch (e) {
    try {
      return await fetch(url, options);
    } catch (error) {
      return null;
    }
  }
}

// A. Search Anime Titles by Keyword
async function searchResults(keyword) {
  try {
    const baseUrl = "https://ani.pm/?s=";
    const url = `${baseUrl}${encodeURIComponent(keyword)}`;
    const response = await soraFetch(url, { method: 'GET' });
    
    if (!response) return JSON.stringify([]);
    
    const htmlText = await response.text();
    const results = [];
    
    // Pattern A: Custom HTML Parsing (Non-DOM)
    // Assuming a structure where anime cards are wrapped in div.anime-card
    const cardRegex = /<div class="anime-card"[^>]*href="([^"]+)"[^>]*>.*?<img src="([^"]+)".*?alt="([^"]+)"/gi;
    let match;
    while ((match = cardRegex.exec(htmlText)) !== null) {
      results.push({
        title: match[3],
        image: match[2],
        href: match[1]
      });
    }

    return JSON.stringify(results);
  } catch (error) {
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
