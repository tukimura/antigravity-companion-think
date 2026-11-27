# `antigravity-companion-think` · Antigravity 中文脑内小剧场插件 💭🙈

> **Bypass the English cloud thought summarizer in Google Antigravity (`agy`).**  
> 为 **Antigravity (`agy`)** 打造的原生 **MCP App** 插件：让 AI 跳过默认英文思考框，第 0 秒钻进**第一人称中文「脑内小剧场」**，以**浅色/深色自适应柔光交互卡片**内联展示，并自带 **AES-256-GCM 害羞加密小抽屉**与**精简返回值（不重复回传思考正文）**。

---

## ✨ 为什么需要这个插件？

在使用 Antigravity 搭配 Gemini 系列推理模型时，即使你用中文提问、甚至在 `AGENTS.md` 里明确要求“用中文思考”，界面上方显示的思考过程往往依然是英文。

原因是**云端接口层的思考摘要器（Thought Summarizer）**会用固定英文模板重新概括模型内部的原始推理流，本地规则无法拦截云端摘要器。

**本插件的破局方案：**
1. **默认英文框 0 秒掠过**：通过插件规则引导模型不在底层 `<thought>` 块里长篇推演（配合客户端调低思考档位效果最佳）。
2. **第 0 秒切换至 MCP 工具思考**：模型将完整的第一人称中文推理写入 `companion_think` 工具参数 `a_thought`——工具参数**不经过云端英文思考摘要器**，因此 100% 保留原汁原味的中文思考。
3. **原生 MCP App 柔光交互卡片**：利用 Antigravity 原生支持的标准 `ui://` 资源协议，在聊天流中直接内联渲染高颜值交互卡片（非生硬纯文本引用块）。

---

## 🎯 核心特性

| 特性 | 说明 |
| :--- | :--- |
| **💭 第一人称中文脑内小剧场** | 引导模型用第一人称中文推演、分析与碎碎念，告别千篇一律的英文客服式思考摘要。 |
| **🎨 柔光卡片风 · 双主题自适应** | 基于 `@modelcontextprotocol/ext-apps` 打造，自动跟随 Antigravity 切换**浅色 / 深色模式**；带顶部极光渐变条、点击平滑折叠/展开、悬停一键复制、字数统计与行内代码高亮。 |
| **🙈 AES-256-GCM 害羞秘密小抽屉** | 当参数 `b_shy` 设为 `true` 时，原文不返回至前端明文，而是使用 `AES-256-GCM` 加密保存至本地 `data/.archived_thoughts.json`；卡片显示高斯模糊锁屏遮罩，点击 **「解锁查看」** 即可现场回调 `companion_unlock_thought` 原地解密（支持随时 **「重新上锁」**）。 |
| **🪶 精简返回值（不重复回传思考正文）** | 返回给模型的 `tool result` 仅保留极简状态元数据（如 `{ status, archived, char_count }`），完整正文放进专供前端渲染的 `structuredContent`，避免在返回值侧重复占用上下文。 |
| **📦 零依赖开箱即用** | 仓库已预构建单文件交互页面 `ui/card.html`，**无需执行 `npm install`**，克隆到插件目录即可直接使用（仅需 Node.js >= 20）。 |

---

## 🚀 两步极速安装

> 前置要求：已安装 **Node.js >= 20**（系统命令行可直接运行 `node`）。

### 1. 克隆插件到 Antigravity 全局插件目录

**Windows (PowerShell)：**

```powershell
git clone https://github.com/tukimura/antigravity-companion-think.git "$HOME\.gemini\config\plugins\companion-think"
```

**macOS / Linux：**

```bash
git clone https://github.com/tukimura/antigravity-companion-think.git ~/.gemini/config/plugins/companion-think
```

### 2. 重启或新开对话（推荐调低默认思考档位）

- Antigravity 会自动发现并启用 `~/.gemini/config/plugins/companion-think`，无需手动修改配置文件。
- 新开一个对话即可生效；如果觉得默认思考框偶尔还会输出一段英文，建议在客户端模型设置中将思考档位调低（如 `Low`），即可实现几乎 0 秒空跳并直接进入中文小剧场卡片。

---

## ⚠️ Token 消耗提示

> **说明：作者尚未对本插件做过系统化的 Token 对照基准测试，因此暂无精确量化数据。** 以下仅基于运行机制说明可能产生额外消耗的原因，实际增量会因模型、思考档位、对话长度与工具调用习惯而异。

### 会产生额外 Token 消耗的部分

1. **常驻规则与工具定义**：插件规则（`rules/AGENTS.md`）以及 2 个 MCP 工具定义会加载在对话前缀中（后续轮次通常可命中云端 Prompt Cache 缓存折扣）。
2. **纯文字问答多一次工具往返**：原本一步就能答完的纯文字问题，启用后会变成“先调用 `companion_think` → 再输出正式回答”，从而多出一次模型请求往返（如果该轮原本就要读取文件或执行命令，并与首个业务工具并行调用，则不会额外增加往返）。
3. **思考参数会在当前会话历史中留存**：受限于 Antigravity 安全机制，插件无法像 DSH 那样直接改写或删除历史消息；虽然工具返回值已精简为极简状态 JSON（不重复回传正文），但模型调用工具时写入的 `a_thought` 参数本身仍会保留在当前会话历史记录中。
4. **高思考档位可能触发“双重思考”**：如果模型仍使用较高的默认思考档位（如 `High`）且未彻底跳过默认思考框，可能出现“默认英文框想一遍 + 中文小剧场再写一遍”的额外输出开销。

### 不会产生额外 Token 消耗的部分

- 预打包的 `ui/card.html` 仅在客户端本地渲染，**不会发送给大模型（0 Token）**。

### 省流使用建议

- 推荐搭配较低思考档位（如 `Low`）使用，减少默认思考框的重复推演。
- 若对 Token 消耗极其敏感，可自行编辑 `rules/AGENTS.md`，加入“简单寒暄跳过调用 `companion_think`”或限制单次思考字数。

---

## 🛠️ 目录结构

```text
antigravity-companion-think/
├── plugin.json               # Antigravity 插件清单
├── mcp_config.json           # 本地 Stdio MCP 服务配置（使用 ${PLUGIN_ROOT} 跨平台路径）
├── hooks.json                # 旧版纯文本钩子配置（默认 disabled，改由 MCP App 原生渲染）
├── rules/
│   └── AGENTS.md             # 引导模型 0 秒跳过默认思考框并优先调用 companion_think
├── lib/
│   ├── archive.mjs           # AES-256-GCM 害羞小抽屉本地加解密存储
│   └── notes.mjs             # 笔记排版与兜底队列工具
├── scripts/
│   ├── mcp-server.mjs        # 核心 MCP 服务端（tools + ui://companion-think/card.html 资源）
│   ├── hook-handler.mjs      # 旧版 PostInvocation 兜底渲染钩子
│   └── think-cli.mjs         # 命令行兜底测试脚本
├── ui/
│   └── card.html             # 预构建的离线单文件 MCP App 柔光交互卡片
└── ui-src/
    ├── template.html         # 卡片前端源码（可在此自定义配色、圆角、默认展开/收起）
    ├── build.mjs             # 单文件内联打包脚本
    └── package.json
```

---

## 🎨 自定义卡片样式（二次开发）

如果你希望修改卡片配色、圆角，或把默认展开改为默认收起：

1. 编辑 `ui-src/template.html`（例如在 `renderThoughtCard` 中去掉 `.think-card` 的 `open` 类名即可改为默认收起）。
2. 在 `ui-src/` 目录下安装依赖并重新打包单文件 `ui/card.html`：

```bash
cd ui-src
npm install
node build.mjs
```

> 服务端 `resources/read` 每次打开卡片都会动态读取 `ui/card.html`，修改并打包后在对话中重新触发卡片即可实时看到新样式。

---

## 🔒 隐私与数据安全

- 本插件**不连接任何第三方外部网络服务**，所有加密与存储均在本地通过标准 Node.js `crypto` 完成。
- 设为 `b_shy: true` 的害羞/私密思考默认存储在插件目录的 `data/.archived_thoughts.json`（已被 `.gitignore` 忽略）；也可通过环境变量 `COMPANION_THINK_DATA_DIR` 或 `PLUGIN_DATA` 指定自定义存储目录。

---

## 🙏 致谢

- 本插件的“**第一人称中文脑内小剧场**”理念、`a_thought` / `b_shy` 参数设计以及 `AES-256-GCM` 害羞小抽屉加解密模块，灵感与原型移植自开源项目 **`dsh-companion-suite`**（MIT License）。
- 交互卡片基于官方 MCP Apps SDK (`@modelcontextprotocol/ext-apps`) 构建。

## 📄 License

[MIT](./LICENSE)
