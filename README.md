# SpotiMover

Move, copy, merge and clean up your Spotify playlists and Liked Songs in bulk. Import YouTube playlists into Spotify.

Everything runs in your browser. No install. No server. No Spotify Client Secret.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-bluecat16.github.io%2FSpotimover-1ed760?style=flat-square&logo=githubpages&logoColor=white)](https://bluecat16.github.io/Spotimover/)
[![HTML](https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-no%20build%20step-e34f26?style=flat-square&logo=html5&logoColor=white)](./index.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

## Live demo

https://bluecat16.github.io/Spotimover/

## What is SpotiMover?

SpotiMover is a small web app for managing Spotify playlists in bulk. You sign in with Spotify, then you can copy, move, merge, rename and clean up playlists — and your Spotify Liked Songs — with a few clicks.

It also imports YouTube playlists: SpotiMover reads the video titles from a YouTube playlist, matches them to songs on Spotify, lets you review the matches, and sends them to a new Spotify playlist, an existing Spotify playlist, or your Spotify Liked Songs.

Apps used:

| Direction | App |
| --- | --- |
| Manage lists | Spotify (playlists and Liked Songs) |
| Import source | YouTube |
| Import destination | Spotify (new playlist, existing playlist, or Liked Songs) |

The app is static files (HTML, CSS and JavaScript) that run fully in the browser. It uses Spotify's PKCE login flow and the YouTube Data API v3.

## Features

### Bulk playlist tools

- **Liked Songs (Spotify)** — your Spotify Liked Songs appear at the top of the list with a ♥ badge. Use them as a source: merge them into a new playlist, copy them to a destination, or move songs out of Liked Songs. Use them as a destination: copy or move songs into Liked Songs, or import from YouTube into Liked Songs.
- **Merge selected into new** — copy all songs from one or more selected playlists into a new playlist.
- **Copy selected to destination** — copy songs from one or more selected playlists into an existing playlist or Liked Songs.
- **Move playlist to destination** — copy all songs to a destination playlist (or Liked Songs), then remove them from the source playlist (or Liked Songs).
- **Remove duplicates** — find songs that appear more than once in a playlist and keep one copy of each. (Not for Liked Songs; Spotify does not keep duplicates there.)
- **Rename** playlists you own.
- **New playlist** — create an empty playlist (private by default, or public if you tick the option).
- **Remove from library** — remove one or more playlists from your Spotify library (unfollow). Works in batches. (Not for Liked Songs.)
- **Skip songs already in the destination** — optional duplicate check for copy, move and merge.
- Search your playlists, select them with checkboxes, and see song counts, ownership and public/private state.

### YouTube playlist import (YouTube → Spotify)

- Paste a YouTube playlist link (public or unlisted) and a free YouTube Data API key.
- SpotiMover reads the video list from YouTube and searches Spotify for each song.
- Each video shows its Spotify match with a confidence label: **high**, **medium** or **low**.
- Use **Change** on any row to search Spotify by hand and pick a different song.
- Tick or untick rows, then choose the **Destination (Spotify)**:
  - **Create a new Spotify playlist** (default; private unless you tick "Make the new playlist public"),
  - **an existing Spotify playlist** (duplicates already in it are skipped), or
  - **your Spotify Liked Songs** (songs already liked are skipped).
- Click **Create Spotify playlist**, **Add to selected Spotify playlist**, or **Save to Spotify Liked Songs**.

## How to use

### 1. Create a Spotify app (one time)

1. Open the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create a free app.
2. Add this **Redirect URI**: `https://bluecat16.github.io/Spotimover/`
   (the login screen shows the exact Redirect URI for the page you opened).
3. Save the app and copy its **Client ID**.
4. Note: Spotify requires the app owner to have an active **Spotify Premium** account for Development Mode apps.

No Client Secret is needed.

### 2. Use the Playlists tab

1. Open the [live demo](https://bluecat16.github.io/Spotimover/).
2. Paste your Client ID and click **Connect Spotify**.
3. Choose a **Destination** (a Spotify playlist or Liked Songs) when an action needs one.
4. Tick the playlists (or Liked Songs) you want to work with.
5. Click an action button. SpotiMover shows progress and a result message.

> **Move** removes the original songs from the source playlist (or from Liked Songs) after they are added to the destination. A confirmation dialog appears first.

### 3. Import a YouTube playlist into Spotify

You need a free YouTube Data API key (one time):

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. In **APIs & Services → Library**, enable **YouTube Data API v3**.
4. In **APIs & Services → Credentials**, click **Create credentials → API key**.
5. (Recommended) Restrict the key: under **API restrictions**, allow only **YouTube Data API v3**; under **Application restrictions**, choose **Websites** and add `https://bluecat16.github.io/*`.
6. Copy the key.

Then:

1. Open the **Import from YouTube** tab.
2. Paste your YouTube API key and the playlist link, for example `https://www.youtube.com/playlist?list=PL…`.
3. Click **Load YouTube playlist**. SpotiMover reads the videos from YouTube and matches them on Spotify. You can press **Stop matching** at any time.
4. Check the matches. Use **Change** to search and pick another song, or untick rows you do not want.
5. Choose the **Destination (Spotify)** and click the import button.

## How matching works

SpotiMover cleans common YouTube title noise (such as "Official Video", "Lyrics" and "Audio"), then searches Spotify for the cleaned title. It scores the results by how many words match the video title and the artist name, and picks the best result.

- **High** (80+): strong match.
- **Medium** (58–79): likely match, worth a quick look.
- **Low** (under 58): weak match, check it.
- **No match found**: nothing scored above zero. Use **Change** to find the song by hand.

Not every YouTube video exists on Spotify (covers, live versions, unreleased songs). Those rows stay unmatched unless you pick a song manually.

## Permissions and privacy

### Spotify scopes

| Scope | Why SpotiMover needs it |
| --- | --- |
| `playlist-read-private` | Read your private playlists and their songs. |
| `playlist-read-collaborative` | Read collaborative playlists. |
| `playlist-modify-private` | Add and remove songs in private playlists. |
| `playlist-modify-public` | Create playlists, add and remove songs in public playlists. |
| `user-library-read` | Read your Spotify Liked Songs. |
| `user-library-modify` | Add and remove songs in Liked Songs, and remove playlists from your library. |
| `user-follow-modify` | Remove playlists from your library. |

Login uses OAuth 2.0 with PKCE (`S256`). The app checks the `state` value before it finishes login and refreshes your access token automatically.

### YouTube

The app only reads public playlist data from the YouTube Data API v3. Requests go directly from your browser to Google.

### Where your data is stored

- Spotify access token, refresh token and Client ID: `localStorage` of your browser.
- YouTube API key: `localStorage` of your browser.
- No analytics, no cookies, no backend server. Nothing is sent anywhere except Spotify and Google.

## API notes

SpotiMover uses the current Spotify Web API endpoints:

- `GET /me/playlists`, `POST /me/playlists`, `PUT /playlists/{id}` (rename).
- `GET /playlists/{id}/items`, `POST /playlists/{id}/items`, `DELETE /playlists/{id}/items`, `PUT /playlists/{id}/items` (replace items).
- `GET /me/tracks` (read Spotify Liked Songs, pages of 50).
- `PUT /me/library` and `DELETE /me/library` — save or remove tracks (Liked Songs) and remove playlists from the library.
- `GET /search?type=track&limit=10` (the current limit maximum is 10).

Batches: playlist songs are added/removed in groups of 100. Liked Songs and library changes are sent in groups of 40, the Spotify limit.

YouTube:

- `playlists.list` (title) and `playlistItems.list` (`snippet,contentDetails`) from the YouTube Data API v3.

## Project structure

```
Spotimover/
├── index.html   # Page layout
├── style.css    # Styles
├── app.js       # Auth, Spotify API, bulk tools, Liked Songs, YouTube import, matching
├── README.md    # This file
└── LICENSE      # MIT License
```

There is no build step and there are no dependencies.

## Running locally

1. Serve this folder with any static file server, for example:
   ```sh
   python -m http.server 8000
   ```
2. Open `http://localhost:8000/`.
3. Add `http://localhost:8000/` as a Redirect URI in your Spotify app settings (in addition to the live URL).
4. If you use a YouTube API key with website restrictions, add the local address to the allowed websites.

## Limitations

- Needs a Spotify account and your own Spotify Client ID.
- Development Mode Spotify apps require the app owner to have Premium.
- You can only read and change playlists you own or collaborate on. Followed playlists you do not own cannot be edited. Liked Songs are always available for your own account.
- Liked Songs cannot be renamed, removed from the library, or cleaned of duplicates (Spotify keeps no duplicates there).
- Only tracks are transferred. Local files, podcast episodes and unavailable songs are skipped.
- **Move** removes songs from the source playlist (or Liked Songs) after copying them to the destination.
- **Remove from library** removes playlists from your library (unfollow). Other users keep their own copies. You can recover removed playlists from your Spotify account page.
- **Remove duplicates**: if the playlist has 100 tracks or fewer, the order is kept exactly. For larger playlists (or playlists with episodes), every copy of a repeated song is removed and one copy is added back at the end of the playlist.
- YouTube import needs a public or unlisted YouTube playlist and a YouTube Data API key. Private playlists and YouTube's "Watch later" list do not work with an API key.
- The free YouTube Data API quota is 10,000 units per day per project. Reading a playlist costs 1 unit per 50 videos.
- YouTube is used for the song list only. Audio is never downloaded.

## License

[MIT](./LICENSE) © BlueCat16
