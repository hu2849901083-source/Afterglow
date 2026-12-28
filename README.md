# Afterglow

[简体中文](README.zh-CN.md) · [Download 1.0.10](https://github.com/hu2849901083-source/Afterglow/releases/tag/1.0.10) · Obsidian desktop 1.8.0+

A film diary for the moments after the credits. Keep a still, a few lines about the evening and a ticket for each time you watched.

![Theater with a film, viewing timeline and memory reel](theater.png)

## Make your first ticket

1. Click the film icon in the ribbon. Choose **添加记录** to add a film, a date and a poster. To use English throughout, go to **Settings → Afterglow → English** first. The film pages start in Chinese and settings start in English.
2. Pick a film in **Theater**. Click **Movie ticket** and select a viewing date. The same film can have several dates.
3. Click **Download ticket**, choose a layout and save the PNG. For a widescreen ticket, choose a still and drag to frame it.

![A real ticket rendered from the sample library](stub.png)

## Find a film again

- **Theater** — Search your library or pick a poster from a category to put it on the big screen. The timeline lets you jump to another viewing.
- **My library** — Filter by status, favorites or tags. Switch between posters, a list and a calendar. Open a record to edit it or follow its viewing note.
- **Douban** — Enter your profile URL or ID. Preview your collection, review matches and choose what to import. Check the account in the web viewer if a page requires sign-in. Douban can limit requests or restrict visibility. You can also enter films manually.

![Poster view with sample films and tag filters](library.png)

![Viewing dates, personal review and ticket controls](ticket.png)

All screenshots use fictional records and original demo artwork. The images are optional and are not part of the install.

## Install or update manually

Download **main.js**, **manifest.json** and **styles.css** from the [release](https://github.com/hu2849901083-source/Afterglow/releases/tag/1.0.10). Put them in `.obsidian/plugins/afterglow-cinema/` in your vault. Reload Obsidian and enable Afterglow under Community plugins. Back up your vault before upgrading. Keep your existing data files when replacing these three files.

## Storage and privacy

- Library records, preferences, the Douban preview and media live in **Afterglow/资料**. Cached posters default to **Afterglow/附件/海报**. Viewing notes use **观影随笔**. Older installations can migrate from plugin data on first open. Language and view state are local to the device.
- For sync, include the entire **Afterglow** folder, viewing notes, linked attachments and any custom poster folder. Remotely Save with OneDrive is optional and handles its own network transfers. Wait for it to finish before editing on another device. Reload the library in settings after downloading changes.
- The diary works offline with local files. Douban lookups and imports read movie.douban.com through the vault's web session. Poster downloads use Douban image hosts. Opening external images, websites or links contacts the selected service. Review the preset theater links or replace them with your own. The optional VideoNote Pro link opens the Chrome Web Store. Afterglow does not collect telemetry.
- The desktop app uses Electron for web browsing and may read local system sounds on Windows. Your vault and exported backups can contain private reviews, identifiers and media. Keep them private.

## Source

The repository root contains the readable JavaScript loaded by Obsidian. No build step is required. Run `node --check main.js` and test changes in a separate desktop vault. Release tags match the manifest version exactly.

[MIT license](LICENSE)
