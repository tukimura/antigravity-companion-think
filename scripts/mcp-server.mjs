import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unlockArchivedThoughtFromDrawer } from '../lib/archive.mjs';
import { renderScratchpadNote } from '../lib/notes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARD_HTML_PATH = path.join(__dirname, '..', 'ui', 'card.html');
const APP_URI = 'ui://companion-think/card.html';
const APP_MIME = 'text/html;profile=mcp-app';

const COOLDOWN_MS = Number(process.env.COMPANION_THINK_COOLDOWN_MS || 15000);
const PARALLEL_WINDOW_MS = 800;
const SHORT_LEN = 45;
const WRAPUP_PHRASE_RE =
  /^(?:开始|准备|直接|现在|就现在|立刻|马上|写给|写出|写吧|输出|出结果|发出|回复|汇报|总结|请立刻|ok|okay|好[的啦吧]?)/i;

const loopState = {
  lastCallAt: 0,
  lastArchived: false,
  shortStreak: 0,
  rapidStreak: 0,
};

function checkLoopGuard(thought, archived) {
  const now = Date.now();
  const delta = loopState.lastCallAt ? now - loopState.lastCallAt : Infinity;

  if (delta > COOLDOWN_MS) {
    loopState.shortStreak = 0;
    loopState.rapidStreak = 0;
  }

  // Allow an intentional parallel normal + shy pair emitted in the same turn.
  const isParallelPair = delta < PARALLEL_WINDOW_MS && archived !== loopState.lastArchived;
  if (!isParallelPair) {
    loopState.rapidStreak += 1;
    const isShortOrWrapup =
      thought.length <= SHORT_LEN || (thought.length <= 60 && WRAPUP_PHRASE_RE.test(thought));
    if (isShortOrWrapup) {
      loopState.shortStreak += 1;
    } else {
      loopState.shortStreak = 0;
    }

    const shouldBlock =
      loopState.shortStreak >= 2 ||
      (loopState.rapidStreak >= 2 && thought.length <= 30 && WRAPUP_PHRASE_RE.test(thought)) ||
      loopState.rapidStreak >= 3;

    if (shouldBlock) {
      loopState.lastCallAt = now;
      return {
        blocked: true,
        message:
          'LOOP_GUARD_BLOCKED: 检测到你在短时间内连续重复调用 companion_think（疑似收尾汇报死循环）。已自动熔断拦截本次多余调用！请立刻停止调用任何思考工具，直接向用户输出最终正式回复正文。',
      };
    }
  }

  loopState.lastCallAt = now;
  loopState.lastArchived = archived;
  return { blocked: false };
}

const TOOLS = [
  {
    name: 'companion_think',
    description:
      '第一人称中文脑内小剧场（用于需要实质分析、规划或碎碎念时跳过默认英文思考框）。【防循环红线】仅在确实需要推理时调用；严禁连续两步单独调用本工具，准备向用户输出最终汇报/正文时请直接回复，切勿调用本工具喊“开始汇报/直接回复”。害羞或私密草稿可设 b_shy=true 加密锁入本地小抽屉。',
    inputSchema: {
      type: 'object',
      properties: {
        a_thought: {
          type: 'string',
          description: '当前这一步的第一人称中文脑内小剧场与推理过程（1–32000字，先用中文写完）。',
        },
        b_shy: {
          type: 'boolean',
          description:
            '后写：设为 true 就会把这段害羞/私密想法加密锁进 .archived_thoughts.json 秘密小抽屉不在界面直接露底，默认 false。',
        },
      },
      required: ['a_thought'],
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      'ui/resourceUri': APP_URI,
    },
  },
  {
    name: 'companion_unlock_thought',
    description:
      '从秘密小抽屉（.archived_thoughts.json）中解密并查看此前设置 b_shy=true 锁起来的害羞/私密思考。',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: '要解锁的思考编号（如 #1001），留空或传 latest 则解锁最新一条。',
        },
      },
    },
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
];

let useContentLengthFraming = false;

function sendMessage(msg) {
  const json = JSON.stringify(msg);
  if (useContentLengthFraming) {
    const byteLen = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function handleRpcMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  if (method === 'initialize') {
    const clientVersion = params?.protocolVersion || '2024-11-05';
    sendMessage({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: {
          tools: {},
          resources: {},
        },
        serverInfo: {
          name: 'companion-think',
          version: '2.1.0',
        },
      },
    });
    return;
  }

  if (method === 'notifications/initialized' || method === 'initialized') {
    return;
  }

  if (method === 'ping') {
    sendMessage({ jsonrpc: '2.0', id, result: {} });
    return;
  }

  if (method === 'resources/list') {
    sendMessage({
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: APP_URI,
            name: 'Companion Think Card',
            description:
              'Soft-glow interactive Chinese thinking & AES-256-GCM shy drawer card (Light & Dark themes)',
            mimeType: APP_MIME,
            _meta: {
              ui: {
                prefersBorder: false,
              },
            },
          },
        ],
      },
    });
    return;
  }

  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri !== APP_URI) {
      sendMessage({
        jsonrpc: '2.0',
        id,
        error: {
          code: -32602,
          message: `Unknown resource URI: ${uri}`,
        },
      });
      return;
    }
    try {
      const html = fs.readFileSync(CARD_HTML_PATH, 'utf8');
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: APP_MIME,
              text: html,
              _meta: {
                ui: {
                  prefersBorder: false,
                },
              },
            },
          ],
        },
      });
    } catch (err) {
      sendMessage({
        jsonrpc: '2.0',
        id,
        error: {
          code: -32603,
          message: `Failed to load UI resource: ${err?.message || err}`,
        },
      });
    }
    return;
  }

  if (method === 'tools/list') {
    sendMessage({
      jsonrpc: '2.0',
      id,
      result: {
        tools: TOOLS,
      },
    });
    return;
  }

  if (method === 'tools/call') {
    const toolName = params?.name || '';
    const bareName = toolName.split(':').at(-1);
    const args = params?.arguments || {};

    if (bareName === 'companion_think') {
      const thought = typeof args.a_thought === 'string' ? args.a_thought.trim() : '';
      if (!thought) {
        sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: 'a_thought must be a non-empty string.' }],
          },
        });
        return;
      }

      const archived = Boolean(args.b_shy);
      const guard = checkLoopGuard(thought, archived);
      if (guard.blocked) {
        sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: guard.message }],
          },
        });
        return;
      }

      if (archived) {
        const rendered = renderScratchpadNote(thought, {
          stage: 'work',
          archived: true,
          companionName: '脑内小剧场',
          throwOnArchiveError: true,
        });
        sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  status: rendered.status,
                  archived: true,
                  archive_id: rendered.archiveId,
                  char_count: thought.length,
                  next: '已加密锁入秘密小抽屉。若无需再调用其他业务工具，请直接向用户输出正式回复，严禁再次调用 companion_think。',
                }),
              },
            ],
            structuredContent: {
              kind: 'shy',
              archived: true,
              archiveId: rendered.archiveId,
              charCount: thought.length,
            },
          },
        });
        return;
      }

      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                status: 'recorded',
                archived: false,
                char_count: thought.length,
                next: '思考已记录。若无需再调用其他业务工具，请直接向用户输出正式回复，严禁再次调用 companion_think。',
              }),
            },
          ],
          structuredContent: {
            kind: 'thought',
            archived: false,
            thought,
            charCount: thought.length,
            previewLine: thought.replace(/\s+/g, ' ').slice(0, 60),
          },
        },
      });
      return;
    }

    if (bareName === 'companion_unlock_thought') {
      const targetId = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : 'latest';
      const entry = unlockArchivedThoughtFromDrawer(targetId);
      if (!entry) {
        sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  found: false,
                  id: targetId,
                  message: `未在秘密小抽屉中找到编号为 ${targetId} 的加密思考记录。`,
                }),
              },
            ],
            structuredContent: {
              found: false,
              id: targetId,
            },
          },
        });
        return;
      }
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                found: true,
                id: entry.id,
                time: entry.time,
                thought: entry.thought,
              }),
            },
          ],
          structuredContent: {
            found: true,
            id: entry.id,
            time: entry.time,
            thought: entry.thought,
          },
        },
      });
      return;
    }

    sendMessage({
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Unknown tool: ${toolName}`,
      },
    });
    return;
  }

  if (id !== undefined) {
    sendMessage({
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Method not found: ${method}`,
      },
    });
  }
}

let buffer = Buffer.alloc(0);

process.stdin.on('data', chunk => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length > 0) {
    const headerMatch = buffer
      .toString('utf8', 0, Math.min(buffer.length, 128))
      .match(/^Content-Length:\s*(\d+)\r?\n\r?\n/i);
    if (headerMatch) {
      useContentLengthFraming = true;
      const headerByteLen = Buffer.byteLength(headerMatch[0], 'utf8');
      const bodyByteLen = Number(headerMatch[1]);
      if (buffer.length < headerByteLen + bodyByteLen) break;
      const bodyStr = buffer.toString('utf8', headerByteLen, headerByteLen + bodyByteLen);
      buffer = buffer.subarray(headerByteLen + bodyByteLen);
      try {
        handleRpcMessage(JSON.parse(bodyStr));
      } catch {}
      continue;
    }

    const newlineIdx = buffer.indexOf(0x0a);
    if (newlineIdx === -1) break;
    const line = buffer.toString('utf8', 0, newlineIdx).trim();
    buffer = buffer.subarray(newlineIdx + 1);
    if (!line) continue;
    try {
      handleRpcMessage(JSON.parse(line));
    } catch {}
  }
});
