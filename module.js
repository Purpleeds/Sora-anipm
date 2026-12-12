/** 
 * Ani.pm Shirox Module 
 * Optimized for Sora iOS / Ani.pm
 */

(function() {
    // Helper: Native Fetch Bridge Wrapper
    async function soraFetch(url, options = { headers: {}, method: 'GET', body: null }) {
        const headers = options.headers || {};
        if (!headers["User-Agent"]) {
            headers["User-Agent"] = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1";
        }
        
        try {
            // soraFetch is the native bridge provided by Sora
            return await fetchv2(url, headers, options.method || 'GET', options.body || null);
        } catch (e) {
            sendLog("fetchv2 failed: " + e);
            return null;
        }
    }

    // A. Search Anime Titles by Keyword
    window.searchResults = async function(keyword) {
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

            sendLog('Search Results: ' + results.length);
            return JSON.stringify(results);
        } catch (error) {
            sendLog("Search Error: " + error);
            return JSON.stringify([]);
        }
    }

    // B. Extract Metadata Details of a Given Anime
    window.extractDetails = async function(url) {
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
            sendLog("Details Error: " + error);
            return JSON.stringify([]);
        }
    }

    // C. Extract Episodes for a Given Anime
    window.extractEpisodes = async function(url) {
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
            sendLog("Episodes Error: " + error);
            return JSON.stringify([]);
        }
    }

    // D. Extract Streaming Options and Subtitles
    window.extractStreamUrl = async function(url) {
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
            sendLog("Stream URL Error: " + error);
            return JSON.stringify({ streams: [] });
        }
    }
})();
