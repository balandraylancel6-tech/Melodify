// App: router, page views and UI helpers
const App = {
  lists: {},
  n: 0,
  qList: [],
  qIdx: -1,
  qPlaying: false,
  audio: null,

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

  // ---------- audio & queue state (standalone, no Player.js needed) ----------
  getAudioSrc(track) {
    return (
      track?.preview ||
      track?.previewUrl ||
      track?.audio ||
      track?.audioUrl ||
      track?.streamUrl ||
      track?.url ||
      ""
    );
  },

  formatTime(sec) {
    const safe = Number.isFinite(sec) && sec >= 0 ? Math.floor(sec) : 0;
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  },

  syncQueueSpin() {
    const card = this.$('[data-page="queue"] .now-playing-card');
    if (!card) return;
    const hasTrack = this.qIdx >= 0 && Boolean(this.qList[this.qIdx]);
    card.classList.toggle("is-playing", Boolean(hasTrack && this.qPlaying));
  },

  syncPlayerBar() {
    const now = this.qIdx >= 0 && this.qList[this.qIdx] ? this.qList[this.qIdx] : null;
    const titleEl = this.$("#pTitle");
    const artistEl = this.$("#pArtist");
    const artEl = this.$("#pArt");
    const playBtn = this.$("#pPlay");
    const favBtn = this.$("#pFav");

    if (titleEl) {
      titleEl.textContent = now ? now.name || now.title || "Untitled" : "Nothing playing";
    }
    if (artistEl) {
      artistEl.textContent = now ? now.artist || "Unknown artist" : "Pick a song to start";
    }
    if (artEl) {
      artEl.src = now?.art || "";
      artEl.alt = now ? now.name || now.title || "" : "";
    }
    if (playBtn) {
      playBtn.textContent = this.qPlaying ? "❚❚" : "▶";
      playBtn.setAttribute("aria-pressed", String(this.qPlaying));
    }
    if (favBtn) {
      const isFav = now ? Store.isFav(now.id) : false;
      favBtn.textContent = isFav ? "♥" : "♡";
      favBtn.classList.toggle("on", isFav);
      favBtn.setAttribute("aria-pressed", String(isFav));
    }
  },

  ensureAudio() {
    if (this.audio) return this.audio;
    const el = new Audio();
    const volEl = this.$("#pVol");
    if (volEl) el.volume = Number(volEl.value ?? 0.7);

    el.addEventListener("loadedmetadata", () => {
      const pDur = this.$("#pDur");
      if (pDur && Number.isFinite(el.duration) && el.duration > 0) {
        pDur.textContent = this.formatTime(el.duration);
      }
    });

    el.addEventListener("timeupdate", () => {
      const cur = el.currentTime || 0;
      const dur =
        Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 30;
      const seek = this.$("#pSeek");
      const pCur = this.$("#pCur");
      const pDur = this.$("#pDur");

      if (seek && !seek.dataset.seeking) {
        seek.value = String(Math.min(100, Math.max(0, (cur / dur) * 100)));
      }
      if (pCur) pCur.textContent = this.formatTime(cur);
      if (pDur) pDur.textContent = this.formatTime(dur);
    });

    el.addEventListener("play", () => {
      this.qPlaying = true;
      this.syncPlayerBar();
      this.syncQueueSpin();
    });

    el.addEventListener("pause", () => {
      this.qPlaying = false;
      this.syncPlayerBar();
      this.syncQueueSpin();
    });

    el.addEventListener("ended", () => {
      if (this.qIdx + 1 < this.qList.length) {
        this.qIdx += 1;
        this.playCurrentAudio(true);
        if (location.hash.startsWith("#/queue")) this.route();
      } else {
        this.qPlaying = false;
        this.syncPlayerBar();
        this.syncQueueSpin();
        if (location.hash.startsWith("#/queue")) this.route();
      }
    });

    el.addEventListener("error", () => {
      this.qPlaying = false;
      this.syncPlayerBar();
      this.syncQueueSpin();
      this.toast("Unable to play audio preview.");
    });

    this.audio = el;
    return el;
  },

  playCurrentAudio(restart = true) {
    const el = this.ensureAudio();
    const now = this.qIdx >= 0 && this.qList[this.qIdx] ? this.qList[this.qIdx] : null;
    this.syncPlayerBar();

    if (!now) {
      el.pause();
      this.qPlaying = false;
      this.syncQueueSpin();
      return;
    }

    const src = this.getAudioSrc(now);
    if (!src) {
      this.qPlaying = false;
      this.syncPlayerBar();
      this.syncQueueSpin();
      this.toast("No preview audio available for this track.");
      return;
    }

    if (el.src !== src) {
      el.src = src;
    }
    if (restart) {
      el.currentTime = 0;
    }

    el.play()
      .then(() => {
        this.qPlaying = true;
        this.syncPlayerBar();
        this.syncQueueSpin();
      })
      .catch(() => {
        this.qPlaying = false;
        this.syncPlayerBar();
        this.syncQueueSpin();
        this.toast("Tap Play again to start audio.");
      });
  },

  setQueue(tracks, startIndex = 0, play = true) {
    this.qList = Array.isArray(tracks) ? [...tracks] : [];
    this.qIdx = this.qList.length
      ? Math.max(0, Math.min(startIndex, this.qList.length - 1))
      : -1;

    const current = this.qIdx >= 0 ? this.qList[this.qIdx] : null;
    if (current && typeof Store.addRecent === "function") {
      Store.addRecent(current);
    }

    if (play && current) {
      this.playCurrentAudio(true);
    } else {
      this.qPlaying = false;
      this.syncPlayerBar();
      this.syncQueueSpin();
    }
  },

  syncFavButtons(trackId) {
    const isFav = Store.isFav(trackId);
    document.querySelectorAll(`.row[data-id="${trackId}"] .fav`).forEach((b) => {
      b.textContent = isFav ? "♥" : "♡";
      b.classList.toggle("on", isFav);
      b.setAttribute("aria-pressed", String(isFav));
    });
    const now = this.qIdx >= 0 && this.qList[this.qIdx] ? this.qList[this.qIdx] : null;
    if (now && String(now.id) === String(trackId)) {
      this.syncPlayerBar();
    }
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
        (t, i) => `<div class="card" data-list="${id}" data-i="${i}" data-id="${this.esc(t.id)}">
      <img src="${this.esc(t.art)}" alt="" loading="lazy"><b>${this.esc(t.name)}</b><span>${this.esc(t.artist)}</span><button type="button" class="fab" aria-label="Play ${this.esc(t.name)}">▶</button></div>`,
      )
      .join("")}</div>`;
  },
  rows(tracks, remove) {
    const id = this.reg(tracks);
    return `<div class="tracks">${tracks
      .map(
        (t, i) => `<div class="row" data-list="${id}" data-i="${i}" data-id="${this.esc(t.id)}">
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
    this.syncFavButtons(t.id);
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
      const recent = typeof Store.recent === "function" ? Store.recent() : [];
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
      if (!A.qList.length) {
        const recent = typeof Store.recent === "function" ? Store.recent() : [];
        if (recent.length) {
          A.qList = [...recent];
          A.qIdx = 0;
          A.qPlaying = false;
        }
      }

      const now = A.qIdx >= 0 && A.qList[A.qIdx] ? A.qList[A.qIdx] : null;
      const upcoming = A.qList
        .map((t, i) => ({ t, i }))
        .filter(({ i }) => i !== A.qIdx);

      const nowHtml = now
        ? `<div class="now-playing-card ${A.qPlaying ? "is-playing" : ""}">
            <div class="avatar">${now.art ? `<img src="${A.esc(now.art)}" alt="">` : "♫"}</div>
            <div>
              <span>${A.qPlaying ? "Now Playing" : "Paused / Ready"}</span>
              <h2>${A.esc(now.name || now.title || "Untitled")}</h2>
              <p>${A.esc(now.artist || "Unknown artist")}</p>
            </div>
            <button type="button" class="btn ghost" data-act="qtoggle">${A.qPlaying ? "Pause" : "Play"}</button>
          </div>`
        : `<div class="now-playing-card">
            <div class="avatar">♫</div>
            <div>
              <span>Now Playing</span>
              <h2>Nothing playing</h2>
              <p>Pick a song from Home or Explore to start your queue.</p>
            </div>
          </div>`;

      const listHtml = upcoming.length
        ? `<div class="queue-list">${upcoming
            .map(
              ({ t, i }) => `<div class="queue-item">
                <div class="meta">
                  <b>${A.esc(t.name || t.title || "Untitled")}</b>
                  <span>${A.esc(t.artist || "Unknown artist")}</span>
                </div>
                <div class="actions">
                  <button type="button" class="icon" data-act="qplay" data-i="${i}" title="Play now">▶</button>
                  <button type="button" class="icon" data-act="qrm" data-i="${i}" title="Remove">✕</button>
                </div>
              </div>`,
            )
            .join("")}</div>`
        : `<div class="queue-empty">
            <p>No upcoming songs in queue.</p>
            <a href="#/home">Go to Home</a>
          </div>`;

      return `<section data-page="queue">
        <div class="queue-head">
          <h1 class="page-title">Up Next</h1>
          <button type="button" class="btn ghost" data-act="qclear">Clear queue</button>
        </div>
        ${nowHtml}
        ${listHtml}
      </section>`;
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
      this.syncPlayerBar();
      this.syncQueueSpin();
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

    this.ensureAudio();
    this.syncPlayerBar();

    const searchForm = this.$("#searchForm");
    if (searchForm) {
      searchForm.onsubmit = (e) => {
        e.preventDefault();
        const q = this.$("#searchInput").value.trim();
        if (q) location.hash = "#/explore/" + encodeURIComponent(q);
      };
    }

    // Bottom player controls (#pPlay, #pPrev, #pNext, #pFav, #pSeek, #pVol)
    const pPlay = this.$("#pPlay");
    if (pPlay) {
      pPlay.onclick = () => {
        if (this.qIdx < 0 && this.qList.length) {
          this.qIdx = 0;
        }
        if (this.qIdx < 0) return this.toast("Pick a song to start.");
        const el = this.ensureAudio();
        if (el.paused || !this.qPlaying) {
          this.playCurrentAudio(false);
        } else {
          el.pause();
        }
        if (location.hash.startsWith("#/queue")) this.route();
      };
    }

    const pPrev = this.$("#pPrev");
    if (pPrev) {
      pPrev.onclick = () => {
        if (!this.qList.length) return;
        this.qIdx = this.qIdx > 0 ? this.qIdx - 1 : this.qList.length - 1;
        if (typeof Store.addRecent === "function") Store.addRecent(this.qList[this.qIdx]);
        this.playCurrentAudio(true);
        if (location.hash.startsWith("#/queue")) this.route();
      };
    }

    const pNext = this.$("#pNext");
    if (pNext) {
      pNext.onclick = () => {
        if (!this.qList.length) return;
        this.qIdx = this.qIdx + 1 < this.qList.length ? this.qIdx + 1 : 0;
        if (typeof Store.addRecent === "function") Store.addRecent(this.qList[this.qIdx]);
        this.playCurrentAudio(true);
        if (location.hash.startsWith("#/queue")) this.route();
      };
    }

    const pFav = this.$("#pFav");
    if (pFav) {
      pFav.onclick = () => {
        const now = this.qIdx >= 0 && this.qList[this.qIdx] ? this.qList[this.qIdx] : null;
        if (now) this.toggleFav(now);
      };
    }

    const pSeek = this.$("#pSeek");
    if (pSeek) {
      pSeek.addEventListener("input", () => {
        pSeek.dataset.seeking = "1";
        const el = this.ensureAudio();
        const dur =
          Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 30;
        const nextTime = (Number(pSeek.value) / 100) * dur;
        const pCur = this.$("#pCur");
        if (pCur) pCur.textContent = this.formatTime(nextTime);
      });
      pSeek.addEventListener("change", () => {
        const el = this.ensureAudio();
        const dur =
          Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 30;
        el.currentTime = (Number(pSeek.value) / 100) * dur;
        delete pSeek.dataset.seeking;
      });
    }

    const pVol = this.$("#pVol");
    if (pVol) {
      pVol.addEventListener("input", () => {
        this.ensureAudio().volume = Number(pVol.value);
      });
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
          if (queueList && queueList.length) {
            this.setQueue(queueList, 0, true);
          } else {
            this.toast("No songs to play.");
          }
          return;
        }
        if (a === "play" && list) {
          this.setQueue(list, +item.dataset.i, true);
          return;
        }
        if (a === "qtoggle") {
          if (this.qIdx >= 0) {
            const el = this.ensureAudio();
            const src = this.getAudioSrc(this.qList[this.qIdx]);
            if (!src) {
              this.qPlaying = !this.qPlaying;
            } else if (el.paused || !this.qPlaying) {
              this.playCurrentAudio(false);
            } else {
              el.pause();
            }
          }
          return this.route();
        }
        if (a === "qplay") {
          const i = +act.dataset.i;
          if (this.qList[i]) {
            this.qIdx = i;
            if (typeof Store.addRecent === "function") {
              Store.addRecent(this.qList[i]);
            }
            this.playCurrentAudio(true);
          }
          return this.route();
        }
        if (a === "qrm") {
          const i = +act.dataset.i;
          if (i >= 0 && i < this.qList.length) {
            const removingCurrent = i === this.qIdx;
            this.qList.splice(i, 1);
            if (i < this.qIdx) {
              this.qIdx -= 1;
            } else if (removingCurrent) {
              if (this.qList.length) {
                this.qIdx = Math.min(i, this.qList.length - 1);
                if (this.qPlaying) this.playCurrentAudio(true);
                else this.syncPlayerBar();
              } else {
                this.qIdx = -1;
                this.qPlaying = false;
                this.ensureAudio().pause();
                this.syncPlayerBar();
              }
            }
            this.toast("Removed from queue");
          }
          return this.route();
        }
        if (a === "qclear") {
          this.qList = [];
          this.qIdx = -1;
          this.qPlaying = false;
          this.ensureAudio().pause();
          this.syncPlayerBar();
          this.toast("Queue cleared");
          return this.route();
        }
      }

      if (e.target.closest("a")) return;
      if (list) {
        this.setQueue(list, +item.dataset.i, true);
      }
    });

    this.route();
  },
};

App.init();