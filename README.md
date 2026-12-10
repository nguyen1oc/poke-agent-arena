# Poke Agent Arena

Biến Claude Code thành một trận đánh boss Pokémon 3D theo phong cách pixel.

Agent chính là một Pokémon luôn có mặt trên sân. Mỗi subagent được gọi là thêm một Pokémon vào trận. Token bạn dùng thành sát thương, prompt bạn gõ thành XP.

> **Đang phát triển.** Chưa chạy thử trên Windows thật. Dự án fan cá nhân, phi thương mại.

## Cài và chạy

Cần [Node.js](https://nodejs.org) 22 trở lên, và Claude Code chạy trên cùng máy.

```bash
git clone https://github.com/nguyen1oc/poke-agent-arena.git
cd poke-agent-arena
```

| Hệ điều hành | Mở game |
|---|---|
| Linux | `bash poke-arena.sh` |
| Windows | Bấm đúp `poke-arena.bat` |

Lần đầu cần mạng và mất vài phút, vì script tự cài thư viện rồi tải hình Pokémon. Đóng cửa sổ game hoặc bấm Ctrl+C để tắt.

Game chạy trong cửa sổ Electron. Nếu Electron không chạy được, script mở cửa sổ Chrome hoặc Edge riêng, kèm server nội bộ tự tắt theo cửa sổ.

## Bắt đầu chơi

1. Game quét các agent Claude Code có trên máy.
2. Chọn Pokémon cho từng agent: 12 starter gen 1–4 hoặc Gastly.
3. Bấm **Bắt đầu**. Từ lúc này prompt mới được tính; lịch sử cũ không cộng XP.

Muốn xem thử trước thì bấm **Demo**; demo không ảnh hưởng XP thật.

**Điều khiển:** kéo chuột để xoay, lăn chuột để zoom, phím mũi tên để xoay và nghiêng camera.

## Luật chơi

### Kỹ năng

| | Agent chính | Subagent |
|---|---|---|
| Skill 1 | Dùng tool | Đọc, tìm kiếm |
| Skill 2 | Gọi subagent | Sửa file, chạy lệnh |
| Skill 3 | Kết thúc lượt | Xong việc, rồi rời sân |

### Sát thương

```
T      = output + 0,25 × (input + cache_write)
Damage = 100 × √(T / 1000)     # T là tổng của cả đội trong một prompt
```

- Token đọc lại từ cache không tính, nếu không chat càng dài đánh càng đau.
- Mỗi level cộng 0,75% sát thương, tối đa 60%.
- **Charge:** subagent làm xong thì đánh thêm 30% tổng sát thương nó đã gây trong task.

### XP và tiến hóa

| Sự kiện | XP |
|---|---|
| Bạn gõ một prompt | Agent chính +1, mỗi loại subagent +0,2 |
| Gọi một subagent | Loại đó +5 |

- XP cần cho level L là `L³ / 40`, làm tròn lên. Tối đa **Lv80**.
- Tiến hóa ở **Lv16** và **Lv36**.
- Mỗi cặp agent và Pokémon có XP riêng: đổi con thì bắt đầu từ Lv1, đổi lại thì vẫn còn XP cũ.

### Boss

20 Pokémon huyền thoại, từ Articuno đến Arceus, rồi lặp lại vô hạn. Mỗi boss nhiều máu hơn con trước 3%, tối đa 2,5 lần; mỗi boss thứ 5 là boss lớn, thêm 50% máu. Mức máu chỉnh theo sức đánh gần đây của bạn.

- Cứ 6 lần dùng tool, boss đánh một đòn, ưu tiên con gây nhiều sát thương nhất. Bạn nghỉ thì boss cũng nghỉ.
- Tool lỗi thì con đó bị phản đòn ngay.
- Boss lớn đánh cả đội.
- Quá 25 prompt chưa hạ được thì giáp vỡ, boss nhận gấp đôi sát thương.

### Máu và hồi sinh

- Hồi 10% mỗi prompt, 30% khi hạ boss.
- Con bị gục gây nửa sát thương, dồn lại chờ tung sau. Agent thật vẫn làm việc bình thường.
- Subagent hồi sinh sau 5 lần dùng tool thành công, agent chính hồi sinh ở prompt kế tiếp, đều với 50% máu.
- Cả đội gục thì boss hồi 15% máu và cả đội đứng dậy. Không thua, không mất XP.

## Tùy chỉnh

Pokémon, kỹ năng, boss, màu sắc và mọi con số nằm trong [`src/shared/config.ts`](src/shared/config.ts). Sửa xong mở lại game.

| Biến môi trường | Mặc định | Ý nghĩa |
|---|---|---|
| `ARENA_CLAUDE_DIR` | `CLAUDE_CONFIG_DIR` nếu có, không thì `~/.claude` | Thư mục dữ liệu Claude Code |
| `ARENA_STATE_FILE` | `data/state.json` | File lưu tiến độ |

Nếu Claude Code chạy trong WSL còn game chạy trên Windows, tạo `arena.config.json` ở thư mục game:

```json
{ "claudeDir": "\\\\wsl$\\Ubuntu\\home\\TEN_BAN\\.claude" }
```

**Chơi lại từ Lv1:** tắt game rồi xóa `data/state.json`. Tiến độ riêng cho từng máy: không chép `data/state.json` sang máy khác (đường dẫn transcript khác nhau nên sẽ bị đếm lại).

## Quyền riêng tư

Game đọc lịch sử Claude Code trên máy và không sửa thư mục `.claude`. Giao diện chỉ nhận mã định danh, loại agent, loại tool, số token và thời gian, không nhận nội dung prompt, lệnh hay file. Dữ liệu không rời khỏi máy.

## Dành cho người phát triển

```bash
npm install
npm test             # kiểm thử
npm run typecheck    # kiểm tra kiểu
npm run assets       # tải hình Pokémon
npm run dev          # chạy bản web tại http://127.0.0.1:5174 (thêm ?demo=1 để xem demo)
```

| Thư mục | Nội dung |
|---|---|
| `src/shared` | Luật chơi và cấu hình |
| `src/client` | Cảnh 3D và giao diện |
| `server` | Đọc lịch sử Claude Code, lưu tiến độ |
| `electron` | Cửa sổ ứng dụng |
| `scripts` | Mở game, tải hình |
| `tests` | Kiểm thử |

Game dựa vào định dạng lịch sử nội bộ của Claude Code, nên một bản cập nhật Claude Code có thể làm hỏng phần đọc dữ liệu.

## Ghi công và bản quyền

- Sprite và chân dung: [PMD SpriteCollab](https://github.com/PMDCollab/SpriteCollab), CC BY-NC 4.0, chỉ dùng phi thương mại. Tác giả: [`CREDITS.md`](CREDITS.md). Hình không nằm trong repo.
- Chỉ số Pokémon: [PokeAPI](https://pokeapi.co).
- Font: [VT323](https://fonts.google.com/specimen/VT323).

Pokémon thuộc Nintendo, Game Freak và The Pokémon Company. Dự án không liên kết với các công ty này.
