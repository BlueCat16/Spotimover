# SpotiMover

Move, copy, merge and clean up your Spotify playlists and Liked Songs in bulk. Import YouTube playlists into Spotify, or export Spotify playlists to YouTube.

Everything runs in your browser. No install. No server. No Spotify Client Secret.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-bluecat16.github.io%2FSpotimover-1ed760?style=flat-square&logo=githubpages&logoColor=white)](https://bluecat16.github.io/Spotimover/)
[![HTML](https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-no%20build%20step-e34f26?style=flat-square&logo=html5&logoColor=white)](./index.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

## Live demo

https://bluecat16.github.io/Spotimover/

## What is SpotiMover?

SpotiMover is a small web app for managing Spotify playlists in bulk. There are two ways to use it:

- **Free mode** — no Spotify login, no Client ID, no Premium. SpotiMover reads YouTube playlists and prepares the song list. You then move the list to Spotify with [TuneMyMusic](https://www.tunemymusic.com/) or [Soundiiz](https://soundiiz.com/) (free accounts; see limits below).
- **Spotify login** — sign in with your own Spotify app Client ID for the full tools: copy, move, merge, rename and clean up playlists and Liked Songs in bulk, and direct export to YouTube.

It moves playlists in both directions:

| Direction | Source app | Destination app |
| --- | --- | --- |
| Import (YouTube → Spotify) | YouTube playlist | Spotify: a new playlist, an existing playlist, or your Liked Songs |
| Export (Spotify → YouTube) | Spotify: a playlist or your Liked Songs | YouTube: a new playlist (private, unlisted or public) |

SpotiMover matches songs between the two apps with a scoring system. Weak or missing matches are never added automatically, and every song that was not included is listed in a report with the reason. You can also download the report as a text file.

The app is static files (HTML, CSS and JavaScript) that run fully in the browser. It uses Spotify's PKCE login flow, the YouTube Data API v3, and Google sign-in for export.

## Features

### Free mode (no Premium)

- Start from the login screen with **Start Free mode**. No Spotify login on this site.
- **Import from YouTube:** paste a YouTube playlist link and a free YouTube Data API key. Pick the videos you want, then send them to Spotify with **TuneMyMusic** (easiest: paste the YouTube link there; free plan up to 500 songs) or **Soundiiz** (copy the song list, then use Import → From Plain Text; free plan up to 200 songs per transfer).
- You can also download the song list as a `.txt` file.
- **Build a song list (paste a list):** open the **Song list** tab. Paste one song per line (use `Artist - Song`) or load a `.txt` file. Duplicate lines are removed. Select the songs you want. You can copy the list for Soundiiz (first 200 songs) or download the list as a `.txt` file.
- **Export to YouTube:** free mode opens TuneMyMusic or Soundiiz with Spotify → YouTube. Those sites connect to your Spotify account on their own sites.
- The Playlists tab, Liked Songs and direct Spotify → YouTube export need the Spotify login (your own Spotify app).

### Bulk playlist tools

- **Liked Songs (Spotify)** — your Spotify Liked Songs appear at the top of the list with a ♥ badge. Use them as a source or as a destination.
- **Merge selected into new** — copy all songs from one or more selected playlists into a new playlist.
- **Copy selected to destination** — copy songs from one or more selected playlists into an existing playlist or Liked Songs.
- **Move playlist to destination** — copy all songs to the destination, then remove them from the source.
- **Remove duplicates** — keep one copy of each repeated song in a playlist. (Not for Liked Songs.)
- **Rename** playlists you own.
- **New playlist** — create an empty playlist (private by default, or public if you tick the option).
- **Remove from library** — remove one or more playlists from your Spotify library (unfollow). (Not for Liked Songs.)
- **Skip songs already in the destination** — optional duplicate check for copy, move and merge.
- Search your playlists, select them with checkboxes, and see song counts, ownership and public/private state.

### Import: YouTube → Spotify

- Paste a YouTube playlist link (public or unlisted) and a free YouTube Data API key.
- SpotiMover reads the video titles from YouTube and searches Spotify for each song.
- Each video shows its Spotify match with a confidence label (**high**, **medium** or **low**).
- Rows with only a weak guess are **not selected**. Tick the row to accept the guess, or use **Change** to search and pick another song by hand.
- Choose the **Destination (Spotify)**: a new playlist, an existing playlist, or your Spotify Liked Songs. Songs already in an existing playlist or in Liked Songs are skipped.
- A report shows every song that was not included and why. You can download the report.

### Export: Spotify → YouTube

- Connect your Google account (one time per session) with a Google OAuth Client ID.
- Choose a Spotify playlist or Liked Songs and click **Load Spotify playlist**.
- SpotiMover searches YouTube for each song and scores every result.
- Review the list: each song shows its YouTube match with a confidence label. Weak guesses are **not selected** unless you tick them. Use **Change** to search YouTube by hand.
- Choose the YouTube playlist privacy (**private**, **unlisted** or **public**) and click **Create YouTube playlist**.
- SpotiMover creates the YouTube playlist, adds the selected videos, and shows a link to the new playlist.
- A report lists every song that was not matched, not selected, or could not be added to YouTube, with the reason. You can download the report.

## How matching works

SpotiMover cleans common video-title noise (such as "Official Video", "Lyrics", "Audio" and "HD"), then searches the other app for each song. It scores each result by how many words match the song title and the artist or channel name, and picks the best result.

- **High (82–100)**: strong match. Selected automatically.
- **Medium (60–81)**: likely match. Selected automatically.
- **Low (under 60)**: weak guess. **Not selected** automatically; it is shown as a suggestion and listed in the report. Tick the row to accept it, or use **Change** to pick another result.
- **No match**: nothing scored above zero. Use **Change** to find the song by hand.

A different version of a song (remix, cover, live, slowed, karaoke, instrumental, and so on) gets a lower score unless the source title asks for that version. When the first search is weak, SpotiMover tries a second search with the song part of the title (the text after "Artist - ").

Not every song exists in the other app (covers, live versions, unreleased songs, region blocks). Those rows stay unmatched and appear in the report with the reason.

## How to use

### 1. Free mode (no Spotify login, no Premium)

1. Open the [live demo](https://bluecat16.github.io/Spotimover/) and click **Start Free mode**.
1b. **Build a song list (paste a list):** open the **Song list** tab. Paste one song per line (use `Artist - Song`) or load a `.txt` file. Select the songs you want.
2. **YouTube → Spotify:** open the **Import from YouTube** tab. Paste a free YouTube Data API key and a YouTube playlist link, then click **Load YouTube playlist**. Select the videos you want.
3. Click **Open TuneMyMusic (YouTube → Spotify)** and paste the YouTube playlist link there, or click **Copy song list for Soundiiz**, then open Soundiiz and use **Import → From Plain Text** and pick Spotify. You can also **Download song list (.txt)**.
4. **Spotify → YouTube:** open the **Export to YouTube** tab and click the TuneMyMusic or Soundiiz button. Connect Spotify and YouTube on that site and transfer the playlist.

Free plan limits of those sites:

- **TuneMyMusic:** up to 500 songs per transfer.
- **Soundiiz:** one playlist at a time, up to 200 songs per transfer. Favorites (Liked Songs) are not included in the free plan.
- Some features on those sites may need their paid plan. SpotiMover does not run these sites; they have their own rules and privacy policies.

### 2. Create a Spotify app (one time, for Spotify login)

1. Open the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create an app.
2. Add this **Redirect URI**: `https://bluecat16.github.io/Spotimover/`
   (the login screen shows the exact Redirect URI for the page you opened).
3. Save the app and copy its **Client ID**.

No Client Secret is needed. Spotify's rules decide who can create an app; see Limitations.

### 3. Use the Playlists tab

1. Open the [live demo](https://bluecat16.github.io/Spotimover/).
2. Paste your Client ID and click **Connect Spotify**.
3. Choose a **Destination** (a Spotify playlist or Liked Songs) when an action needs one.
4. Tick the playlists (or Liked Songs) you want to work with.
5. Click an action button. SpotiMover shows progress and a result message.

> **Move** removes the original songs from the source playlist (or from Liked Songs) after they are added to the destination. A confirmation dialog appears first.

### 4. Import a YouTube playlist into Spotify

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
4. Check the matches and the report. Use **Change** to search and pick another song, tick weak guesses you want, or untick rows you do not want.
5. Choose the **Destination (Spotify)** and click the import button.

### 5. Export a Spotify playlist to YouTube

You need a Google OAuth **Web client ID** (one time). A YouTube API key cannot create playlists.

1. In the [Google Cloud Console](https://console.cloud.google.com/), open the same project (with **YouTube Data API v3** enabled).
2. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External** (or Internal for a Workspace account).
   - Fill in the app name and your email.
   - While the app is in **Testing**, add your own Google account under **Test users**.
3. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
4. Choose **Web application**.
5. Under **Authorized JavaScript origins**, add `https://bluecat16.github.io` (no path).
6. Create it and copy the **Client ID**. No client secret is needed.

Then:

1. Open the **Export to YouTube** tab.
2. Paste the Google Client ID and click **Connect YouTube**. Allow access in the Google popup.
3. Choose the **Spotify source** (a playlist or Liked Songs) and click **Load Spotify playlist**.
4. SpotiMover searches YouTube and scores the matches. You can press **Stop matching** at any time.
5. Check the matches and the report. Use **Change** to search YouTube and pick another video, tick weak guesses you want, or untick rows.
6. Choose the privacy (private, unlisted or public) and click **Create YouTube playlist**.
7. A new YouTube playlist is created and the selected videos are added. The link appears in the status line and the report.

> The export tab needs a YouTube channel on the connected Google account. If the account has no channel, YouTube returns an error; create a channel first.

## Reports: what went wrong and which songs were skipped

Both the Import and Export tabs show a report box below the song list, with a **Download report** button. The report lists every song that is not part of the final playlist, with the reason:

- **No match found**: the other app has no good result for this song.
- **Weak guess**: a result existed but scored below 60/100. The best guess and its score are shown; it is not selected.
- **Search failed**: the search request failed (for example, YouTube quota used up, invalid key, or Google sign-in expired).
- **Not selected**: you unticked the row.
- **Not added to YouTube**: adding the video failed (for example, quota used up or video not available). If the quota runs out, the remaining songs are marked "Not tried".

The report also shows totals: songs loaded, matched, selected, and the created YouTube playlist link.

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

### YouTube and Google

- Import (reading a YouTube playlist): uses the YouTube Data API v3 with your API key. Read-only.
- Export (creating a YouTube playlist and adding videos): uses Google sign-in with the scope `https://www.googleapis.com/auth/youtube`. The Google access token is kept in `sessionStorage` and expires after about one hour.
- Requests go directly from your browser to Google.

### Where your data is stored

- Spotify access token, refresh token and Client ID: `localStorage` of your browser.
- YouTube API key and Google OAuth Client ID: `localStorage` of your browser.
- Google access token: `sessionStorage` of your browser tab.
- No analytics, no cookies, no backend server. Nothing is sent anywhere except Spotify and Google.

## API notes

Spotify Web API:

- `GET /me/playlists`, `POST /me/playlists`, `PUT /playlists/{id}` (rename).
- `GET /playlists/{id}/items`, `POST /playlists/{id}/items`, `DELETE /playlists/{id}/items`, `PUT /playlists/{id}/items` (replace items).
- `GET /me/tracks` (read Liked Songs, pages of 50).
- `PUT /me/library` and `DELETE /me/library` (save/remove tracks in Liked Songs, remove playlists).
- `GET /search?type=track&limit=10` (the current limit maximum is 10).
- Batches: playlist songs are added/removed in groups of 100; Liked Songs and library changes in groups of 40.

YouTube Data API v3:

- Import: `playlists.list` (title) and `playlistItems.list` (`snippet,contentDetails`) with an API key.
- Export: `search.list` (`part=snippet&type=video&maxResults=5`), `playlists.insert`, and `playlistItems.insert` with the Google OAuth token.

Google sign-in: Google Identity Services token model (`https://accounts.google.com/gsi/client`), scope `https://www.googleapis.com/auth/youtube`.

## Project structure

```
Spotimover/
├── index.html   # Page layout (Playlists, Import, Export tabs)
├── style.css    # Styles
├── app.js       # Auth, Spotify API, bulk tools, Liked Songs, YouTube import/export, matching, reports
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
4. For export, add the local origin shown on the Export tab (for example `http://localhost:8000`) to the **Authorized JavaScript origins** of your Google OAuth client.
5. If you use a YouTube API key with website restrictions, add the local address to the allowed websites.

## Limitations

- **Free mode:** no Spotify login on this site, but transfers use TuneMyMusic or Soundiiz (free accounts). TuneMyMusic free: up to 500 songs. Soundiiz free: one playlist at a time, up to 200 songs; no Liked Songs. Free mode does not include the Playlists tab or direct Spotify → YouTube matching. The YouTube side still needs a free YouTube Data API key.
- **Spotify login:** needs a Spotify account and your own Spotify Client ID. Spotify currently requires the app owner to have Premium to create a Spotify app, so the app owner needs Premium; visitors added to that app can be free accounts.
- You can only read and change playlists you own or collaborate on. Followed playlists you do not own cannot be edited. Liked Songs are always available for your own account.
- Liked Songs cannot be renamed, removed from the library, or cleaned of duplicates.
- Only tracks are transferred. Local files, podcast episodes and unavailable songs are skipped.
- **Move** removes songs from the source playlist (or Liked Songs) after copying them to the destination.
- **Remove duplicates**: if the playlist has 100 tracks or fewer, the order is kept exactly. For larger playlists (or playlists with episodes), every copy of a repeated song is removed and one copy is added back at the end of the playlist.
- **Import** needs a public or unlisted YouTube playlist and a YouTube Data API key. Private playlists and YouTube's "Watch later" list do not work with an API key.
- **Export** needs a Google OAuth Client ID and Google sign-in. It creates a new YouTube playlist each time; it does not add videos to an existing YouTube playlist.
- **YouTube quota**: the free daily quota is 10,000 units per project. Search costs about 100 units per song; creating a playlist costs 50 units; adding a video costs 50 units. A 30-song export uses about 4,550 units. Exports of large playlists may hit the quota; the report shows which songs were not added.
- YouTube is used for the song list only. Media is never downloaded.

## License

[MIT](./LICENSE) © BlueCat16
