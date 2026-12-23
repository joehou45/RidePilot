# RidePilot｜台灣環島旅行模擬器
V1 RoadLab 全程擬真騎乘 · 大溪台 4 線南向

[**直接試玩 RidePilot**](https://joehou45.github.io/RidePilot/)

預設從康莊路 3.028 km 試騎。點綠色「巡航前進」啟程，點橘色「停止」立即停車。原先 3.540 km 的自動畫風切換已移除。從瑞安路二段到環湖路口全長 5.772 km 都能使用擬真場景。

**手機操作**
* 「全程起點」從 0 km 出發，有全程存檔時可接續。「試騎起點」重回 3.028 km。兩者各自存檔，移動前可在「暫停」或「旅程」存檔。
* 「原版／擬真」只換畫風。「儀表」展開地圖、高程、油量及完整操控，可用「巡航」「煞車」「停靠」。點「簡」或「收合」恢復簡潔介面。點「下雨／放晴」或天氣圖示切換晴雨。
* 「暫停」或「旅程」可切換第一人稱和車後追尾，也能單獨隱藏第一人稱車把。按全程起點、重跑或讀檔時沿用目前畫風和視角。鍵盤 V 切換畫風，H 切換儀表，B 切換車把，C 切換巡航。

**騎乘與交通**　第一人稱視點高於模擬路面約 1.39 公尺，俯仰跟隨附近 10 公尺路段的坡度。車把和儀表為自製模型，後照鏡僅作視覺參考。汽車、機車靠右分向行駛，依道路切線及坡度定位。為避免手動橫移碰撞，南向車輛跨兩條車道保守跟車，相對玩家保留至少約 7 公尺的沿線中心距離。路旁行人只在模擬停靠區活動。無即時車況、路口讓行、超車或完整交通 AI。

**視覺與資料**　南向路線和高程剖面沿用原版。柏油顆粒、補修痕跡、標線磨損、護欄、植栽與光影為自製程序化效果。對向車道寬度及間距為估算，樹影採固定投影，雨天反射以車下路面近似。部分視角可見平面植栽和反射偏差。載入時會建立材質，實際效能依裝置而異。

## 離線試玩
下載 [單檔版](https://raw.githubusercontent.com/joehou45/RidePilot/main/docs/index.html) 後，用支援 WebGL 的桌面瀏覽器打開。無外部程式、免 API 金鑰或付費，不需要上網。手機需用可執行本機 HTML 的瀏覽器開啟，部分檔案預覽器不會執行腳本。
1. 選「全程起點」從瑞安路出發，點「巡航」或按 C 啟程，再點「停靠」或按 E 前往便利商店，補水後按「回到車上」。原地再次停靠會重開當前據點，先巡航再停靠會前往下一站。
2. W 加速、S 或空白鍵煞車、A/D 左右微調。支援方向鍵和觸控。轉向沿固定南向路線輔助，不可轉入支路。按天氣切換晴雨。按小地圖查看全線。
3. 在加油站加油，在模擬營地睡 8 小時。旅程選單可換視角、開啟觀光模式、查看日誌、手動存檔或讀檔。抵達及補給後會更新目前所選的試騎或全程存檔。存檔依賴同一瀏覽器和檔案位置，無痕模式、變更位置或清除瀏覽器資料可能遺失進度。遊戲時間與消耗率已加速。
4. 寫實模式下雨會縮短視距，降低抓地力。晴雨兩種玩法均會受路況影響。數值為遊戲單位，非車輛性能參考。

## 本次驗收界線
5.772 公里單向機車模擬，未進水庫園區。由瑞安路二段經康莊路三、五段至環湖路口。建議以普通重型機車作為後續查核對象。本次僅核對圖資，待查主管機關公告、號誌、施工、禁行、停靠與實際出入口。不得當作道路通行證明或導航。桃園觀光導覽網的環湖路線說明僅供區域背景 https://travel.tycg.gov.tw/zh-tw/travel/cycling-tours/route6 。
* 已核對 5 條 southbound way 首尾節點、台 4 線編號及單行方向。快照中未見這些 way 的明確 access、motor_vehicle、motorcycle 或 vehicle 欄位，未檢出以其為成員的 restriction 關係，也未檢出路線節點的 barrier。這不表示允許通行。交會點可由 osm.json 的 nodes 與 junctions 回查，包括內柵路一段 325705312、安和路 256084749、福山一路 2811004667 和環湖路 349086927。
* 模擬停靠中心按 POI 投影至南向路線。便利商店 node 4078500887 約在 266 m，側距 23 m。加油站 way 405692376 約在 441 m，側距 17 m。地圖顯示測試停靠位置。服務、貨物和營業狀態均為模擬，沒有真實交易。營地為虛構。
* 車道寬度、標線、燈桿、樹、建築高度與立面是示意。只繪製已擷取的 41 個 OSM 建築輪廓及兩處補給設施的示意體塊，支路為背景，可能有遮擋、交疊或高差。沒有逐棟實地驗證。未實作完整交通號誌、玩家步行、自行車、自由轉彎或環島串流。
* 以 Chromium 軟體 WebGL 測試 1280×760、390×844。test.py 透過固定時間步進驗證停靠、飲水、加油、存取、過夜、抵達、雨天制動與觀光模式。test_ride.py 使用 WebKit 模擬 iPhone 13，實際點按後連續巡航越過 3.540 km，檢查畫風、路面載入及視角，另檢查橫向觸控。手機版以瀏覽器模擬觸控，尚未量測實機或連續 10 分鐘幀率與記憶體。正式 V1 仍須逐項驗收。

## 來源與顯名
© OpenStreetMap contributors · https://www.openstreetmap.org/copyright
osm.json 依 ODbL 1.0 提供 https://opendatacommons.org/licenses/odbl/1-0/ 。專案包包含可讀取的裁切資料與重建程式，保留物件 ID。Geofabrik Taiwan，檔名日期 2026-12-21，取得日 2026-12-23（台灣）。
https://download.geofabrik.de/asia/taiwan/taiwan-261221.osm.pbf
tw.osm.pbf SHA-256 8300829f4668c08b91bf0bf0f663689c68f3dacfb4d5dc6a4221ed0b931e2244
未用線上瓦片或 Google 地圖產品。[下載 OSM 衍生資料](https://raw.githubusercontent.com/joehou45/RidePilot/main/osm.json)。Three.js 授權僅適用於該程式庫。

內政部地政司 2026 年版全臺灣20公尺網格數值地形模型DTM資料
此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。
政府資料開放授權條款第 1 版 https://data.gov.tw/license
來源 https://data.gov.tw/dataset/178729 ，取得日 2026-12-23（台灣）。政府資料集索引 CSV 中「分幅_桃園市20MDEM(2026)」為 tao.zip，schema_hdr 為 hdr.zip。tao.zip SHA-256 3eb55582fa56bd11606a1481f63ef6ad55a64136cbdd4208e900edbe3233eaa9
資料集標題為 DTM、頁面下載標籤為 DSM，實際索引與檔名為 DEM。HDR 含光達、地面高度、平面及高程基準，並未明寫裸地分類。此版暫以官方 DEM 展示地貌，正式匯入前需向提供者確認分類。12 幅原始資料 2021 年，製作於 2022 年，圖號與日期見 dem.json tiles。
坐標以 EPSG:3826 轉換近似 TWD97[2020]，忽略基準實現歷元差異。x=E−278400，z=2750800−N，y 為 TWVD2001 公尺。20 m 格網裁切無缺值，顯示用地形取到 0.1 m，路線高程以原網格雙線性插值、約 4 m 重採樣與 20 m 標準差高斯平滑，橋段 544–568 m 用前後路面估算。沿線地網下調避免穿模，不能代替路面測量。
Three.js 0.160.0，MIT 詳見 THREE-LICENSE.txt。https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js

## 開發
編輯 game.js、traffic.js、study.js 與 index.html，執行 python pack.py 會以隨附的 osm.json、dem.json、three.js 和 THREE-LICENSE.txt 重建 data.js、RidePilot.html 與 docs/index.html。無須安裝 npm。
若要從原圖資重建，先依上述來源取得 tw.osm.pbf、tao.zip 並核對校驗碼。建議 Python 3.12 虛擬環境，安裝 requirements.txt，再依序執行 python extract.py、python build.py、python pack.py。若歷史快照不再提供，請保留隨附的裁切結果。換用新快照時必須重查路段、節點 ID 與通行條件。
測試時以環境變數 CHROME 指定本機 Chromium 的完整執行檔路徑，再執行 python test.py、python smoke.py 與 python test_controls.py。另執行 playwright install webkit 及 python test_ride.py 可檢查手機巡航。test_controls.py 和 test_ride.py 可設定 RIDEPILOT_URL 驗證部署內容與本機建置相同。測試使用全新瀏覽器內容，不會修改玩家存檔。
