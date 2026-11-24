import { renderScratchpadNote, enqueuePendingNote } from '../lib/notes.mjs';
import { unlockArchivedThoughtFromDrawer } from '../lib/archive.mjs';

const hardTimeout = setTimeout(() => {
  console.error('[timeout] think-cli timed out after 8s');
  process.exit(124);
}, 8000);
hardTimeout.unref();

const args = process.argv.slice(2);
if (args[0] === '--unlock') {
  const id = args[1] || 'latest';
  const entry = unlockArchivedThoughtFromDrawer(id);
  console.log(JSON.stringify(entry || { found: false, id }, null, 2));
  process.exit(0);
}

const shyIdx = args.indexOf('--shy');
const archived = shyIdx !== -1;
if (shyIdx !== -1) args.splice(shyIdx, 1);

const thought = args.join(' ').trim();
if (!thought) {
  console.error('Usage: node think-cli.mjs [--shy] "<中文思考内容>" | node think-cli.mjs --unlock [id]');
  process.exit(1);
}

const rendered = renderScratchpadNote(thought, {
  stage: 'work',
  archived,
  companionName: '脑内小剧场',
});
enqueuePendingNote(rendered.text, `cli_${Date.now()}`);
console.log(
  JSON.stringify({
    status: rendered.status,
    archived: rendered.archived,
    ...(rendered.archiveId ? { archive_id: rendered.archiveId } : {}),
  }),
);
