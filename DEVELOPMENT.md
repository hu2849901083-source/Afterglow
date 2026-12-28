# Afterglow 本地开发版

基于 2.1.10 本地升级版，使用 Node.js 24。在源码目录运行 `node check.cjs` 会先构建再运行五组测试。只构建时运行 `node build.cjs`。交付文件为 dist 内的 main.js、manifest.json 和 styles.css。

| 修改目标 | 源码入口 |
|---|---|
| 注册视图、命令、重载和退出 | src/plugin.js、src/host/view.js |
| 放映厅、片库、日历、豆瓣、编辑、票根和导入 | src/cinema/index.js 组装各功能，页面在同一目录 |
| Obsidian 设置 | src/settings/tab.js 管理选项卡和切换，intro、sync、posters、backup、audio 分别负责五栏 |
| 设置页票根海报 | src/settings/artwork.js 内嵌，src/ticket/print.js 绘制 |
| 片库、笔记与资源 | src/vault/library.js、notes.js、posters.js |
| 音效与中英文 | src/audio/controls.js、src/ui/language.js |
| 样式 | styles 目录按数字升序合并，延续原选择器优先级和层叠顺序 |

每个视图独立创建 cinemaView。页面工厂负责定义处理函数，首次绘制前接好跨页面回调。可变字段通过同一视图的访问器读写。设置面板通过 contentEl.afterglowSettings 调用当前视图，单独打开音效页时使用独立的存储实例。

模块使用静态相对路径 require 和 module.exports。构建器从 src/plugin.js 递归收集依赖，循环引用会中断构建。Obsidian、Electron 与 Node 内置模块由宿主提供。测试通过模拟 DOM、Obsidian API 和内存仓库运行。宿主检查可重载插件，打开设置五栏，尝试从设置页管理海报，再从放映厅切换片库和日历。

## 版本与迁移

版本从 2.1.10 开始。保留 version-lock.json，构建时自动对比发布内容，代码、样式或插件描述改变时递增末位版本。重复构建同一份代码沿用原版本。可先手动调高 manifest.json 的主版本或次版本，设置页直接读取宿主版本号。

旧版识别顺序为新版索引、Afterglow/资料 的 library.json 和 douban.json、当前插件目录的 data.json 和 douban-staging.json。片库与预览独立选择，库内升级记录生效后，旧文档和资源进入独立的重复校验流程。新索引在相关素材验证后写入。多设备使用时先等仓库同步完，在一台设备完成升级，待数据和资源同步后再启动其他设备。若文件缺失，补齐同步后在设置的片库同步页重新读取。只保留在原电脑上的文件需要连同旧仓库一起转移。

## 2.1.11 旧版重复文件回收

升级记录存在时，桌面版会在载入约 30 秒后检查一次。src/vault/upgrade.js 的 audit 模式复用迁移转换，src/vault/legacy-trash.js 校验目标、检查引用并调用系统回收站。旧索引和新片库或预览逐项匹配，资源内容校验通过，才会处理旧版固定目录内可证明归属的海报、音效、剧照和已完整迁移的 JSON。旧偏好仍有独有信息、用户在设置中另选的目录、被引用的文件会保留。扫描范围限于本机当前仓库可见的文本、配置、元数据和已打开编辑器；外部应用、其他仓库和未同步设备的引用不可见。同步冲突、校验异常、编辑变化以及系统回收站拒绝时停止处理，之后可通过重载插件重新检查。系统回收站可用于还原。
