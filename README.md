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
| **🛡️ 防鬼打墙连调熔断（v1.1.1）** | 内置三层防循环机制（规则禁连调红线 + 返回值显式刹车提示 + 服务端短时连调熔断拦截 `LOOP_GUARD_BLOCKED`），彻底防止模型在收尾汇报阶段陷入连续空转刷卡片的死循环。 |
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

## ⚠️ Token 消耗实测与提示

> **测试环境**：使用 [`yuhuan-dev/antigravity-usage-monitor`](https://github.com/yuhuan-dev/antigravity-usage-monitor) (`v1.5.6`) 在同一模型 **`Gemini 4 Hydrogen (High)`** 下进行的单轮 A/B 对照实测（A 组关闭本插件 vs B 组开启本插件）。

### 1. 固定前缀增量（10 类上下文拆解）

| 上下文分类 | A 组（关） | B 组（开） | 固定净增 |
| :--- | :---: | :---: | :---: |
| **MCP 工具定义** | 87–88 | 224 | **+136 至 +137 tokens** |
| **用户规则 (`AGENTS.md`)** | 5,153–5,208 | 5,739–5,751 | **+543 至 +586 tokens** |
| **固定前缀合计** | — | — | **约 +680 至 +723 tokens**（首轮原价输入，第 2 步起主要走云端缓存折扣） |

### 2. 单轮 A/B 对照实测结果

| 实测场景 | 组别 | 往返步数 | 总 Token（含缓存） | 输出 Token（默认英文思考 + 工具/正文） | 估算参考费用 |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **纯文字问答**<br>（解释 HTTP 400） | **A1（关）** | 1 步 | 18,987 | 1,098（英文思考 `951` + 正文 `147`） | `$0.0351` |
| **纯文字问答**<br>（解释 HTTP 400） | **B1（开）** | 2 步 | **38,558（+103.1%）** | **697（英文思考 `11` + 工具/正文 `686`）** | **`$0.0384`（+9.6%）** |
| **读文件任务**<br>（只读 `plugin.json`） | **A2（关）** | 2 步 | 38,086 | 1,772（英文思考 `1,590` + 正文 `182`） | `$0.0452` |
| **读文件任务**<br>（只读 `plugin.json`） | **B2（开）** | 2 步（并行） | **38,231（仅 +0.38% / +145）** | **353（英文思考 `24` + 工具/正文 `329`）** | **`$0.0358`（反而省 20.6%）** |

### 3. 机制解读与注意事项

- **为什么“读文件任务”反而更省？**：`companion_think` 与 `read_file` 并行调用，**不增加往返步数**；同时开插件后默认英文框里的超长思考（`1,590` → `24` tokens）被大幅省掉，从而降低了高单价输出开销。
- **为什么“纯文字问答”总 Token 翻倍但费用仅多 9.6%？**：原本 1 步完成的纯问答会多出 1 次工具往返（第 2 步重读了 `16,562` tokens 的缓存上下文，命中率 86%）；但由于缓存读取单价远低于原价输入与输出，折算估算费用仅多约 9.6%。
- **哪些部分不占 Token？**：预打包的 `ui/card.html` 仅在客户端本地渲染，**不发送给大模型（0 Token）**；工具返回值也已精简为极简状态 JSON（不重复回传思考正文）。
- **测试边界提醒**：
  - 上表美元费用为 `antigravity-usage-monitor` 按公开 API 单价估算的本地对照参考值，不代表订阅配额扣减比例。
  - 本次为单轮短会话样本实测；受限于 Antigravity 安全机制，插件无法像 DSH 那样直接删除历史消息，因此模型调用 `companion_think` 时写入的 `a_thought` 参数本身仍会保留在当前会话历史中——若进行超长多轮纯文字闲聊，累积缓存读取量会高于单轮样本。
- **省流建议**：推荐搭配低思考档位（如 `Low`）使用；若对消耗极度敏感，可在 `rules/AGENTS.md` 中自行加入“简单寒暄跳过调用 `companion_think`”或限制单次思考字数。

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
