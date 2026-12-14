<p align="center"><img src="docs/logo/a-lockup.svg" alt="Logo Poke Agent Arena: dấu nhắc lệnh terminal làm chuôi kiếm, lưỡi kiếm chém vào boss đỏ có sừng, kèm con trỏ nhấp nháy, cạnh chữ POKE AGENT ARENA" width="560"></p>

<p align="center"><b>Tiếng Việt</b> · <a href="README.md">English</a></p>

**Biến Claude Code thành một trận đánh boss Pokémon 3D theo phong cách pixel: token là sát thương, subagent là Pokémon.**

<p align="center"><img src="docs/images/hero.gif" alt="Demo: subagent được triệu hồi, tung kỹ năng, đòn Charge, boss bị hạ rồi boss kế xuất hiện" width="720"></p>

> **Dự án fan cá nhân, phi thương mại, đang phát triển** (chưa chạy thử trên Windows thật). Không liên kết với Nintendo, Game Freak, The Pokémon Company hay Anthropic. Sprite và chân dung Pokémon là tác phẩm của các nghệ sĩ [PMD SpriteCollab](https://github.com/PMDCollab/SpriteCollab) (CC BY-NC 4.0, chỉ dùng phi thương mại); **GIF và ảnh chụp màn hình trong repo cũng hiển thị các sprite đó**. Chi tiết ở [Ghi công và bản quyền](#ghi-công-và-bản-quyền).

Agent chính là một Pokémon luôn có mặt trên sân. Mỗi subagent được gọi là thêm một Pokémon vào trận. Token bạn dùng thành sát thương, prompt bạn gõ thành XP.

## Cái gì ứng với cái gì

| Trong Claude Code | Trong game |
|---|---|
| Prompt bạn gõ | XP (agent chính +1, mỗi loại subagent +0,2) và hồi 10% máu |
| Token của mỗi message trả lời | Sát thương lên boss (căn bậc hai theo từng message) |
| Subagent xuất hiện | Một Pokémon mới vào sân (loại agent nào gắn với Pokémon đó) |
| Subagent làm xong | Đòn Charge: thêm 30% tổng sát thương nó đã gây trong task |
| Dùng tool (đọc, sửa file, chạy lệnh) | Kỹ năng của Pokémon; cứ 6 lần dùng tool boss đánh một đòn |
| Tool lỗi | Con đó bị boss phản đòn |

## Cài đặt và chạy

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

Game có hai ngôn ngữ: tiếng Việt và tiếng Anh. Mặc định là tiếng Việt nếu hệ thống của bạn dùng tiếng Việt, ngược lại là tiếng Anh; nút **VI | EN** trên thanh công cụ (và trong hộp chọn Pokémon) đổi ngay không cần tải lại, và được ghi nhớ. Tên Pokémon và kỹ năng luôn giữ tiếng Anh. Thông báo của launcher và server trong terminal cũng theo ngôn ngữ hệ thống (đặt `ARENA_LANG=vi` hoặc `ARENA_LANG=en` để ép). Ảnh chụp và GIF trong tài liệu dùng giao diện tiếng Anh.

2. **Mọi agent tự được gán một Pokémon ngẫu nhiên ngay từ đầu.** Không có hộp chọn, không phải chờ và không giới hạn số subagent:
   - Agent chính cũng nhận Pokémon ngẫu nhiên như mọi loại subagent (không còn con khởi đầu cố định). Lần đầu game thấy một loại agent (đang chạy hoặc lúc bắt kịp việc cũ), nó gán cho loại đó một dòng Pokémon ngẫu nhiên, ưu tiên dòng chưa ai dùng. Kết quả được nhớ nên loại đó giữ nguyên Pokémon về sau. Lựa chọn là một phép băm cố định của loại agent và thời điểm bắt đầu của bạn, nên chiếu lại việc đã bỏ lỡ cho đúng cùng kết quả như xem trực tiếp. Bản lưu đã có Pokémon cho agent chính, và mọi thứ bạn tự chọn, đều được giữ nguyên.
   - XP được cộng ngay vào cặp (agent, Pokémon), cả khi chiếu lại phần việc lúc vắng mặt. XP đang giữ chờ chọn từ bản lưu cũ được chuyển vào Pokémon vừa gán, không mất.
   - **Không trùng Pokémon giữa subagent cùng loại:** khi nhiều subagent cùng loại có mặt trên sân cùng lúc (một hay nhiều phiên), mỗi con là một Pokémon khác nhau. Con đầu dùng Pokémon đã nhớ của loại; mỗi con sau tự nhận một dòng khác mà không ai trên sân đang dùng (kể cả agent chính), không đổi lựa chọn đã nhớ. Chỉ khi mọi dòng của bể đều đang dùng mới được trùng. Subagent giữ nguyên Pokémon cho tới khi rời sân, kể cả sau khi khởi động lại hay trong lúc chiếu lại.
   - **Muốn tự chọn:** nút **Pokémon** ở góc trên (gồm cả các agent đã quét thấy trên máy). Lựa chọn của bạn được lưu và không bao giờ bị ngẫu nhiên lại, kể cả khi agent chính hoặc loại khác đã có Pokémon đó.

### Khi game đang đóng

Lần mở lại, phần việc Claude Code đã làm lúc bạn vắng mặt được **chiếu lại trên màn hình** thay vì cộng lặng lẽ:

- Mọi prompt, đòn đánh, subagent, boss bị hạ, lên cấp và tiến hóa chạy qua đúng luật của chế độ trực tiếp, theo thứ tự thời gian giữa các phiên. Máu, XP và boss bắt đầu từ giá trị đã lưu.
- Khoảng lặng được nén lại. Thời lượng khoảng 10 đến 60 giây tùy khối lượng việc, tối đa 60 giây. Việc rất nhiều thì được gộp theo từng prompt hoặc từng agent, phần xa nhất tua nhanh không vẽ, nhưng luôn thấy boss bị hạ, tiến hóa và trạng thái boss cuối.
- Khung **Trận đấu lúc bạn vắng mặt** có thanh tiến độ, nút x1, x2, x4 và **Bỏ qua** (áp dụng phần còn lại ngay, kết quả y hệt). Kết thúc có hộp tổng kết (prompt, token, sát thương, boss bị hạ, XP từng Pokémon, lên cấp, tiến hóa); bấm hoặc đợi 10 giây để đóng.
- Trong lúc chiếu boss vẫn tấn công cho đẹp nhưng **không ai gục và không ai mất XP**; hết chiếu mọi Pokémon đầy máu. Đòn Charge vẫn được tính.
- Việc mới xảy ra khi đang chiếu được xếp hàng chạy sau, đúng thứ tự. Mở nhiều cửa sổ hoặc tải lại trang không chiếu lần hai. Đóng game giữa chừng thì lần sau chiếu tiếp phần còn lại, không mất và không tính đôi.
- Không chiếu khi chỉ lỡ vài việc, và không bao giờ chiếu lịch sử trước lúc bạn bấm **Bắt đầu** lần đầu. Tắt hẳn bằng `ARENA_REPLAY=0` (khi đó game cộng lặng lẽ). Các con số nằm trong `REPLAY` của `src/shared/config.ts`.
- Nút **Chiếu lại** trong Demo chạy thử với dữ liệu giả.

Muốn xem thử trước thì bấm **Demo**; demo không ảnh hưởng XP thật.

**Điều khiển:** kéo chuột để xoay, lăn chuột để zoom, phím mũi tên để xoay và nghiêng camera.

### Âm thanh và nhạc

Hiệu ứng luôn là âm 8-bit tự sinh bằng mã. Nhạc nền có ba chế độ (chiến đấu, boss elite, yên bình), mỗi chế độ chọn riêng trong bảng **Âm thanh** (nút trên thanh công cụ): **Mặc định**, **8-bit** (nhạc tự sinh, chạy offline) hoặc **Nhạc của bạn**. Bảng hiện tên bài đang phát.

- **Mặc định:** ba bản nhạc CC0 từ OpenGameArt, tải một lần vào `public/music` khi chạy `./poke-arena.sh` hoặc `npm run music` (không nằm trong repo). Offline hoặc tải lỗi thì game tự dùng nhạc 8-bit. Gói tải về được kiểm tra SHA-256 và giới hạn dung lượng.
- **Nhạc của bạn:** tạo thư mục `music/` cạnh file `package.json` và đặt vào đó các file `battle`, `elite`, `calm` với đuôi `.ogg`, `.mp3` hoặc `.wav` (ví dụ `music/battle.mp3`). Chỉ đúng ba tên này được đọc, tối đa 40 MB mỗi file, không có gì được tải đi đâu. Nhạc được cân về cùng mức to với nhạc mặc định và chuyển mờ dần giữa các chế độ.
- Chỉ đặt vào `music/` nhạc bạn có quyền sử dụng (tự làm, được cấp phép, hoặc miễn phí bản quyền). Dự án không cung cấp và không dẫn tới nhạc ripped từ game.
- Âm lượng nhạc, hiệu ứng và tắt tiếng (phím M) áp dụng cho cả ba nguồn.

## Ảnh chụp màn hình

Ảnh chụp ở chế độ Demo với giao diện tiếng Anh (dữ liệu giả, không đụng XP thật). Sprite thuộc các nghệ sĩ PMD SpriteCollab, xem [Ghi công](#ghi-công-và-bản-quyền).

| | |
|---|---|
| ![Trận đánh boss với sáu Pokémon: agent chính và năm subagent tấn công Articuno](docs/images/battle-team.png) | ![Bảng chọn Pokémon cho từng loại agent, kèm cây tiến hóa và kỹ năng](docs/images/picker.png) |
| Sáu agent cùng đánh một boss. | Chọn Pokémon cho từng loại agent. |
| ![Boss elite Mewtwo với thanh máu lớn và thẻ ELITE](docs/images/elite-boss.png) | ![Hộp tổng kết trận đấu lúc bạn vắng mặt: prompt, token, sát thương, boss bị hạ, XP từng Pokémon](docs/images/replay-summary.png) |
| Boss elite đánh cả đội. | Tổng kết phần việc lúc bạn vắng mặt. |

## Cách hoạt động (luật chơi)

### Kỹ năng

| | Agent chính | Subagent |
|---|---|---|
| Skill 1 | Dùng tool | Đọc, tìm kiếm |
| Skill 2 | Gọi subagent | Sửa file, chạy lệnh |
| Skill 3 | Kết thúc lượt | Xong việc, rồi rời sân |

### Sát thương

```
T_msg   = output + 0,25 × (input + cache_write)     # của MỘT message trả lời
D_msg   = 100 × √(T_msg / 1000)                      # căn bậc hai theo từng message
D_prompt = tổng D_msg của cả đội trong prompt đó
```

- Token đọc lại từ cache không tính, nếu không chat càng dài đánh càng đau.
- Message cùng id lớn dần (streaming) chỉ cộng phần tăng `D_mới − D_cũ`, nên khởi động lại không tính đôi.
- Mỗi level cộng 0,75% sát thương, tối đa 60%.
- **Đòn liên tục:** mỗi message đánh ngay 40% bằng kỹ năng (kèm số token), 60% còn lại là các đòn thường nhỏ do cùng con đó tung, cứ 1,75 giây một đòn (2 đến 6 đòn tùy lượng). Message mới đến khi chưa tung hết thì dồn lại và tung nhanh hơn. Hết lượt, subagent xong việc hoặc rời sân thì phần còn lại gộp vào đòn kết. Tổng sát thương mỗi message không đổi; số hiển thị chỉ ghi tổng token ở đòn kỹ năng, đòn thường cộng dồn "x4".
- **Charge:** subagent làm xong thì đánh thêm 30% tổng sát thương nó đã gây trong task (cộng với phần đòn thường chưa tung).
- Phần sát thương dư khi hạ boss chuyển sang boss kế (tối đa hạ 3 boss một đòn, dư nữa bỏ).

### Bể Pokémon

Bể gồm mọi họ tiến hóa Thế hệ 1-4 (dex quốc gia 1-493), trừ Pokémon huyền thoại và thần thoại (chỉ xuất hiện làm boss): 13 dòng viết tay (các con khởi đầu và Gastly) cùng phần còn lại do script sinh từ dữ liệu PokeAPI vào `src/shared/pool.generated.ts`. Mỗi dòng có 1 đến 3 dạng, gồm cả Pokémon baby (Pichu, Togepi...) và Pokémon không tiến hóa. Họ rẽ nhánh thì dòng chính đi theo nhánh có số dex nhỏ nhất (Eevee thành Vaporeon, Poliwag thành Poliwrath), mỗi nhánh còn lại là một dòng riêng (Jolteon, Politoed...), nên không Pokémon nào xuất hiện hai lần. Kỹ năng lấy từ các đòn level-up thật của từng dạng (learnset Platinum), ánh xạ sang hệ và hiệu ứng; Pokémon không có đòn level-up gây sát thương (Ditto, Wobbuffet, Unown...) dùng Tackle, Body Slam và Hyper Beam. Màn chọn có ô tìm kiếm và bộ lọc theo thế hệ, theo hệ.

### XP và tiến hóa

| Sự kiện | XP |
|---|---|
| Bạn gõ một prompt | Agent chính +1, mỗi loại subagent +0,2 |
| Gọi một subagent | Loại đó +5 |

- XP cần cho level L là `L³ / 40`, làm tròn lên. Tối đa **Lv80**.
- Tiến hóa tùy dòng: dòng 3 dạng tiến hóa ở **Lv16** và **Lv36**, dòng 2 dạng tiến hóa một lần ở **Lv26** (`XP.evolveLevelTwoForms` trong `src/shared/config.ts`), dòng 1 dạng không tiến hóa.
- Mỗi cặp agent và Pokémon có XP riêng: đổi con thì bắt đầu từ Lv1, đổi lại thì vẫn còn XP cũ.

### Boss

20 Pokémon huyền thoại, từ Articuno đến Arceus, rồi lặp lại vô hạn. Máu boss `n` = `M × min(50, 20 × 1,03^(n−1)) × (2 nếu n chia hết cho 5)`, trong đó M là trung vị `D_prompt` của 50 prompt gần nhất (cùng công thức mới). Máu không lấy từ chỉ số Pokémon. Boss 1 khoảng 20 × M.

- Cứ 6 lần dùng tool, boss đánh một đòn, ưu tiên con gây nhiều sát thương nhất. Bạn nghỉ thì boss cũng nghỉ.
- Tool lỗi thì con đó bị phản đòn ngay.
- Boss lớn đánh cả đội.
- **Boss quay mặt về Pokémon của agent chính.** Khi agent chính gục, nó quay về nhóm đông nhất còn sống, và quay lại khi agent chính đứng dậy (không ai còn sống thì giữ hướng cuối). Dùng 8 hướng của sprite, tính theo màn hình nên vẫn đúng khi bạn xoay camera, quay mượt có độ trễ (không nhấp nháy giữa hai hướng) và không quay giữa lúc đang tung đòn. Đòn đánh vẫn bay tới mục tiêu thật; Pokémon luôn quay mặt về boss.
- Giáp vỡ sau `ceil(1,5 × hệ số máu)` prompt trên cùng boss (boss 1: 30; boss lớn tính cả hệ số 2). Từ đó boss nhận gấp đôi sát thương. Thanh giáp gộp nhóm khi cần để luôn vừa khung và ghi `n/giới hạn`.
- Boss đã chết thì không bị đánh thêm và không đánh trả nữa, kể cả đòn đang bay. Sự kiện của boss kế phải đợi nó xuất hiện rồi mới diễn, nhiều quá thì nén lại; cảnh chết tối đa khoảng 1,5 giây để bắt đầu và 3 giây để boss kế đứng vững.

### Máu, gục và hồi sinh

- Hồi 10% mỗi prompt, 30% khi hạ boss.
- **Gục:** cặp Pokémon đó mất 3 XP, nhưng không bao giờ xuống dưới mốc đầu level hiện tại (không mất level hay tiến hóa). Con gục nằm 5 giây (đồng hồ server) rồi tự đứng dậy với 50% máu, bất tử 2 giây, và nhả sát thương đã cất thành một đòn. Số `-3 XP` (mất thực tế, ẩn nếu 0) và đếm ngược 5-4-3-2-1 hiện trên đầu.
- Trong lúc nằm, con đó không làm gì: không kỹ năng, không đòn thường, không đạn, không hiệu ứng. Đòn token vẫn tính nhưng chỉ giảm nửa và dồn vào kho; đòn thường chưa tung cũng vào kho. Agent thật vẫn làm việc bình thường.
- Subagent xong việc khi đang nằm thì tung đòn cuối (kho + Charge) rồi rời sân; nếu xong trước khi gục thì kho gộp vào đòn kết.
- Cả đội gục thì boss hồi 15% máu (một lần), boss không đánh và bộ đếm đòn đứng yên; tất cả đứng dậy cùng lúc sau 5 giây. Mỗi con chỉ mất XP một lần lúc gục của nó.
- Khởi động lại khi main đang nằm: nằm tiếp đúng thời gian còn lại, XP không bị trừ lại. Khi chiếu lại phần việc lúc vắng mặt thì không ai gục.

## Quyền riêng tư

Game đọc lịch sử Claude Code trên máy và không sửa thư mục `.claude`. Giao diện chỉ nhận mã định danh, loại agent, loại tool, số token và thời gian, không nhận nội dung prompt, lệnh hay file. Dữ liệu không rời khỏi máy.

## Tùy chỉnh

Pokémon, kỹ năng, boss, màu sắc và mọi con số nằm trong [`src/shared/config.ts`](src/shared/config.ts). Sửa xong mở lại game.

| Biến môi trường | Mặc định | Ý nghĩa |
|---|---|---|
| `ARENA_CLAUDE_DIR` | `CLAUDE_CONFIG_DIR` nếu có, không thì `~/.claude` | Thư mục dữ liệu Claude Code |
| `ARENA_STATE_FILE` | `data/state.json` | File lưu tiến độ |
| `ARENA_SOURCES` | tự phát hiện | Nguồn công việc thêm vào, phân cách bằng dấu phẩy (xem bên dưới). Không đặt: nguồn nào phát hiện được sẽ tự bật. Có đặt: chỉ các nguồn được liệt kê (chỉ `claude` nghĩa là không thêm nguồn nào; Claude Code luôn được đọc) |

### Nguồn công việc

Game đọc công việc qua các *nguồn* dùng chung một giao diện nhỏ (`server/sources/types.ts`). Transcript Claude Code có sẵn và không đổi. Các công cụ lập trình khác có thể thêm vào làm nguồn: nguồn chỉ báo id, tên agent, thời gian, số token và kết quả tool (không bao giờ có nội dung tin nhắn, lệnh hay đường dẫn), game xử lý như việc của Claude Code.

- Agent của nguồn có tên `<id nguồn>:<tên>` và hiện kèm nhãn của nguồn (ví dụ "Nhãn · tester"); cùng luật xuất hiện, không trùng Pokémon, XP và Charge như subagent của Claude. Token là sát thương, tin nhắn người dùng là prompt.
- Chỉ việc sau lần **Bắt đầu** đầu tiên mới tính. Tiến độ lưu riêng cho từng nguồn nên khởi động lại không đếm hai lần; việc làm lúc game đóng được chiếu lại, trộn theo thời gian.
- Nếu không đọc được một nguồn, bảng Phiên sẽ báo và game thử lại; không bao giờ sập.
- Bộ điều hợp riêng của từng máy đặt trong `server/sources/local/` (git bỏ qua). Mỗi file xuất `source: SourceFactory`; bản desktop cũng đóng gói chúng.

Nếu Claude Code chạy trong WSL còn game chạy trên Windows, tạo `arena.config.json` ở thư mục game:

```json
{ "claudeDir": "\\\\wsl$\\Ubuntu\\home\\TEN_BAN\\.claude" }
```

**Chơi lại từ Lv1:** tắt game rồi xóa `data/state.json`. Tiến độ riêng cho từng máy: không chép `data/state.json` sang máy khác (đường dẫn transcript khác nhau nên sẽ bị đếm lại).

## Dành cho người phát triển

```bash
npm ci               # đúng phiên bản trong package-lock.json (hoặc npm install)
npm test             # kiểm thử
npm run typecheck    # kiểm tra kiểu
npm run assets       # tải hình Pokémon (mọi Pokémon trong bể, từ commit SpriteCollab đã ghim)
npm run pool         # sinh lại src/shared/pool.generated.ts từ dữ liệu PokeAPI (chỉ cần khi đổi luật của bể)
npm run dev          # chạy bản web; in ra một URL kèm mã dùng một lần, hãy mở đúng URL đó
npm run credits      # dựng lại CREDITS.md từ credits.txt có sẵn (không tải lại hình)
```

Bản web (`npm run dev`, cửa sổ dự phòng) bảo vệ kênh dữ liệu và lệnh bằng token ngẫu nhiên mỗi lần chạy: URL in ra có `?k=<mã dùng một lần>`, server đổi nó lấy cookie phiên HttpOnly + SameSite=Strict rồi chuyển về trang chính. Không có cookie thì WebSocket, `/api/cmd` và `/user-music` bị từ chối; yêu cầu cross-site cũng bị từ chối. Chế độ demo (`?demo=1`) không cần server. Sprite được tải từ một commit SpriteCollab đã ghim (`scripts/spritecollab.mjs`).

| Thư mục | Nội dung |
|---|---|
| `src/shared` | Luật chơi và cấu hình |
| `src/client` | Cảnh 3D và giao diện |
| `server` | Đọc lịch sử Claude Code, lưu tiến độ |
| `electron` | Cửa sổ ứng dụng |
| `scripts` | Mở game, tải hình |
| `tests` | Kiểm thử |

Game dựa vào định dạng lịch sử nội bộ của Claude Code, nên một bản cập nhật Claude Code có thể làm hỏng phần đọc dữ liệu.

## Changelog

### 2026-12-14
- **Nguồn công việc:** bộ đọc transcript nay nằm sau một giao diện nguồn chung, nên có thể thêm công cụ lập trình khác bên cạnh Claude Code. Xem mục "Nguồn công việc".
- **Pokémon ngẫu nhiên cho mọi agent:** mọi agent, kể cả agent chính, được gán một Pokémon ngẫu nhiên ngay từ đầu, và mỗi loại agent giữ nguyên Pokémon đó về sau. Không còn hộp chọn, không chờ và không giới hạn số subagent. XP từ phần việc bắt kịp được cộng ngay, XP cũ đang giữ được chuyển vào Pokémon đã gán, và lựa chọn đổi bằng nút **Pokémon** được giữ nguyên, không bị random lại. Viên Poké Ball không còn xuất hiện.
- **Bể Pokémon lớn hơn:** mọi họ tiến hóa Gen 1-4 nay đều có trong bể, tổng 229 dòng (huyền thoại và thần thoại chỉ là boss). Mỗi dòng 1-3 dạng: 3 dạng tiến hóa ở Lv16 và Lv36, 2 dạng tiến hóa một lần ở Lv26, dạng đơn không tiến hóa. Họ có nhánh được tách thành dòng riêng, đòn lấy từ learnset level-up Gen 4 Platinum thật, thêm hệ Bug, sprite tải khi cần, chỉ số starter Johto và Hoenn nay là số thật.
- **Hộp chọn Pokémon:** có ô tìm theo tên, bộ lọc theo thế hệ và hệ, lưới cuộn được với thanh cuộn mỏng, trong suốt.

### 2026-12-11 (cập nhật thứ hai)
- **Tiếng Việt và tiếng Anh:** nút **VI | EN** trên thanh công cụ và trong hộp chọn Pokémon; đổi ngay, được ghi nhớ, mặc định theo ngôn ngữ hệ thống. Mọi chữ hiển thị, định dạng số và ngày, tiêu đề cửa sổ, thuộc tính `lang`, thông báo từ server (gửi mã chứ không gửi câu), launcher và thông báo terminal đều theo ngôn ngữ. Có test kiểm tra hai từ điển khớp nhau và không còn chữ tiếng Việt nằm ngoài từ điển trong mã giao diện.
- Logo mới (dấu nhắc lệnh làm chuôi kiếm chém vào boss có sừng) dùng trong README, ảnh xem trước khi chia sẻ, favicon và biểu tượng ứng dụng.
- Boss quay mặt về Pokémon của agent chính (hoặc nhóm đông nhất còn sống khi agent chính gục), quay mượt và không quay giữa lúc tung đòn.
- Subagent cùng loại có mặt cùng lúc luôn là các Pokémon khác nhau; lựa chọn đã nhớ không bị đổi.
- Ảnh chụp và GIF mới bằng tiếng Anh.

### 2026-12-11
- Mở game sau khi vắng mặt: phần việc đã làm được chiếu lại thành một trận đấu ngắn (tối đa 60 giây) có thanh tiến độ, x1/x2/x4 và nút Bỏ qua.
- Hộp tổng kết cuối trận: prompt, token, sát thương, boss bị hạ, XP từng Pokémon, lên cấp, tiến hóa.
- Đang chiếu lại thì không ai gục hay mất XP; subagent chưa có Pokémon được hỏi một lần cho mỗi loại sau khi chiếu xong.
- Đóng game giữa lúc chiếu thì lần sau chiếu tiếp đúng chỗ dừng, không mất và không đếm đôi.
- Nút Chiếu lại trong Demo để xem thử.
- Đòn dồn dập không còn che mất boss; thông báo không chồng lên hộp tổng kết.
- README song ngữ, kèm ảnh, GIF và logo.
- Bảo mật chặt hơn: chỉ cửa sổ do game mở mới điều khiển được, file lưu quyền riêng tư hơn, danh sách ghi công có tên đầy đủ.

### 2026-12-10
- Bảng chọn Đồ họa và Phiên mở dạng hộp chọn kiểu pixel thay cho danh sách của trình duyệt.
- Thanh máu mới trên đầu từng Pokémon: tên, level, hệ, thanh máu ba tông màu, trạng thái ngủ và bất tử.
- Nút Demo gọn hơn, viền mỏng hơn, chỉ còn một nút điều khiển.
- Boss có máu và giáp theo số prompt; mất kết nối hoặc cắt giữa chừng không làm mất tiến độ.
- Nhạc nền và hiệu ứng âm thanh pixel, chỉnh âm lượng từng phần.
- Bố cục tự co giãn theo cỡ cửa sổ, nhật ký dễ đọc hơn, thanh máu boss thu dần mượt.

## Ghi công và bản quyền

- **Phi thương mại.** Đây là dự án fan: không bán và không dùng cho mục đích thương mại, kể cả GIF, ảnh chụp và logo trong repo.
- Sprite và chân dung: [PMD SpriteCollab](https://github.com/PMDCollab/SpriteCollab), CC BY-NC 4.0, chỉ dùng phi thương mại. Tác giả: [`CREDITS.md`](CREDITS.md). Hình sprite gốc không nằm trong repo; riêng GIF và ảnh chụp trong `docs/images/` hiển thị các sprite này và cũng thuộc điều kiện CC BY-NC 4.0 của họ.
- Nhạc mặc định (CC0, OpenGameArt): chi tiết ở [`CREDITS.md`](CREDITS.md). Không nằm trong repo.
- Chỉ số Pokémon: [PokeAPI](https://pokeapi.co).
- Font: [VT323](https://fonts.google.com/specimen/VT323).
- Logo trong `docs/logo/`: vẽ gốc trên lưới pixel cho dự án này, không dùng hình Pokémon, Poké Ball hay logo của Claude/Anthropic.

Pokémon thuộc Nintendo, Game Freak và The Pokémon Company. Dự án không liên kết với các công ty này.
