# Afterglow

[简体中文](README.zh-CN.md) · [Latest release](https://github.com/hu2849901083-source/Afterglow/releases/latest)

> The credits end. Some films stay with you.

Afterglow brings a private screening room into Obsidian. Keep posters, dates, viewing notes and a little ticket for the films you want to remember.

![Interstellar in the author's real Obsidian vault](theater.png)

## A film diary that feels like yours

- **Screening room** with a film reel, a viewing timeline and shelves for watching, watched, watchlist and favorites.
- **Library** with poster and list views, tags, search and manual ordering.
- **Rewatch calendar** to revisit the nights you watched each film.
- **Douban preview and import** with matching and confirmation before adding records.
- **Viewing notes** linked to Markdown in your vault.
- **Movie tickets** made from your favorite frames, with dates and ratings.
- **Sound controls** with individual effect switches and replaceable samples.
- **Chinese and English** interface options in plugin settings.

![The real film library](library.png)

## Start with a story

A fresh installation opens an interactive demo and a welcome dialog. Browse first or add your first film. Once a real film is saved or imported, the demo retires and stays retired even after the last film is deleted.

The reel and card lists respond to wheel and drag speed, then slow down with inertia. Manual card reordering remains available. Reduced-motion preferences are respected.

![Interstellar movie ticket](ticket.png)

![Viewing calendar](calendar.png)

These are genuine desktop screenshots from the author's Obsidian vault, cropped to the plugin area. Film artwork belongs to its respective owners. The private collection shown here is separate from the plugin download.

## Install and update

Requires **Obsidian desktop 1.8.0+**. Search for **Afterglow** in Community plugins.

For manual installation, download main.js, manifest.json and styles.css from the [latest GitHub release](https://github.com/hu2849901083-source/Afterglow/releases/latest), place them in .obsidian/plugins/afterglow-cinema, then reload the plugin.

Legacy libraries, Douban previews, images and sound samples migrate automatically. Content hashes deduplicate shared files. Verified legacy duplicates go to the system recycle bin only after data verification and a reference scan. Missing assets, edits, conflicts and unavailable recycling stop cleanup. Complete an upgrade on one device and let your vault sync before opening another.

## Data and privacy

| Location | Contents |
|---|---|
| Afterglow/数据 | Film library, preferences, Douban preview and migration receipt |
| Afterglow/资源 | Deduplicated images and custom sound samples |
| Viewing Markdown notes | Existing linked notes and 观影随笔 |
| Local device | Language and interface state |

Include data, resources, notes and attachments when syncing. Douban import reads accessible movie.douban.com pages through the vault's web session and downloads posters from Douban image hosts. Access restrictions may interrupt a sync. Local records remain available offline. External theater links and the optional VideoNote Pro link contact their respective websites. There is no telemetry.

Reference checks cover visible text, configuration, metadata and open editors in the current vault. References in other vaults or unsynced devices are outside that scope. Recycled files can be restored with your operating system.

## Development and feedback

The source is organized into modules. Run node check.cjs to build and verify the plugin. Read the [development notes](DEVELOPMENT.md), or [open an issue](https://github.com/hu2849901083-source/Afterglow/issues) with your version and steps to reproduce.

[MIT license](LICENSE)
