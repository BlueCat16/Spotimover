# SpotiMover

Move or copy every song from one Spotify playlist to another, right in your browser.

No install. No server. No Spotify Client Secret.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-bluecat16.github.io%2FSpotimover-1ed760?style=flat-square&logo=githubpages&logoColor=white)](https://bluecat16.github.io/Spotimover/)
[![HTML](https://img.shields.io/badge/HTML-single%20file-e34f26?style=flat-square&logo=html5&logoColor=white)](./index.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

## Live demo

https://bluecat16.github.io/Spotimover/

## What is SpotiMover?

SpotiMover is a small web app that moves music between Spotify playlists. You sign in with Spotify, pick a source playlist and a destination playlist, then **Copy all songs** or **Move all songs** with one click.

The whole app is one file: `index.html`. It runs fully in the browser and uses Spotify's PKCE login flow, so no secret key or backend is needed.

## Features

- **Copy** every track from one playlist to another.
- **Move** every track and remove the originals from the source playlist.
- Works with your own playlists and collaborative playlists you can edit.
- Handles large playlists: reads playlists page by page and adds/removes songs in batches of 100.
- Skips items that are not tracks, such as podcast episodes.
- Keeps only your Spotify Client ID and login state in `localStorage`.
- Simple dark interface with no build step and no dependencies.

## How to use

1. Open the [live demo](https://bluecat16.github.io/Spotimover/).
2. Create a free app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard):
   - Add `https://bluecat16.github.io/Spotimover/` as a **Redirect URI**.
   - Save the app and copy its **Client ID**.
3. Paste the Client ID into SpotiMover and click **Connect Spotify**.
4. Approve the requested permissions.
5. Choose a **From playlist** and a **To playlist**.
6. Click **Copy all songs** or **Move all songs**.

> Moving removes the original songs from the source playlist after they are copied. You must confirm before a move starts.

### Running locally

To run the app from your own copy, open `index.html` from a local web server and change `REDIRECT_URI` in the script to match your address. Add that same address as a Redirect URI in your Spotify app settings.

## Permissions

SpotiMover asks Spotify for these scopes:

| Scope | Why |
| --- | --- |
| `playlist-read-private` | Read your private playlists. |
| `playlist-read-collaborative` | Read collaborative playlists. |
| `playlist-modify-private` | Add and remove songs in private playlists. |
| `playlist-modify-public` | Add and remove songs in public playlists. |

Login uses OAuth 2.0 with PKCE (`S256`), and the app checks the `state` value before it finishes login.

## Project structure

```
Spotimover/
├── index.html   # The full app: HTML, CSS and JavaScript
├── README.md    # This file
└── LICENSE      # MIT License
```

## Limitations

- Needs a Spotify account and your own Spotify Client ID.
- Only transfers tracks. Local files and podcast episodes are skipped.
- Moving songs removes them from the source playlist. Copy first if you want a backup.

## License

[MIT](./LICENSE) © BlueCat16
