// Mọi test chạy hermetic: HOME và các biến cấu hình trỏ vào thư mục tạm, không bao giờ đọc ~/.claude thật.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-tmp', 'home');
fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
for (const k of ['HOME', 'USERPROFILE']) process.env[k] = home;
for (const k of ['CLAUDE_CONFIG_DIR', 'ARENA_CLAUDE_DIR', 'ARENA_TRANSCRIPT_DIR', 'ARENA_STATE_FILE', 'ARENA_MUSIC_DIR', 'ARENA_PROFILE_DIR', 'ARENA_TOKEN']) delete process.env[k];
