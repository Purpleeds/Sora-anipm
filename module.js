// Ani.pm Shirox Module - Fixed for iOS Sora

// 1. Helper: Native Fetch Wrapper for Sora
async function soraFetch(url, method = "GET", body = null, headers = {}) {
    const defaultHeaders = {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)",
        "Referer": "https://ani.pm/"
    };
    // Merge headers
    Object.keys(headers).forEach(key => {
        defaultHeaders[key] = headers[key];
    });

    try {
        // Use fetchv2 if available (Sora environment), otherwise standard fetch
        if (typeof fetchv2 !== 'undefined') {
            return await fetchv2(url, defaultHeaders, method, body);
        } else {
            return await fetch(url, { method, headers: defaultHeaders, body });
        }
    } catch (e) {
        console.error("Fetch Error:", e);
        return null;
    }
}

// 2. Search Function
window.searchResults = async function(keyword) {
    try {
        const url = `https://ani.pm/?s=${encodeURIComponent(keyword)}`;
        const response = await soraFetch(url);
        
        if (!response) return JSON.stringify([]);
        
        const html = await response.text();
        const results = [];
        
        // Regex to find anime cards
        const regex = /<div class="anime-card"[^>]*href="([^"]+)"[^>]*>.*?<img src="([^"]+)".*?alt="([^"]+)"/gi;
        let match;
        while ((match = regex.exec(html)) !== null) {
            results.push({
                title: match[3],
                image: match[2],
                href: match[1]
            });
        }

        console.log(`Search Results Found: ${results.length}`);
        return JSON.stringify(results);
    } catch (error) {
        console.error("Search Error:", error);
        return JSON.stringify([]);
    }
};

// 3. Extract Details Function
window.extractDetails = async function(url) {
    try {
        const response = await soraFetch(url);
        if (!response) return JSON.stringify([]);
        
        const html = await response.text();
        const details = {
            description: "",
            aliases: "",
            airdate: ""
        };

        // Description
        const descMatch = html.match(/id="description">([\s\S]*?)<\/div>/);
        if (descMatch) details.description = descMatch[1].trim().replace(/\n/g, ' ');

        // Aliases
        const aliasMatch = html.match(/class="aliases">([\s\S]*?)<\/span>/);
        if (aliasMatch) details.aliases = aliasMatch[1].trim();

        // Airdate
        const dateMatch = html.match(/class="airdate">([\d\-]+)/);
        if (dateMatch) details.airdate = dateMatch[1];

        return JSON.stringify([details]);
    } catch (error) {
        console.error("Details Error:", error);
        return JSON.stringify([]);
    }
};

// 4. Extract Episodes Function
window.extractEpisodes = async function(url) {
    try {
        const response = await soraFetch(url);
        if (!response) return JSON.stringify([]);
        
        const html = await response.text();
        const episodes = [];
        
        // Regex for episode links
        const regex = /<a href="([^"]+)"[^>]*>Episode (\d+)<\/a>/gi;
        let match;
        while ((match = regex.exec(html)) !== null) {
            episodes.push({
                href: match[1],
                number: parseInt(match[2], 10)
            });
        }

        return JSON.stringify(episodes);
    } catch (error) {
        console.error("Episodes Error:", error);
        return JSON.stringify([]);
    }
};

// 5. Stream URL Extraction
window.extractStreamUrl = async function(url) {
    try {
        const response = await soraFetch(url);
        if (!response) return JSON.stringify({ streams: [] });
        
        const html = await response.text();
        const streams = [];
        
        // HLS Sources
        const sourceRegex = /<source src="([^"]+)"(?:\s+type="application\/x-mpegURL")?(?:\s+data-quality="([^"]+)")?/gi;
        let match;
        while ((match = sourceRegex.exec(html)) !== null) {
            streams.push({
                title: match[2] ? `${match[2]} • Source` : "Default Stream",
                streamUrl: match[1],
                headers: { "Referer": "https://ani.pm/" }
            });
        }

        // Subtitles
        let subtitles = "";
        const subMatch = html.match(/<track kind="subtitles" src="([^"]+)"/);
        if (subMatch) subtitles = subMatch[1];

        return JSON.stringify({
            streams: streams,
            subtitles: subtitles
        });
    } catch (error) {
        console.error("Stream Error:", error);
        return JSON.stringify({ streams: [] });
    }
};
