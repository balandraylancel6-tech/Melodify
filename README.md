# Melodify – Your Personal Music Universe

A music discovery website built with plain HTML, CSS and vanilla JavaScript. Search millions of songs with the free iTunes Search API and listen to 30-second previews.

## Run it
1. Download or unzip the `melodify` folder.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).
3. You need an internet connection (music data and previews come from iTunes).

If your browser blocks requests when opening the file directly, start a tiny local server instead:
```
cd melodify
python3 -m http.server 8000
```
then visit http://localhost:8000.

## Features
- **Home** – featured music, trending songs, popular artists, recently played
- **Explore** – search songs, artists, albums; browse genres
- **My Playlists** – create, rename, delete, add and remove songs
- **Favorites** – like and unlike songs with the ♡ button
- **Artist / Album pages** – popular songs and albums
- **Player** – play/pause, next/previous, progress, volume, Space bar to toggle
- Everything is saved in your browser with LocalStorage

## Project structure
```
index.html        page shell (sidebar, search, player)
css/base.css      colors, fonts, buttons, loader, modal, toast
css/layout.css    sidebar, search bar, page layout
css/components.css  cards, song rows, page headers
css/player.css    bottom music player
css/pages/        one CSS file per screen:
  home.css  explore.css  playlists.css  favorites.css  artist.css
js/storage.js     LocalStorage: favorites, playlists, history
js/api.js         iTunes API calls (Fetch)
js/player.js      HTML Audio player logic
js/app.js         router, pages, buttons and modals
```
Pages use hash routing (`#/home`, `#/explore`, `#/playlists`, `#/favorites`, `#/artist/ID`), so no server is needed.

## Notes
iTunes provides only 30-second previews, and some tracks have none (those are hidden). Clearing your browser data erases playlists and favorites.
