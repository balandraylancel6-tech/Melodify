// LocalStorage helpers: favorites, playlists, recently played
const Store = {
  read(k, d) {
    try {
      return JSON.parse(localStorage.getItem("melodify_" + k)) ?? d;
    } catch {
      return d;
    }
  },
  write(k, v) {
    try {
      localStorage.setItem("melodify_" + k, JSON.stringify(v));
    } catch {}
  },

  favs() {
    return this.read("favs", []);
  },
  isFav(id) {
    return this.favs().some((t) => t.id === id);
  },
  toggleFav(t) {
    let f = this.favs();
    const had = f.some((x) => x.id === t.id);
    f = had ? f.filter((x) => x.id !== t.id) : [t, ...f];
    this.write("favs", f);
    return !had;
  },

  recent() {
    return this.read("recent", []);
  },
  addRecent(t) {
    this.write(
      "recent",
      [t, ...this.recent().filter((x) => x.id !== t.id)].slice(0, 20),
    );
  },

  playlists() {
    return this.read("playlists", []);
  },
  savePlaylists(p) {
    this.write("playlists", p);
  },
  createPlaylist(name) {
    const p = this.playlists(),
      pl = { id: "p" + Date.now(), name, tracks: [] };
    p.push(pl);
    this.savePlaylists(p);
    return pl;
  },
  getPlaylist(id) {
    return this.playlists().find((p) => p.id === id);
  },
  renamePlaylist(id, name) {
    this.savePlaylists(
      this.playlists().map((p) => (p.id === id ? { ...p, name } : p)),
    );
  },
  deletePlaylist(id) {
    this.savePlaylists(this.playlists().filter((p) => p.id !== id));
  },
  addToPlaylist(id, t) {
    const p = this.playlists(),
      pl = p.find((x) => x.id === id);
    if (!pl || pl.tracks.some((x) => x.id === t.id)) return false;
    pl.tracks.push(t);
    this.savePlaylists(p);
    return true;
  },
  removeFromPlaylist(id, tid) {
    this.savePlaylists(
      this.playlists().map((p) =>
        p.id === id
          ? { ...p, tracks: p.tracks.filter((t) => t.id !== tid) }
          : p,
      ),
    );
  },
};
