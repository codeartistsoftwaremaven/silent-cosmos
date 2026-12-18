# 寂静星海 · 开发约定

- 开工前阅读 docs/GAME_DESIGN.md、ARCHITECTURE.md、ROADMAP.md 和 CHANGELOG.md。维护简体中文界面。
- src/engine 只处理普通可序列化数据。禁止访问 DOM、渲染器、存储、真实时钟或 Math.random。所有随机状态随存档保存。
- 决策输入限定为本文明资源和已送达的情报。禁止从界面、AI 或提示信息提前透露隐藏文明。距离以光年计，事件按年结算。
- 存档结构变更时升级版本，考虑旧档迁移。禁止提交凭据、依赖目录和本机配置。
- 提交前执行 npm run check、npm test、npm run build。涉及画面时按 docs/ARCHITECTURE.md 做浏览器验收。完成阶段目标后同步文档。
