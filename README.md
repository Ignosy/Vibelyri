# Pixelverse web demo

Static website prototype for GitHub Pages or Vercel.

## Publish with GitHub (browser only)
1. Open https://github.com/ign0sy/pixelverse
2. Choose **Add file → Upload files**.
3. Upload `index.html`, `style.css`, and `app.js` from this folder (you can also upload this README).
4. Commit to the `main` branch.
5. For Vercel: import the repository at https://vercel.com/new. Framework preset: **Other**; build command: leave empty; output directory: `.`.
6. Alternatively enable GitHub Pages in repository Settings → Pages → Deploy from a branch → `main` → `/ (root)`.

## Included now
- Responsive Pixelverse landing page and studio UI
- LRCLIB lookup for synced LRC lyrics
- Local audio file playback in the browser
- Timestamp-based lyric highlighting
- Animated visualizer

## Not included yet
Spotify OAuth, a server-side transcription service, user accounts, subscriptions/payments, and commercial lyrics licensing. Spotify is not used to access or redistribute audio. The Spotify button is currently a setup placeholder. Local audio transcription needs a separate backend and must only be used with audio the user has rights to process.

This is a demo, not a finished commercial service. LRCLIB availability and track coverage can vary. A free API endpoint does not itself grant commercial rights to display song lyrics.
