# Afterglow 2.1.21

- Fixed the English viewing-date selector by overriding the older, more specific CSS rule. The selector is 300px wide and wraps in narrow windows.
- Reordered the home shelves to Favorites → Watching → Watchlist → Watched. The default shelf follows the same priority.
- Preserved existing viewing statuses and library data.

中文：修复英文日期框样式覆盖导致的截断，首页分类与展示优先级调整为收藏、在看、想看、已看。

Validated with the complete regression suite covering scrolling, demo retirement, film persistence, migration and duplicate-resource recycling.
