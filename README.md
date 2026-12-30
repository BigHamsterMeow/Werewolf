# 狼人殺

朋友坐在一起玩的狼人殺，一人一支手機。可以選真人上帝或 AI 上帝（照規則自動主持，不呼叫 Claude）。

- `index.html`：網頁。由 `app.part.js`、`build.parts.py` 用 `python3 build.py` 組成，請改這兩個檔案再重組。
- `engine.js`：規則引擎，網頁和伺服器共用。**改了以後要重新部署 Supabase 的 `ww` 函式。**
- `config.js`：Supabase 網址和公開金鑰。不可以放秘密金鑰。
- `server/schema.sql`：資料表與權限。`server/index.ts`：Edge Function `ww`，和 `engine.js` 一起部署，關閉 JWT 驗證（用每支手機自己的識別碼）。
- 每支手機的畫面由 `engine.js` 的 `view()` 算好才送出，身份保密只看這裡。

測試：`node tests/sim.mjs` 隨機打 6000 多局；`node tests/fake.mjs` 開本機假伺服器，再執行 `python3 tests/play.py` 用九支模擬手機玩整局。

`solo.html` 和 `index.html` 是同一套程式：沒有 `config.js` 的連線設定時，其他座位全部由 AI 補滿（用頁面的 Claude 功能），整局在自己的手機上跑。
