// Audio player: queue, play/pause, next/prev, progress, volume
const Player = {
  audio: new Audio(),
  queue: [],
  i: -1,
  cur: null,
  $: (id) => document.getElementById(id),
  fmt(s) {
    s = Math.floor(s || 0);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  },
  fill(el) {
    el.style.setProperty(
      "--p",
      ((el.value - el.min) / (el.max - el.min)) * 100 + "%",
    );
  },

  init() {
    const a = this.audio,
      $ = this.$;
    a.volume = Store.read("volume", 0.7);
    $("pVol").value = a.volume;
    this.fill($("pVol"));
    $("pPlay").onclick = () => this.toggle();
    $("pNext").onclick = () => this.next();
    $("pPrev").onclick = () => this.prev();
    $("pFav").onclick = () => this.cur && App.toggleFav(this.cur);
    $("pVol").oninput = (e) => {
      a.volume = e.target.value;
      Store.write("volume", a.volume);
      this.fill(e.target);
    };
    $("pSeek").oninput = (e) => {
      if (a.duration)
        a.currentTime = (e.target.value / 100) * a.duration;
      this.fill(e.target);
    };
    a.ontimeupdate = () => {
      if (!a.duration) return;
      $("pSeek").value = (a.currentTime / a.duration) * 100;
      this.fill($("pSeek"));
      $("pCur").textContent = this.fmt(a.currentTime);
      $("pDur").textContent = this.fmt(a.duration);
    };
    a.onplay = a.onpause = () => {
      $("pPlay").textContent = a.paused ? "▶" : "⏸";
    };
    a.onended = () => this.next();
    a.onerror = () => {
      App.toast("This preview could not be played. Skipping…");
      this.next();
    };
    document.addEventListener("keydown", (e) => {
      if (
        e.code === "Space" &&
        !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)
      ) {
        e.preventDefault();
        this.toggle();
      }
    });
  },
  play(queue, i) {
    this.queue = queue;
    this.i = i;
    this.load();
  },
  load() {
    const t = (this.cur = this.queue[this.i]);
    if (!t) return;
    this.audio.src = t.preview;
    this.audio
      .play()
      .catch(() => App.toast("Press play to start the preview."));
    Store.addRecent(t);
    this.$("pArt").src = t.art;
    this.$("pTitle").textContent = t.name;
    this.$("pArtist").textContent = t.artist;
    this.refresh();
  },
  toggle() {
    if (!this.cur) return App.toast("Pick a song to play first.");
    this.audio.paused ? this.audio.play() : this.audio.pause();
  },
  next() {
    if (this.queue.length) {
      this.i = (this.i + 1) % this.queue.length;
      this.load();
    }
  },
  prev() {
    if (!this.queue.length) return;
    if (this.audio.currentTime > 3) {
      this.audio.currentTime = 0;
      return;
    }
    this.i = (this.i - 1 + this.queue.length) % this.queue.length;
    this.load();
  },
  refresh() {
    document
      .querySelectorAll(".row")
      .forEach((r) =>
        r.classList.toggle(
          "playing",
          !!this.cur && r.dataset.id === this.cur.id,
        ),
      );
    const f = this.cur && Store.isFav(this.cur.id),
      b = this.$("pFav");
    b.textContent = f ? "♥" : "♡";
    b.classList.toggle("on", !!f);
  },
};
