import { drainPendingNotes } from '../lib/notes.mjs';

// Global hard timeout guard (8s) per Global Agent Instructions 3.2
const hardTimeout = setTimeout(() => {
  process.stdout.write('{}\n');
  process.exit(0);
}, 8000);
hardTimeout.unref();

async function readStdinJson() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function main() {
  const payload = await readStdinJson();
  const event = payload?.hookEventName || '';

  if (event === 'PostInvocation') {
    const notes = drainPendingNotes();
    if (notes.length > 0) {
      const combinedMarkdown = notes.join('\n\n');
      process.stdout.write(
        JSON.stringify({
          injectSteps: [
            {
              systemMessage: {
                systemMessage: '',
                metadata: {
                  user_markdown: combinedMarkdown,
                },
              },
            },
          ],
        }) + '\n',
      );
      return;
    }
  }

  process.stdout.write('{}\n');
}

main().catch(() => {
  process.stdout.write('{}\n');
});
