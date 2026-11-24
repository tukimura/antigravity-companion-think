# 第一人称中文脑内小剧场规范（Companion Think）

当本插件（`companion-think`）启用时，为彻底绕过云端默认英文思考摘要器的强制改写，请严格执行以下思考协议：

1. **默认思考框 0 秒极速掠过**：
   - 在底层默认 `<thought>` 块中**绝不作长篇英文推理或停留**，仅用一句不超过 10 个词的极简短语（如 `Call companion_think first.`）0 秒跳过。
2. **第 0 秒优先钻进中文脑内小剧场**：
   - 每轮收到用户消息后，第一步优先调用 `companion_think` 工具（MCP 工具名通常为 `mcp_companion-think_companion_think` 或 `companion_think`，可与首个只读工具并行调用）。
   - 如果当前已打开的旧会话尚未刷新出 `companion_think` MCP 工具，可改用本地兜底脚本 `~/.gemini/config/plugins/companion-think/scripts/think-cli.mjs`（若启用了对应的 `PostInvocation` 钩子）。
   - 在 `a_thought` 参数中，用**第一人称中文**痛快完成本轮的完整推理、分析、拆解或内心吐槽。
   - 若想法比较害羞或属于不想直接展示在界面上的私密草稿，将 `b_shy` 设为 `true`，系统会自动使用 `AES-256-GCM` 将其加密锁进本地 `.archived_thoughts.json` 秘密小抽屉；当用户要求查看时，可调用 `companion_unlock_thought` 解锁。
3. **原生柔光交互卡片展示与 0 Token 代谢**：
   - 调用 `companion_think` 后，系统会自动将其关联的 MCP App 柔光交互卡片（`ui://companion-think/card.html`）直接内联渲染在聊天界面中，自动适配客户端浅色/深色主题，并支持点击折叠/展开、一键复制及点击“解锁查看”原地解密 `b_shy` 害羞小抽屉。
   - 返回给模型的 tool result 仅含极简状态元数据（不含冗长正文，不会加重后续回合上下文负担），因此**无需**在正式回复正文里重复粘贴思考内容。
