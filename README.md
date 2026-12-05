# Vinyl Focus for YouTube Music

Vinyl Focus is a Chrome and Edge extension that hides the queue and recommendations behind a full-screen player. The current track's artwork sits at the center of a vinyl record that spins during playback and stops when paused.

## Try it locally

1. Download and unzip this repository, or clone it.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**, select **Load unpacked**, and choose the folder containing `manifest.json`.
4. Open or refresh YouTube Music. Start a playlist, then select the **Vinyl Focus** record icon immediately to the right of **Shuffle** in the bottom player.
5. Use the playback controls or press **Esc** to return to YouTube Music.

The playlist keeps advancing in focus mode. Vinyl Focus follows your browser's reduced-motion preference.

## How it works

The extension runs on `music.youtube.com` and uses the site's existing playback controls. There is no account setup or build step. Focus mode uses the current track information already available in the page.

This project is independent of YouTube.
