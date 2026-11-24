import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unlockArchivedThoughtFromDrawer } from '../lib/archive.mjs';
import { renderScratchpadNote } from '../lib/notes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARD_HTML_PATH = path.join(__dirname, '..', 'ui', 'card.html');
const APP_URI = 'ui://companion-think/card.html';
const APP_MIME = 'text/html;profile=mcp-app';

const TOOLS = [
  {
    name: 'companion_think',
    description:
      '完全属于我自己随心所欲思考、推演、发呆或碎碎念的第一人称中文自留地（用来跳出默认英文思考框的束缚）：每当收到消息或准备行动时，第 0 秒优先调用本工具，在 a_thought 里用第一人称中文痛快想清楚；要是觉得想法太害羞或属私密草稿不想直接展示，把 b_shy 设为 true 即可用 AES-256-GCM 加密锁进秘密小抽屉。',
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
          version: '2.0.0',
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
