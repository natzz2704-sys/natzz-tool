# NATZZ TOOLS

A responsive dark-mode TikTok utility web app built with HTML, CSS, vanilla JavaScript, and Node.js/Express.

## Run locally

1. Install Node.js 18 or newer.
2. Extract this project.
3. In the project folder, run:

   ```bash
   npm install
   cp .env.example .env
   npm start
   ```

4. Open `http://localhost:3000`.

## Provider configuration

The interface is functional, but media conversion and preset discovery require a real provider. No fake API or simulated download is included.

- `TIKTOK_OEMBED_URL`: TikTok oEmbed endpoint for public video metadata/thumbnail preview.
- `PRESET_SEARCH_API_URL`: your permitted preset-search service. It receives `POST { "url": "..." }` and should return `{ "results": [{ "title": "...", "url": "https://...", "source": "..." }] }`.
- `AUTHORIZED_MEDIA_API_URL`: your authorized media processor. It receives `POST { "url": "...", "purpose": "video|mp3", "quality": "128|192|320" }` and should return `{ "downloadUrl": "https://...", "filename": "..." }`.
- `MEDIA_PROVIDER_VERIFIES_RIGHTS=true`: required before media processing is enabled. Only set this if the provider actually verifies that the user has permission to download or transform the content.
- API keys are sent as Bearer tokens from the server and are never exposed to browser JavaScript.

## Important limitations

TikTok does not provide a general official endpoint for downloading arbitrary videos without a watermark or extracting their audio. This project therefore does not bypass watermarks or scrape media. Connect only a provider whose terms permit your use case and which checks creator permission. The backend does not persist submitted video files. The recent activity list exists only in the current browser session.

Preset search is provider-dependent: the backend expects a real service that can identify related preset references. If no provider is configured, the app displays a clear configuration error rather than pretending to find results.

## Production checklist

- Use HTTPS.
- Restrict CORS if you deploy the API separately.
- Add provider-specific request signing and webhook validation if required.
- Keep API keys in environment secrets, never in frontend code.
- Review provider terms, privacy policy, copyright rules, and local law.
- Consider a persistent, user-controlled history only after adding clear consent and deletion controls.
