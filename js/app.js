// App: router, page views and UI helpers
const App = {
  lists: {},
  n: 0,
  $: (s) => document.querySelector(s),
  esc: (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  toast(msg) {
    const t = this.$("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(this.tt);
    this.tt = setTimeout(() => t.classList.remove("show"), 2200);
  },

  // ---------- reusable HTML builders ----------
  reg(tracks) {
    const id = "l" + ++this.n;
    this.lists[id] = tracks;
    return id;
  },
  cards(tracks) {
    const id = this.reg(tracks);
    return `<div class="grid">${tracks
      .map(
        (t, i) => `<div class="card" data-list="${id}" data-i="${i}" data-id="${t.id}">
      <img src="${this.esc(t.art)}" alt="" loading="lazy"><b>${this.esc(t.name)}</b><span>${this.esc(t.artist)}</span><button type="button" class="fab" aria-label="Play ${this.esc(t.name)}">▶</button></div>`,
      )
      .join("")}</div>`;
  },
  rows(tracks, remove) {
    const id = this.reg(tracks);
    return `<div class="tracks">${tracks
      .map(
        (t, i) => `<div class="row" data-list="${id}" data-i="${i}" data-id="${t.id}">
      <img src="${this.esc(t.art)}" alt="" loading="lazy"><div class="meta"><b>${this.esc(t.name)}</b><a href="#/artist/${this.esc(t.artistId)}">${this.esc(t.artist)}</a></div>
      <span class="album">${this.esc(t.album)}</span>
      <button type="button" class="icon fav ${Store.isFav(t.id) ? "on" : ""}" data-act="fav" title="Favorite" aria-pressed="${Store.isFav(t.id)}">${Store.isFav(t.id) ? "♥" : "♡"}</button>
      <button type="button" class="icon" data-act="add" title="Add to playlist">＋</button>
      ${remove ? '<button type="button" class="icon" data-act="rm" title="Remove from playlist">✕</button>' : "<span></span>"}
      <button type="button" class="icon" data-act="play" title="Play">▶</button></div>`,
      )
      .join("")}</div>`;
  },
  artistCards(list) {
    return `<div class="grid">${list
      .map(
        (a) => `<a class="card artist" href="#/artist/${this.esc(a.id)}">
      ${a.art ? `<img src="${this.esc(a.art)}" alt="" loading="lazy">` : `<div class="avatar">${this.esc((a.name || "?")[0])}</div>`}<b>${this.esc(a.name)}</b><span>Artist</span></a>`,
      )
      .join("")}</div>`;
  },
  albumCards(list) {
    return `<div class="grid">${list
      .map(
        (a) => `<a class="card" href="#/album/${this.esc(a.collectionId)}">
      <img src="${this.esc(API.art(a.artworkUrl100))}" alt="" loading="lazy"><b>${this.esc(a.collectionName)}</b><span>${this.esc(a.artistName)}</span></a>`,
      )
      .join("")}</div>`;
  },
  section(title, html) {
    return `<h2>${title}</h2>${html}`;
  },
  empty(msg) {
    return `<div class="empty">${msg}</div>`;
  },

  // ---------- modals ----------
  modal(html) {
    const m = this.$("#modal");
    m.innerHTML = html;
    if (!m.open) m.showModal();
    return m;
  },
  ask(title, value, cb) {
    const m = this.modal(
      `<form method="dialog"><h3>${this.esc(title)}</h3><input type="text" id="mIn" maxlength="40" value="${this.esc(value)}" placeholder="Playlist name" required>
      <div class="end"><button type="button" class="btn ghost" id="mNo">Cancel</button><button class="btn">Save</button></div></form>`,
    );
    const input = m.querySelector("#mIn");
    input.focus();
    input.select();
    m.querySelector("#mNo").onclick = () => m.close();
    m.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const v = input.value.trim();
      m.close();
      if (v) cb(v);
    };
  },
  confirm(title, message, onConfirm) {
    const m = this.modal(
      `<form method="dialog"><h3>${this.esc(title)}</h3><p class="hint">${this.esc(message)}</p>
      <div class="end"><button type="button" class="btn ghost" id="mNo">Cancel</button><button type="button" class="btn danger" id="mYes">Confirm</button></div></form>`,
    );
    m.querySelector("#mNo").onclick = () => m.close();
    m.querySelector("#mYes").onclick = () => {
      m.close();
      onConfirm();
    };
  },
  addToPlaylist(t) {
    if (!t) return;
    const pls = Store.playlists();
    const m = this.modal(
      `<h3>Add to playlist</h3>${
        pls
          .map(
            (p) =>
              `<button type="button" class="pl" data-id="${this.esc(p.id)}">${this.esc(p.name)} (${p.tracks.length})</button>`,
          )
          .join("") || '<p class="empty">No playlists yet.</p>'
      }
      <div class="end"><button type="button" class="btn ghost" id="mNew">New playlist</button><button type="button" class="btn ghost" id="mNo">Close</button></div>`,
    );
    m.querySelector("#mNo").onclick = () => m.close();
    m.querySelector("#mNew").onclick = () => {
      m.close();
      this.ask("New playlist", "", (n) => {
        const created = Store.createPlaylist(n);
        Store.addToPlaylist(created.id, t);
        this.toast("Added to " + n);
        if (location.hash.startsWith("#/playlists")) this.route();
      });
    };
    m.querySelectorAll(".pl").forEach((b) => {
      b.onclick = () => {
        const added = Store.addToPlaylist(b.dataset.id, t);
        this.toast(added ? "Added to playlist" : "Already in that playlist");
        m.close();
        if (added && location.hash === "#/playlist/" + b.dataset.id) {
          this.route();
        }
      };
    });
  },
  toggleFav(t) {
    if (!t) return;
    const isFav = Store.toggleFav(t);
    this.toast(isFav ? "Added to favorites" : "Removed from favorites");
    if (location.hash.startsWith("#/favorites")) this.route();
    document.querySelectorAll(`.row[data-id="${t.id}"] .fav`).forEach((b) => {
      b.textContent = isFav ? "♥" : "♡";
      b.classList.toggle("on", isFav);
      b.setAttribute("aria-pressed", String(isFav));
    });
    Player.refresh();
  },

  // ---------- pages ----------
  pages: {
    async home(A) {
      const [feat, trend, pop] = await Promise.all([
        API.songs("top hits", 12),
        API.songs("trending pop 2025", 12),
        API.songs("popular artists chart", 40),
      ]);
      const seen = {};
      const artists = [];
      pop.concat(trend).forEach((t) => {
        if (t.artistId && !seen[t.artistId]) {
          seen[t.artistId] = 1;
          artists.push({
            id: t.artistId,
            name: t.artist,
            art: t.art,
          });
        }
      });
      const recent = Store.recent();
      return (
        `<section class="hero"><h1>Your personal music universe</h1><p>Discover new songs, build playlists and keep your favorites close. Free 30-second previews.</p>
        <div class="hero-actions"><a class="btn" href="#/explore">Start exploring</a></div></section>` +
        (recent.length
          ? A.section("Recently played", A.cards(recent.slice(0, 8)))
          : "") +
        A.section("Featured music", A.cards(feat)) +
        A.section("Trending songs", A.rows(trend.slice(0, 8))) +
        A.section("Popular artists", A.artistCards(artists.slice(0, 8)))
      );
    },
    async explore(A, q) {
      q = q && decodeURIComponent(q);
      const genres = [
        "Pop",
        "Rock",
        "Hip-Hop",
        "R&B",
        "Jazz",
        "Electronic",
        "Classical",
        "K-Pop",
        "Country",
        "Lo-fi",
        "Reggae",
        "Latin",
      ];
      const chips = `<div class="chips">${genres
        .map(
          (g) =>
            `<a class="chip" href="#/explore/${encodeURIComponent(g + " music")}">${A.esc(g)}</a>`,
        )
        .join("")}</div>`;
      if (!q)
        return `<h1 class="page-title">Explore</h1><p class="hint">Search above or pick a genre.</p>${A.section("Browse genres", chips)}`;
      const input = A.$("#searchInput");
      if (input) input.value = q;
      const [songs, albums, artists] = await Promise.all([
        API.songs(q, 20),
        API.albums(q, 8),
        API.artists(q, 8),
      ]);
      if (!songs.length && !albums.length && !artists.length)
        return `<h1 class="page-title">Results for “${A.esc(q)}”</h1>${chips}${A.empty("Nothing found. Try a different spelling or another search.")}`;
      return (
        `<h1 class="page-title">Results for “${A.esc(q)}”</h1>${chips}` +
        (songs.length ? A.section("Songs", A.rows(songs)) : "") +
        (artists.length
          ? A.section(
              "Artists",
              A.artistCards(
                artists.map((a) => ({
                  id: a.artistId,
                  name: a.artistName,
                })),
              ),
            )
          : "") +
        (albums.length ? A.section("Albums", A.albumCards(albums)) : "")
      );
    },
    async playlists(A) {
      const pls = Store.playlists();
      return (
        `<div class="head"><h1 class="page-title">My Playlists</h1><button type="button" class="btn" data-act="newpl">New playlist</button></div>` +
        (pls.length
          ? `<div class="grid">${pls
              .map(
                (p) => `<a class="card" href="#/playlist/${A.esc(p.id)}">
          ${p.tracks[0] ? `<img src="${A.esc(p.tracks[0].art)}" alt="">` : '<div class="avatar">♪</div>'}<b>${A.esc(p.name)}</b><span>${p.tracks.length} songs</span></a>`,
              )
              .join("")}</div>`
          : A.empty(
              "No playlists yet. Create one, then add songs with the ＋ button.",
            ))
      );
    },
    async playlist(A, id) {
      const p = Store.getPlaylist(id);
      if (!p)
        return A.empty(
          'Playlist not found. <a href="#/playlists">Back to playlists</a>',
        );
      return (
        `<a class="back" href="#/playlists">← Back to playlists</a>
        <div class="head">${p.tracks[0] ? `<img class="avatar" src="${A.esc(p.tracks[0].art)}" alt="">` : '<div class="avatar">♪</div>'}
        <div><span>Playlist</span><h1 class="page-title">${A.esc(p.name)}</h1><span>${p.tracks.length} songs</span>
        <div class="actions"><button type="button" class="btn" data-act="playall">Play all</button><button type="button" class="btn ghost" data-act="rename" data-id="${A.esc(p.id)}">Rename</button><button type="button" class="btn ghost danger" data-act="delpl" data-id="${A.esc(p.id)}">Delete</button></div></div></div>` +
        (p.tracks.length
          ? A.rows(p.tracks, true)
          : A.empty(
              "This playlist is empty. Search for songs and add them with ＋.",
            ))
      );
    },
    async favorites(A) {
      const f = Store.favs();
      return (
        `<div class="head"><div><h1 class="page-title">Favorites</h1><span>${f.length} liked songs</span>${f.length ? '<div class="actions"><button type="button" class="btn" data-act="playall">Play all</button></div>' : ""}</div></div>` +
        (f.length
          ? A.rows(f)
          : A.empty(
              "No favorites yet. Tap ♡ on any song to save it here.",
            ))
      );
    },
    async artist(A, id) {
      const { info, tracks, albums } = await API.artist(id);
      if (!info) return A.empty("Artist not found.");
      const name = info.artistName;
      const img = tracks[0] && tracks[0].art;
      return (
        `<div class="head">${img ? `<img src="${A.esc(img)}" alt="">` : `<div class="avatar">${A.esc((name || "?")[0])}</div>`}
        <div><span>Artist</span><h1 class="page-title">${A.esc(name)}</h1><span>${A.esc(info.primaryGenreName || "Music")}</span>
        ${tracks.length ? '<div class="actions"><button type="button" class="btn" data-act="playall">Play popular songs</button></div>' : ""}</div></div>` +
        A.section(
          "Popular songs",
          tracks.length ? A.rows(tracks) : A.empty("No previews available."),
        ) +
        (albums.length ? A.section("Albums", A.albumCards(albums)) : "")
      );
    },
    async album(A, id) {
      const { info, tracks } = await API.album(id);
      if (!info) return A.empty("Album not found.");
      return (
        `<div class="head"><img src="${A.esc(API.art(info.artworkUrl100))}" alt=""><div><span>Album</span><h1 class="page-title">${A.esc(info.collectionName)}</h1>
        <a href="#/artist/${A.esc(info.artistId)}"><span>${A.esc(info.artistName)}</span></a><div class="actions"><button type="button" class="btn" data-act="playall">Play album</button></div></div></div>` +
        A.rows(tracks)
      );
    },
    async queue(A) {
      const qList =
        (Array.isArray(Player.queue) && Player.queue) ||
        (Array.isArray(Player.list) && Player.list) ||
        Store.recent() ||
        [];
      const curIdx =
        typeof Player.idx === "number"
          ? Player.idx
          : typeof Player.index === "number"
            ? Player.index
            : -1;
      const now =
        Player.current ||
        Player.track ||
        (curIdx >= 0 && qList[curIdx]) ||
        null;

      const nowHtml = now
        ? `<div class="now-playing-card">
            ${now.art ? `<img src="${A.esc(now.art)}" alt="">` : '<div class="avatar">♫</div>'}
            <div>
              <span>Now Playing</span>
              <h2>${A.esc(now.name || now.title || "Untitled")}</h2>
              <p>${A.esc(now.artist || "Unknown artist")}</p>
            </div>
          </div>`
        : `<div class="now-playing-card">
            <div class="avatar">♫</div>
            <div>
              <span>Now Playing</span>
              <h2>Nothing playing</h2>
              <p>Pick a song from Home or Explore to start your queue.</p>
            </div>
          </div>`;

      const upcoming =
        curIdx >= 0 && qList.length > curIdx + 1
          ? qList.slice(curIdx + 1)
          : curIdx < 0
            ? qList
            : [];

      const listHtml = upcoming.length
        ? `<div class="queue-list">${upcoming
            .map((t, i) => {
              const actualIndex = curIdx >= 0 ? curIdx + 1 + i : i;
              return `<div class="queue-item" data-q-index="${actualIndex}">
                <div class="meta">
                  <b>${A.esc(t.name || t.title || "Untitled")}</b>
                  <span>${A.esc(t.artist || "Unknown artist")}</span>
                </div>
                <div class="actions">
                  <button type="button" class="icon" data-act="qplay" data-i="${actualIndex}" title="Play now">▶</button>
                  <button type="button" class="icon" data-act="qrm" data-i="${actualIndex}" title="Remove">✕</button>
                </div>
              </div>`;
            })
            .join("")}</div>`
        : `<div class="queue-empty">
            <p>No upcoming songs in queue.</p>
            <a href="#/home">Go to Home</a>
          </div>`;

      return (
        `<section data-page="queue">
          <div class="queue-head">
            <h1 class="page-title">Up Next</h1>
            <button type="button" class="btn ghost" data-act="qclear">Clear queue</button>
          </div>
          ${nowHtml}
          ${listHtml}
        </section>`
      );
    },
  },

  // ---------- per-page CSS ----------
  cssFile: {
    home: "home",
    explore: "explore",
    playlists: "playlists",
    playlist: "playlists",
    favorites: "favorites",
    artist: "artist",
    album: "artist",
    queue: "queue",
  },
  loadPageCss(page) {
    const file = this.cssFile[page];
    if (!file) return Promise.resolve();
    this.cssLoaded = this.cssLoaded || {};
    if (this.cssLoaded[file]) return this.cssLoaded[file];
    return (this.cssLoaded[file] = new Promise((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `css/pages/${file}.css`;
      link.onload = link.onerror = resolve;
      document.head.appendChild(link);
    }));
  },

  // ---------- router ----------
  async route() {
    const [, name = "home", arg] = location.hash.split("/");
    const page = this.pages[name] ? name : "home";
    document.querySelectorAll("#nav a").forEach((a) => {
      const active =
        a.dataset.r === (page === "playlist" ? "playlists" : page);
      a.classList.toggle("on", active);
      if (active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    const view = this.$("#view");
    const token = (this.tok = {});
    this.pageList = null;
    view.dataset.page = page;
    view.innerHTML =
      '<div class="loader" role="status" aria-label="Loading"></div>';

    try {
      await this.loadPageCss(page);
      const html = await this.pages[page](this, arg);
      if (token !== this.tok) return;
      view.innerHTML = html;
      Player.refresh();
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });

      if (
        page === "artist" ||
        page === "album" ||
        page === "playlist" ||
        page === "favorites"
      ) {
        this.pageList = this.lists["l" + this.n];
      }
    } catch (e) {
      if (token === this.tok) {
        view.innerHTML = `<div class="error"><b>Something went wrong</b><p>${this.esc(e.message)}</p><br><button type="button" class="btn" data-act="retry">Try again</button></div>`;
      }
    }
  },

  // ---------- events ----------
  init() {
    if (this._inited) return this.route();
    this._inited = true;

    Player.init();

    const searchForm = this.$("#searchForm");
    if (searchForm) {
      searchForm.onsubmit = (e) => {
        e.preventDefault();
        const q = this.$("#searchInput").value.trim();
        if (q) location.hash = "#/explore/" + encodeURIComponent(q);
      };
    }

    window.addEventListener("hashchange", () => this.route());

    document.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]");
      const item = e.target.closest("[data-list]");
      const list = item ? this.lists[item.dataset.list] : null;
      const t = list ? list[+item.dataset.i] : null;
      const routeId = location.hash.split("/")[2];

      if (act) {
        const a = act.dataset.act;
        if (a === "retry") return this.route();
        if (a === "fav") return this.toggleFav(t);
        if (a === "add") return this.addToPlaylist(t);
        if (a === "rm" && t) {
          Store.removeFromPlaylist(routeId, t.id);
          this.toast("Removed from playlist");
          return this.route();
        }
        if (a === "newpl")
          return this.ask("New playlist", "", (n) => {
            Store.createPlaylist(n);
            this.toast("Playlist created");
            this.route();
          });
        if (a === "rename") {
          const pl = Store.getPlaylist(act.dataset.id);
          if (!pl) return;
          return this.ask("Rename playlist", pl.name, (n) => {
            Store.renamePlaylist(act.dataset.id, n);
            this.toast("Playlist renamed");
            this.route();
          });
        }
        if (a === "delpl") {
          return this.confirm(
            "Delete playlist",
            "Are you sure you want to delete this playlist?",
            () => {
              Store.deletePlaylist(act.dataset.id);
              this.toast("Playlist deleted");
              location.hash = "#/playlists";
            },
          );
        }
        if (a === "playall") {
          const queueList =
            this.pageList && this.pageList.length
              ? this.pageList
              : this.lists["l" + this.n];
          return queueList && queueList.length
            ? Player.play(queueList, 0)
            : this.toast("No songs to play.");
        }
        if (a === "play" && list) {
          return Player.play(list, +item.dataset.i);
        }
        if (a === "qplay") {
          const i = +act.dataset.i;
          const qList = Player.queue || Player.list || [];
          if (qList[i]) Player.play(qList, i);
          return this.route();
        }
        if (a === "qrm") {
          const i = +act.dataset.i;
          if (Array.isArray(Player.queue)) Player.queue.splice(i, 1);
          else if (Array.isArray(Player.list)) Player.list.splice(i, 1);
          this.toast("Removed from queue");
          return this.route();
        }
        if (a === "qclear") {
          if (Array.isArray(Player.queue)) Player.queue.length = 0;
          else if (Array.isArray(Player.list)) Player.list.length = 0;
          this.toast("Queue cleared");
          return this.route();
        }
      }

      if (e.target.closest("a")) return;
      if (list) Player.play(list, +item.dataset.i);
    });

    this.route();
  },
};

App.init();