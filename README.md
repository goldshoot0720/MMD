# HyperStage

以四份 Hyper3D ZIP 模型與九個 FBX 角色建立的 MMD 風格網頁舞台編輯器。使用 Three.js、Vite，所有模型處理都在瀏覽器本機進行。

## MMD CLI

### 獨立執行檔

從 [GitHub Releases](https://github.com/goldshoot0720/MMD/releases/tag/cli-v1.3.0) 下載符合電腦架構的 ZIP 並解壓縮。Apple Silicon 選 macOS-arm64，Intel Mac 選 macOS-x64，Windows 64 位元選 Windows-x64。無須安裝 Node.js 或 Bun。請在解壓縮目錄執行。

| 功能 | macOS 終端機 | Windows CMD / PowerShell |
| --- | --- | --- |
| 列出模型 | `./mmd models` | `.\mmd.exe models` |
| 建立舞台 | `./mmd create demo.json --model 10 --motion dance` | `.\mmd.exe create demo.json --model 10 --motion dance` |
| 檢查舞台 | `./mmd check demo.json` | `.\mmd.exe check demo.json` |
| 開啟編輯器 | `./mmd studio` | `.\mmd.exe studio` |

`studio` 會在本機提供內嵌的編輯器、模型和音訊。若瀏覽器未自動開啟，請使用終端機顯示的網址。按 Ctrl+C 結束。macOS 若解壓後缺少執行權限，可執行 `chmod +x ./mmd`。

### npm 安裝方式（選用）

已有 Node.js 22.12 以上版本和 npm 的使用者可直接安裝 `mmd`。不需要 Node.js 的使用者請選上方獨立版。

**macOS 終端機**

```sh
npm install -g --prefix "$HOME/.local" --allow-remote=root --ignore-scripts https://raw.githubusercontent.com/goldshoot0720/MMD/main/cli/mmd-cli-1.3.0.tgz
export PATH="$HOME/.local/bin:$PATH"
mmd
```

**Windows CMD**

```bat
npm install -g --prefix "%USERPROFILE%\.local" --allow-remote=root --ignore-scripts https://raw.githubusercontent.com/goldshoot0720/MMD/main/cli/mmd-cli-1.3.0.tgz
set "PATH=%USERPROFILE%\.local;%PATH%"
mmd
```

**Windows PowerShell**

```powershell
npm.cmd install -g --prefix "$HOME\.local" --allow-remote=root --ignore-scripts https://raw.githubusercontent.com/goldshoot0720/MMD/main/cli/mmd-cli-1.3.0.tgz
$env:Path = "$HOME\.local;$env:Path"
mmd.cmd
```

上述 PATH 設定只影響目前的終端機。使用 `mmd models` 列出角色，`mmd create demo.json` 建立專案。首次執行 `mmd studio` 會從 GitHub Releases 下載獨立版並核對 SHA-256，之後直接使用個人目錄下的 `.cache/hyperstage-mmd` 快取。Windows 解壓需系統內建的 tar.exe。PowerShell 若限制執行指令碼，請使用 `mmd.cmd`。

### macOS 終端機永久設定 PATH

依照上方 npm 指令安裝後，執行 `echo "$SHELL"` 確認使用的 Shell，再選擇對應的指令。以下設定會將 `$HOME/.local/bin` 加入 PATH，重複執行時會跳過已寫入的相同設定。

**Zsh（`/bin/zsh`）**

```sh
grep -Fqx 'export PATH="$HOME/.local/bin:$PATH"' ~/.zshrc 2>/dev/null || printf '\n%s\n' 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
```

**Bash（`/bin/bash`，登入式 Shell）**

```sh
profile="$HOME/.bash_profile"
if [ ! -f "$profile" ]; then
  if [ -f "$HOME/.bash_login" ]; then
    profile="$HOME/.bash_login"
  elif [ -f "$HOME/.profile" ]; then
    profile="$HOME/.profile"
  fi
fi
grep -Fqx 'export PATH="$HOME/.local/bin:$PATH"' "$profile" 2>/dev/null || printf '\n%s\n' 'export PATH="$HOME/.local/bin:$PATH"' >> "$profile"
```

**驗證設定**

開啟新的終端機視窗，執行以下指令。第一行應顯示家目錄下的 `.local/bin/mmd` 完整路徑，第二行應顯示 MMD CLI 說明。

```sh
command -v mmd
mmd --help
```

### Windows 永久設定 PATH

依照上方 npm 指令安裝後，選擇下列任一方式執行一次即可。CMD 和 PowerShell 共用同一份使用者 PATH，無需系統管理員權限。指令會保留現有項目，並在清單中尚未包含 `%USERPROFILE%\.local` 時將它加入開頭。

以下指令會通知 Windows 更新 PATH。若原先的路徑含有可展開的環境變數，例如 `%LOCALAPPDATA%\Bin`，也會保留原本的變數寫法和資料類型。

**Windows CMD**

```bat
powershell.exe -NoProfile -Command "$dir = Join-Path $env:USERPROFILE '.local'; $key = Get-Item 'HKCU:\Environment'; $path = $key.GetValue('Path', ''); if (($path -split ';' -replace '\\+$') -notcontains $dir) { $raw = $key.GetValue('Path', $null, 'DoNotExpandEnvironmentNames'); $expand = $null -ne $raw -and $key.GetValueKind('Path') -eq 'ExpandString'; [Environment]::SetEnvironmentVariable('Path', ($dir + ';' + $path).TrimEnd(';'), 'User'); if ($expand) { Set-ItemProperty 'HKCU:\Environment' -Name Path -Type ExpandString -Value ($dir + ';' + $raw) } }"
```

**Windows PowerShell**

```powershell
$dir = Join-Path $env:USERPROFILE '.local'
$key = Get-Item 'HKCU:\Environment'
$path = $key.GetValue('Path', '')
if (($path -split ';' -replace '\\+$') -notcontains $dir) {
    $raw = $key.GetValue('Path', $null, 'DoNotExpandEnvironmentNames')
    $expand = $null -ne $raw -and $key.GetValueKind('Path') -eq 'ExpandString'
    [Environment]::SetEnvironmentVariable('Path', ($dir + ';' + $path).TrimEnd(';'), 'User')
    if ($expand) {
        Set-ItemProperty 'HKCU:\Environment' -Name Path -Type ExpandString -Value ($dir + ';' + $raw)
    }
}
```

**驗證設定**

關閉所有 Windows Terminal 視窗，從開始功能表重新開啟 CMD 或 PowerShell，執行以下指令。

```bat
where.exe mmd
mmd --help
```

確認輸出包含使用者目錄下的 `.local\mmd.cmd`，並顯示 MMD CLI 說明。若 PowerShell 的執行原則阻擋 `mmd.ps1`，請改用 `mmd.cmd --help`。

### 從原始碼執行

安裝 Node.js 22.12 以上版本，在專案根目錄執行。以下指令適用於 macOS 終端機、Windows CMD 和 PowerShell。檔名及關鍵影格請保留雙引號。建立、檢查專案及列出資源只需 Node.js。

```sh
node mmd.js --help
node mmd.js models
node mmd.js create "舞台 demo.json" --model 10 --motion dance --theme blue --key "0,-90,0,1" --key "12,90,0,1"
node mmd.js check "舞台 demo.json"
```

範例讓鋒兄在 12 秒內從 -90° 轉到 90°。每個 `--key` 依序指定秒數、朝向、高度、大小。可加上 `--speed 1.5` 或 `--light 120`。輸出位置相對於目前目錄，檔案已存在時會停止。成功結束代碼為 0，錯誤為 1。

如需 3D 預覽，先執行 `npm ci`（Windows 也可用 `npm.cmd ci`），再執行 `node mmd.js studio`。瀏覽器開啟後選「編輯器」，將 JSON 拖進舞台。按 Ctrl+C 關閉伺服器。

## 啟動

需要 Node.js 22.12+（本次使用 Node.js 24）。

```sh
npm install
npm run dev
```

開啟終端顯示的本機網址。正式版本：`npm run build`，輸出 `dist/`；`npm run preview` 可預覽。不要直接雙擊 HTML；GLB 載入需要 HTTP 伺服器。

## 功能

- 切換 13 個內建模型，或匯入單一 GLB／FBX。
- 旋轉、平移、縮放鏡頭，正面／側面／俯視快捷鍵。
- 靜態、搖擺、整體旋轉、浮動四種動態。
- 12 秒時間軸，播放／暫停、拖曳定位、速度、循環與空白鍵控制。
- 新增關鍵影格後，移動時間軸並調整朝向／高度／大小，會在該時間新增或更新影格；影格之間使用線性插值。
- 四種舞台配色、燈光強度、網格與自動環繞鏡頭。
- PNG 舞台截圖；JSON 專案匯出與還原，包含內建角色、關鍵影格、鏡頭和場景設定。

## 模型限制

四個內建 GLB 使用 PBR 版本，沒有骨架或動畫。新增的 drive-download ZIP 含八個 FBX，已解壓至 public/models/fbx，全部具有骨架、蒙皮與內嵌 emissive 貼圖，但動畫僅約 0.033 秒姿勢片段。素材本身不含完整舞蹈；本專案另提供程序式骨架編舞（見下節）。真正的 MMD 骨架舞蹈仍需綁骨、動作重定向，以及 PMX／VMD 相容流程；本版未實作 PMX／VMD 匯入。若匯入 GLB 本身含動畫，會依時間軸播放它的動畫。

自訂 GLB／FBX 目前可檢視和播放，但不會嵌入 JSON 專案，介面會提示先切換內建角色再儲存。`public/models/1..4` 依原 ZIP 檔名排序，各留 PBR GLB 與預覽圖。

## 驗證

`npm run build` 已通過。瀏覽器已確認四個 GLB 載入、播放時間推進、關鍵影格建立、配色切換；測試記錄與截圖在 `verification/`。

## 歌詞演出：《最瞎結婚理由》

開啟第二版本 `v2.html` 後直接進入歌詞劇場，按「播放演出」開始。完整保留提供的 33 句歌詞，預設 132 秒，分為序幕、鋒兄求婚、副歌、塗哥中獎、雙對婚禮五幕。每幕都有角色站位、整體搖擺／跳躍、分鏡、名字標籤及愛心／彩紙／婚禮拱門效果。預設選用 FBX 鋒兄、牙妹、小塗、魚妹，左側欄「設定」可從 13 個模型更換四個角色的分配，點選歌詞或章節直接定位。取消「分鏡鏡頭」可自行拖曳視角。

預設載入 public/audio/wedding.mp3，歌詞時間戳來自 src/wedding.lrc，含 19.37 秒前奏，依時間戳同步字幕。歌詞微調為「頭獎券」「好幾張」「十桌百桌」「都在笑這兩段緣」。可匯入本機 MP3／WAV 等瀏覽器支援的音檔，使用音訊時鐘帶動演出；字幕按曲長平均分配，不是語音辨識或精確逐句對齊。移除音檔恢復 132 秒。瀏覽器可能要求實際點擊播放按鈕才允許音訊播放。

演出走位仍為整體變換；FBX 預設使用程序式骨架舞蹈，支援雙人牽手與抱抱，尚未實作嘴型。同一角色可分配至多個位置，各自使用獨立骨架。演出分配、音檔與播放狀態只保留在本次頁面中；返回編輯器的 JSON 儲存仍只適用原先的單模型場景。PNG 截圖擷取 3D 畫面，不包含 HTML 歌詞字幕。

`npm test` 驗證歌詞邊界、重定時的章節定位、全曲角色變換穩定性。

## 骨架舞蹈

8 個 FBX 角色現可直接跳舞，歌詞演出預設啟用「骨架舞蹈」，編輯器亦有同名動態按鈕。舞蹈包含踏步律動、交替揮手、斜向指天、胸前合拍、雙手上舉、側步擺臂、胸前收手和鞠躬；並新增抬膝擺臂、前踢推掌、側踏展臂、交叉步揮手、滑步輪臂、點踵轉腕、扭步出拳與後勾腿畫圓，共 16 組動作。各幕安排不同八拍樂句並交叉混合。頭、脊椎、肩、手臂、手腕、大腿、小腿與腳踝皆由骨架驅動。每幀由絕對時間計算，支援暫停、定位、反向拖曳與循環；腳部骨骼最低點用於高度補償。

此為原創程序式編舞，不是原曲動作捕捉或現成 VMD。預設 120 BPM，介面可調 60–200 BPM 與動作幅度；未自動偵測歌曲拍點。未提供精確足部 IK 鎖定或裙襬物理，仍可能有滑步或服裝穿插。原四個無骨架 GLB 保留整體走位。取消骨架舞蹈可回到 FBX 原始姿勢。


## 雙人牽手與抱抱

固定配對：**鋒兄 × 牙妹**、**小塗 × 魚妹**。左側欄「設定」中的「雙人互動」可選兩對牽手、兩對抱抱、隨劇情或各自跳舞。

隨劇情模式在鋒兄求婚段安排第一對、小塗中獎段安排第二對，最後雙對婚禮一起互動；每段先牽手，8–10 秒漸變為抱抱，段落頭尾淡入淡出。手臂使用雙骨 IK，抱抱時面向伴侶並以雙臂環抱，牽手時調整手掌朝向。暫停及拖曳時間軸均可預覽。需勾選「骨架舞蹈」，無骨架 GLB 不支援接觸動作；此為程序式姿勢，沒有手指抓握或衣物碰撞模擬。

`npm test` 包含配對、劇情切換與 IK 測試。開發頁面 console 執行 `await (await import('/verification/check-couples.js')).checkCouples()` 可驗證四個實際 FBX 的牽手／抱抱目標誤差及反向切換一致性。

## 使用者體驗（UX 重構）

`src/main.js`（編輯器）與 `src/performance.js`（歌詞劇場）已由壓縮單行改寫為可讀的分段程式；共用工具在 `src/ui.js`，共用樣式在 `src/ux.css`，劇場版面在 `src/performance.css`。

- **舞台預覽**　開啟後先載入上次選擇的曲目，按播放鍵才開始演出。首次造訪預覽《最瞎結婚理由》，也可以用 `v2.html?song=s023` 指定曲目。角色載入時顯示進度，載入失敗可以重試。
- **左側欄**　按品牌旁的側欄按鈕收合或展開。從封面選歌，或直接切換目前歌曲的語言。「章節」顯示開始時間，「歌詞」能逐句定位，「設定」可調整角色、編舞、音樂與鏡頭。手機上點選章節或歌詞後會收起側欄。
- **劇場舞台**　月夜山景、地燈和舞台光環會隨章節變色。劇場的網格預設關閉，返回編輯器會恢復原設定。分鏡會為角色名牌和字幕留出空間。PNG 截圖保留舞台燈景，名牌與字幕不會存入圖片。
- **角色與燈光**　歌詞劇場會把內建 FBX 的自發光貼圖用於受光材質，保留暗部顏色。輪廓光隨章節換色，腳下陰影跟隨骨架。開場動作會在 1.6 秒內銜接原本的舞步。舞台燈束與台緣燈帶依歌曲時間和 BPM 變化，開啟系統的「減少動態效果」後會保持固定。
- **演出控制列**　拖曳時間軸定位，或在寬螢幕上點選依實際時長排列的章節。播放列可切歌、靜音、開關循環、字幕與全螢幕。舞台右上角能切換角色名稱和網格。
- **鍵盤**：Space 播放、←→ ±5 秒、↑↓ 上下句、[ ] 上下幕、Home/End、M 靜音、F 全螢幕、L 循環、C 分鏡鏡頭、Esc 返回編輯器（面板內「鍵盤快捷鍵」有列表）。
- **手機**：播放時保持螢幕常亮；切到背景時音樂繼續播放；支援鎖定畫面／耳機媒體鍵（Media Session）。
- **記住偏好**：角色分配、互動模式、骨架舞蹈、BPM、動作幅度、分鏡鏡頭、循環、音量存於本機瀏覽器。
- **歌詞清單**：自動置中目前句；使用者手動捲動時暫停自動捲動 4 秒。字幕依句內進度呈現卡拉 OK 漸層，長句換行時會從上一行接續到下一行。
- **編輯器**：播放頭、點 ◆ 跳到影格、雙擊刪除；鍵盤 Space、←→ 逐格（Shift 1 秒）、K 新增、Del 刪除、G 網格、R 重設視角、1/2/3 視角；可把 GLB／FBX／專案 JSON 直接拖進舞台；模型載入顯示進度條。

## 發行版打包

- **PC（`hyperstage-<版本>-pc.zip`）**：`npm run build` 後，把 `dist/` 複製為 `HyperStage-<版本>/app/`，再放入 `release/pc/` 的啟動器（Windows `Start-HyperStage.bat` + `serve.ps1`、macOS `start-mac.command` + `serve.py`、`README.txt`）後壓縮。啟動器是支援 HTTP Range（音樂可拖曳定位）的本機伺服器，免安裝。
- **Android（`hyperstage-<版本>-debug.apk`）**：`npx cap sync android`，再於 `android/` 以 JDK 21 執行 `./gradlew assembleDebug`。

## 多首歌曲

PV 首頁與歌詞劇場依 [goldshoot0720/NewEffects](https://github.com/goldshoot0720/NewEffects) 提供 **9 首歌 × 中文、英文、日文、粵文，共 36 個版本**。選單保留 PV 01～09，每張歌曲卡片集中列出四個語言按鈕；上一首／下一首依「中文 → 英文 → 日文 → 粵文 → 下一首中文」切換。既有 `?song=wedding`、`?song=s023`、`?song=s102-en` 等網址仍可使用。角色分配與 BPM 依各語言版本分別記憶；編舞沿用各曲既有設定與 BPM 預設，可在劇場調整。

| PV | 歌曲 | 版本 |
| --- | --- | --- |
| 01 | 最瞎結婚理由 | 中文／英文／日文／粵文 |
| 02 | 鋒塗力百年夢 | 中文／英文／日文／粵文 |
| 03 | 水電進化 Show | 中文／英文／日文／粵文 |
| 04 | 喵布布本喵掉的毛 | 中文／英文／日文／粵文 |
| 05 | 鋒兄的傳奇人生 | 中文／英文／日文／粵文 |
| 06 | 塗哥水電王子爆紅 | 中文／英文／日文／粵文 |
| 07 | 鋒兄進化 Show！ | 中文／英文／日文／粵文 |
| 08 | 我與國中畢業紀念冊的對話 | 中文／英文／日文／粵文 |
| 09 | 統一發票頭獎得主鋒兄威力彩頭獎得主塗哥 | 中文／英文／日文／粵文 |

每個版本都有獨立 MP3、原文歌詞與逐句 SRT 起訖時間，不借用其他語言時間軸，也不平均攤分全曲。依音源重唱的句子照實保留；NewEffects 明確標記未演唱的行不強塞進字幕。來源檔案、提交編號、SHA-256 與略唱紀錄在 `verification/neweffects-import.json`。英文、日文舞台字卡使用對應語言，並沿用各首歌曲的配色、角色及動作；頭獎曲保留五人、鋒兄 C 位、塗哥相鄰與喵掌姿勢。

PV 畫面統一移除所有語言的標點符號，包含歌詞、歌名、章節、字卡、跑馬燈及背景文字。斷行與字寬以移除標點後的文字計算；日文長音、文字內容、原始歌詞／SRT、音檔及時間軸均保留。圖案與裝飾保留。

本次來源對應 NewEffects 提交 `bfdfde8`；136 份音檔、字幕及歌詞／時間軸來源均已核對為該提交內容。驗證結果與選單截圖見 `verification/neweffects-versions.md`。

`src/new-effects-data.js` 是目前 36 版的音檔、歌詞與時間軸資料，`src/song-versions.js` 結合既有角色、分幕與編舞設定。`src/lucky-translations.js` 保留頭獎曲三語舞台字卡，例如英文生日祝福。頭獎曲來源：[英文版](https://suno.com/s/NNjWp4nInpeloTf5)、[日文版](https://suno.com/s/xb8brpvBy23lIyfx)、[粵文版](https://suno.com/s/a0XTF9CAMxLNOtBc)。

生日祝福、中獎與幸福字卡、章節標題及謝幕文字均依歌曲語言顯示；例如英文版生日字卡為「🎂 Happy 37th Birthday, Feng!」。英文／日文版背景獎券分別顯示 JACKPOT／1等，選歌清單仍保留原本的中文歌名與語言標示。

在左側欄按「選歌」或使用 S 開啟選單。選擇歌曲或語言後會自動開始該版本的演出。按 N／P 切換下一首／上一首。若未開啟「單曲循環」，每首播放完畢後會接著播放下一首，到最後一首為止。

依故事編排的手勢：每一幕有自己的動作清單（`moves`），每八拍換一個動作。除了原本 16 組舞步，新增空氣吉他、握麥高歌、指向觀眾、扳手鎖螺絲、執筆書寫、撒鈔票、喵喵貓爪、揮手致意、托腮思考、翻閱紀念冊、握拳歡呼 11 種手勢，例如水電進化 Show 的樂團段落彈空氣吉他、喵布布的歌做貓爪、中獎段落撒鈔票、紀念冊對話托腮思考與翻書。開發頁 console 執行 `await (await import('/verification/gesture-gallery.js')).gestureGallery()` 可取得每個手勢的截圖。

重新匯入四語資料：`python -X utf8 tools/import-neweffects-versions.py <NewEffects 路徑>`，會核對 36 組音檔／SRT 與來源歌詞、時間軸，複製或轉碼至 `public/audio/`，產生 `src/new-effects-data.js` 及來源雜湊紀錄，不修改 NewEffects。原有 `tools/import-effects-songs.py` 仍可更新 Effects 的角色與編舞範本；更新後可重新匯入 NewEffects 四語資料。

《統一發票頭獎得主鋒兄威力彩頭獎得主塗哥》的中文、英文、日文、粵文版本由鋒兄、喵布布、塗哥、咕咕嘎嘎、GPT 娘五位角色演出。舞台與角色視窗由左至右為喵布布、咕咕嘎嘎、鋒兄、塗哥、GPT 娘：鋒兄固定站中央 C 位，塗哥站其右側相鄰位置。GPT 娘模型來自提供的 `gptmusume-pose.fbx`，含 33 根骨骼與蒙皮；PV 與歌詞劇場皆支援五人站位、骨架編舞和角色切換。PV 的角色視窗與謝幕名單只顯示角色名稱，不加檔名後綴。[五人新版 MP4 Release](https://github.com/goldshoot0720/MMD/releases/tag/pv-jackpot-paws-20261102) 包含這四個版本，先前四人影片仍保留於原有 Release。

## PV（每首歌的音樂影片）

首頁 `index.html` 是二次元風格的 PV 播放／渲染器（原本的編輯器與歌詞劇場移到第二版本 `v2.html`，劇場左側欄的「觀看本曲 PV」會開啟目前歌曲的 PV），9 首歌的 36 個版本皆可即時播放或輸出 1920×1080、30 fps 的 PV，畫面全部由各版本的原曲 MP3 與逐句時間軸驅動：

- **角色**：FBX 班底改為賽璐璐卡通著色（三階色階＋反轉外殼描邊），沿用程序式骨架舞蹈與雙人牽手／抱抱。
- **運鏡**：依歌詞逐句切鏡：遠景、推近、單人、臉部特寫、仰角、環繞、搖臂、斜角；副歌每四拍切一次。另有角色視窗鏡頭，依歌曲人數使用四或五個浮動視窗呈現每位角色的特寫。
- **字卡**：每一句都用同一條底部貼紙字，落在預留的底欄，不擋角色的頭、手、腳。字級由「列數 × 底欄高度 × 可用寬度」共同決定，程式會逐一試算 1～4 列、取字最大的排法（長句通常落在兩列），所以最長的句子也有約 43px，短句到 88px。開場有標題卡＋打字搜尋列，結尾有謝幕與 CAST。
- **背景**：每首歌各有配色與主題（月夜、賽璐璐雲、櫻花、聚光燈、藍圖、程式雨、紀念冊橫線、新聞跑馬燈等），粒子會隨章節情緒切換（彩紙、愛心、樂透球、金幣、貓掌、音符、閃電…），重拍時出現漫畫集中線。音量包絡線由瀏覽器解碼 MP3 計算，驅動光暈與鏡頭震動。

即時預覽：`npm run dev` 後開首頁 `/`（`/?song=s023&t=40` 直接從第 40 秒播放）；編輯器與歌詞劇場在 `/v2.html`。

首頁 PV 播放列提供「上一首／下一首」、播放／暫停、倒退／快轉 5 秒、時間軸、音量滑桿與靜音按鈕；首尾歌曲會停用對應換歌按鈕。音量與靜音設定會保留到下次開啟，切歌時沿用；手機上控制列自動分行，保留完整字幕畫面。鍵盤 P／N 換歌、M 靜音、Space 播放／暫停、←／→ 跳 5 秒、Esc 回選單。

輸出 MP4（需要 Chrome 與 ffmpeg）：

```sh
npm run pv                                   # 全部 → pv/NN-歌名.mp4
npm run pv -- s023 s024                      # 指定歌曲
npm run pv -- s024 --from 28 --to 34 --out pv/test   # 測試片段
npm run pv:compress                          # 每支壓到 92 MB 以下（原檔留在 pv/hq/）
```

`tools/render-pv.mjs` 啟動 Vite、用無頭 Chrome 逐格呼叫 `window.PV.frame(t)`，把 JPEG 串流交給 ffmpeg（libx264 CRF 21、AAC 192k）並合併原曲。每格只依時間計算，可平行輸出（`--jobs`，預設 2）；已完成的影片會略過，某首崩潰時自動重試最多 3 次。設定在 `src/pv/`：`styles.js` 各曲配色與粒子、`timeline.js` 分鏡與字卡模式、`bg.js` 背景、`type.js` 字卡、`toon.js` 卡通著色。

渲染器依系統選用 GPU 後端：Windows 使用 Direct3D 11、macOS 使用 Metal、其他系統使用 Chrome 預設後端。

原有完整 MP4：[GitHub PV Release](https://github.com/goldshoot0720/MMD/releases/tag/pv-v1)。新增三個語言版本已公開於[英・日・粵 MP4 Release](https://github.com/goldshoot0720/MMD/releases/tag/pv-multilang-20261101)。三支皆使用各自語言的舞台字卡，規格為 1920×1080、30 fps、H.264／AAC；檔名為 `pv10-s102-en.mp4`（英文）、`pv11-s102-ja.mp4`（日文）、`pv12-s102-yue.mp4`（粵文）。

2026-11-02 的[五人新版 Release](https://github.com/goldshoot0720/MMD/releases/tag/pv-jackpot-paws-20261102) 僅重製此次變動的四個版本：

| 版本 | 完整 MP4 | 長度 |
| --- | --- | --- |
| 中文 | [pv09-s102-five-cast.mp4](https://github.com/goldshoot0720/MMD/releases/download/pv-jackpot-paws-20261102/pv09-s102-five-cast.mp4) | 約 2:07 |
| 英文 | [pv10-s102-en-five-cast.mp4](https://github.com/goldshoot0720/MMD/releases/download/pv-jackpot-paws-20261102/pv10-s102-en-five-cast.mp4) | 約 2:05 |
| 日文 | [pv11-s102-ja-five-cast.mp4](https://github.com/goldshoot0720/MMD/releases/download/pv-jackpot-paws-20261102/pv11-s102-ja-five-cast.mp4) | 約 2:08 |
| 粵文 | [pv12-s102-yue-five-cast.mp4](https://github.com/goldshoot0720/MMD/releases/download/pv-jackpot-paws-20261102/pv12-s102-yue-five-cast.mp4) | 約 2:16 |

四支均為完整原曲、1920×1080、30 fps、H.264／AAC 192 kbps；已驗證完整解碼、音畫長度與 Release 檔案 SHA-256。影片包含鋒兄 C 位、塗哥相鄰、咕咕嘎嘎與 GPT 娘，以及無 `.pet` 後綴的角色名稱。喵布布使用專屬招財貓手勢，雙掌抬到身前露出掌面，同時保留腳步與身體律動；此調整僅套用到本曲四個語言版本。

2026-11-03 的[四語無標點 Release](https://github.com/goldshoot0720/MMD/releases/tag/pv-no-punctuation-20261103) 重新輸出 9 首歌的中文、英文、日文、粵文，共 36 支。歌詞、歌名、章節、字卡與跑馬燈移除標點；原始歌詞、音檔與時間軸保留。每支皆為 1920×1080、30 fps、H.264／AAC，並已完整解碼。
