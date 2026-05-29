# LeetCode Personal Code Style Assistant

一个 Chrome 浏览器扩展，帮助在 LeetCode 网页端分析、统一和个性化你的代码风格。

## 功能

- 自动检测 LeetCode 代码编辑器（Monaco / CodeMirror / textarea）
- 读取当前编辑器中的代码
- 分析代码风格（命名、注释、结构、格式）
- 基于风格模板生成本地规则改写建议
- 支持 AI 辅助风格改写（需配置 OpenAI 兼容 API）
- Diff 预览修改前后对比
- 一键将修改后的代码写回 LeetCode 编辑器
- 修改前自动保存快照，支持恢复
- 内置 5 种风格模板，支持用户自定义模板

## 安装

1. 克隆此仓库
2. 运行 `npm install`
3. 运行 `npm run build`
4. 在 Chrome 中打开 `chrome://extensions/`
5. 启用「开发者模式」
6. 点击「加载已解压的扩展程序」，选择 `dist/` 目录

## 开发

```bash
npm install       # 安装依赖
npm run dev       # 启动开发服务器
npm run build     # 类型检查 + 构建
npm test          # 运行测试
npm run test:watch # 监听模式运行测试
```

## 技术栈

- TypeScript + React 19 + Vite 7
- Chrome Extension Manifest V3
- Vitest 测试框架

## 许可

MIT
