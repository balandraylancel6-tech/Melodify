// iTunes Search API wrapper (no API key needed)
const API = {
  base: "https://itunes.apple.com",
  // Try Fetch first; if the browser blocks it (CORS / file://), fall back to JSONP
  async get(path) {
    try {
      const res = await fetch(this.base + path);
      if (!res.ok) throw new Error("bad response");
      return (await res.json()).results || [];
    } catch (e) {
      return this.jsonp(path);
    }
  },
  jsonp(path) {
    return new Promise((resolve, reject) => {
      const cb =
          "itunes_" + Date.now() + Math.floor(Math.random() * 1e5),
        s = document.createElement("script");
      const fail = () => {
        clean();
        reject(
          new Error(
            "Could not reach the iTunes music service. Check your internet connection, or disable any ad blocker, then try again.",
          ),
        );
      };
      const timer = setTimeout(fail, 12000);
      const clean = () => {
        clearTimeout(timer);
        delete window[cb];
        s.remove();
      };
      window[cb] = (d) => {
        clean();
        resolve(d.results || []);
      };
      s.onerror = fail;
      s.src =
        this.base +
        path +
        (path.includes("?") ? "&" : "?") +
        "callback=" +
        cb;
      document.head.appendChild(s);
    });
  },
  art(url, size = 400) {
    return (url || "").replace(/\d+x\d+bb/, size + "x" + size + "bb");
  },
  // Turn an iTunes result into our simple track object
  track(r) {
    return {
      id: String(r.trackId),
      name: r.trackName,
      artist: r.artistName,
      artistId: r.artistId,
      album: r.collectionName || "",
      art: this.art(r.artworkUrl100),
      preview: r.previewUrl,
    };
  },
  async songs(term, limit = 20) {
    const r = await this.get(
      `/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}`,
    );
    return r
      .filter((x) => x.previewUrl && x.trackId)
      .map((x) => this.track(x));
  },
  albums(term, limit = 10) {
    return this.get(
      `/search?term=${encodeURIComponent(term)}&media=music&entity=album&limit=${limit}`,
    );
  },
  artists(term, limit = 10) {
    return this.get(
      `/search?term=${encodeURIComponent(term)}&media=music&entity=musicArtist&limit=${limit}`,
    );
  },
  async artist(id) {
    const [songs, albums] = await Promise.all([
      this.get(`/lookup?id=${id}&entity=song&limit=15`),
      this.get(`/lookup?id=${id}&entity=album&limit=12`),
    ]);
    return {
      info: songs[0] || albums[0],
      tracks: songs
        .filter((x) => x.previewUrl)
        .map((x) => this.track(x)),
      albums: albums.filter((x) => x.wrapperType === "collection"),
    };
  },
  async album(id) {
    const r = await this.get(`/lookup?id=${id}&entity=song`);
    return {
      info: r[0],
      tracks: r.filter((x) => x.previewUrl).map((x) => this.track(x)),
    };
  },
  // Search OPM songs using the PH storefront by default
  async opm(term = "OPM", limit = 25, country = "PH") {
    const params = new URLSearchParams({
      term,
      media: "music",
      entity: "song",
      limit: String(limit),
    });
    if (country) params.set("country", country);

    const r = await this.get(`/search?${params.toString()}`);
    return r
      .filter((x) => x.previewUrl && x.trackId)
      .map((x) => this.track(x));
  },
  // Fetch a curated, deduplicated mix of OPM tracks across popular artists/terms
  async opmCollection(
    queries = [
      "Ben&Ben",
      "Moira Dela Torre",
      "SB19",
      "Eraserheads",
      "Parokya ni Edgar",
      "Up Dharma Down",
      "IV of Spades",
      "Rivermaya",
    ],
    perTerm = 5,
  ) {
    const batches = await Promise.all(
      queries.map((term) => this.opm(term, perTerm, "PH")),
    );
    const seen = new Set();
    return batches.flat().filter((track) => {
      if (seen.has(track.id)) return false;
      seen.add(track.id);
      return true;
    });
  },
};