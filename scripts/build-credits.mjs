// Dựng lại CREDITS.md từ credits.txt có sẵn trong public/ (không tải lại sprite/chân dung).
import { writeCredits } from './spritecollab.mjs';
const md = await writeCredits();
console.log('CREDITS.md:', md.split('\n').filter((l) => l.startsWith('- Dex')).length, 'dòng');
