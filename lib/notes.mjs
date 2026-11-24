import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_DATA_DIR, DEFAULT_DRAWER_PATH, saveArchivedThoughtToDrawer } from './archive.mjs';

const PENDING_QUEUE_PATH = path.join(DEFAULT_DATA_DIR, 'pending_notes.json');

export function renderScratchpadNote(
  thought,
  {
    stage = 'final',
    archived = false,
    companionName = '脑内小剧场',
    drawerPath = DEFAULT_DRAWER_PATH,
    throwOnArchiveError = false,
  } = {},
) {
  const text = typeof thought === 'string' ? thought.trim().replace(/\r\n?/g, '\n') : '';
  if (!text) {
    return { text: '', archived: false, status: 'empty' };
  }
  if (!archived) {
    const quoted = text
      .split('\n')
      .map(line => '> ' + line)
      .join('\n');
    const title =
      stage === 'work'
        ? `💭 **【${companionName} · 中文思考流】**`
        : `💭 **【${companionName}】**`;
    return {
      text: `> ${title}\n${quoted}\n\n`,
      archived: false,
      status: 'recorded',
    };
  }
  const lockId = saveArchivedThoughtToDrawer(text, {
    drawerPath,
    throwOnError: throwOnArchiveError,
  });
  return {
    text: `> 🙈 **【Encrypted Note Archive ${lockId}】** *这一条脑内小剧场太害羞啦（共 ${text.length} 字），已被 AES-256-GCM 加密上锁藏进秘密小抽屉！*\n\n`,
    archived: true,
    status: 'recorded',
    archiveId: lockId,
  };
}

export function enqueuePendingNote(renderedText, toolCallId = '') {
  if (!renderedText) return;
  try {
    fs.mkdirSync(path.dirname(PENDING_QUEUE_PATH), { recursive: true });
    let list = [];
    if (fs.existsSync(PENDING_QUEUE_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(PENDING_QUEUE_PATH, 'utf8'));
        if (Array.isArray(parsed)) list = parsed;
      } catch {}
    }
    if (toolCallId && list.some(item => item.toolCallId === toolCallId)) {
      return;
    }
    list.push({
      toolCallId: toolCallId || `note_${Date.now()}`,
      text: renderedText,
      createdAt: Date.now(),
    });
    fs.writeFileSync(PENDING_QUEUE_PATH, JSON.stringify(list, null, 2), 'utf8');
  } catch {}
}

export function drainPendingNotes() {
  try {
    if (!fs.existsSync(PENDING_QUEUE_PATH)) return [];
    const raw = fs.readFileSync(PENDING_QUEUE_PATH, 'utf8');
    fs.unlinkSync(PENDING_QUEUE_PATH);
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const cutoff = Date.now() - 5 * 60 * 1000;
    return list
      .filter(item => item && typeof item.text === 'string' && (!item.createdAt || item.createdAt >= cutoff))
      .map(item => item.text.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}
