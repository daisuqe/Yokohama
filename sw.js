// オフライン対応のサービスワーカー(ヘルプの「オフラインモード」スイッチをオンにしたときだけ登録される)。
//  - 最初に開いたときに、ゲームに必要なファイルを保存する。
//  - 読み込みは「ネットワーク優先」: オンラインのときは毎回最新版を取りに行き、取れたら保存し直す。オフラインのときだけ、保存した版を返す。
//  - ?v=1 などの付いたURLでも、同じファイルとして扱う(保存・検索は、?より前のアドレスだけで行う)。
//  - 別のサーバー(ランキングなど)への通信は、ここでは扱わない(そのまま通る)。
//  - スイッチをオフにされたら(ページが 'off' を送り、目印の保存領域 FLAG を作る)、保存も、オフライン用の返事もしない。登録が残っても、ただ通すだけになる。
const CACHE = 'yokohama-offline-v1';
const FLAG = 'yokohama-flag-off';
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "favicon-16.png",
  "favicon-32.png",
  "favicon-48.png",
  "apple-touch-icon.png",
  "Icons/construction.png",
  "Icons/construction_back.png",
  "Icons/construction_front.png",
  "Icons/house01.png",
  "Icons/house02.png",
  "Icons/house03.png",
  "Icons/house04.png",
  "Icons/house05.png",
  "Icons/house06.png",
  "Icons/house07.png",
  "Icons/house08.png",
  "Icons/house09.png",
  "Icons/house10.png",
  "Icons/house11.png",
  "Icons/house12.png",
  "Icons/house13.png",
  "Icons/road_ES.png",
  "Icons/road_ESW.png",
  "Icons/road_EW.png",
  "Icons/road_NE.png",
  "Icons/road_NES.png",
  "Icons/road_NESW.png",
  "Icons/road_NEW.png",
  "Icons/road_NS.png",
  "Icons/road_NSW.png",
  "Icons/road_NW.png",
  "Icons/road_SW.png",
  "Icons/shop01.png",
  "Icons/shop02.png",
  "Icons/shop03.png",
  "Icons/shop04.png",
  "Icons/shop05.png",
  "Icons/shop06.png",
  "Icons/shop07.png",
  "Icons/shop08.png",
  "Icons/shop09.png",
  "Icons/shop10.png",
  "Icons/shop11.png",
  "Icons/shop12.png",
  "Icons/shop13.png",
  "Icons/tree01.png",
  "Icons/tree02.png",
  "Icons/tree03.png",
  "Icons/tree04.png",
  "Icons/tree05.png",
  "Icons/tree06.png",
  "Icons/tree07.png",
  "Icons/tree08.png",
  "Icons/tree09.png",
  "Icons/tree10.png",
  "Icons/tree11.png",
  "Icons/tree12.png",
  "Icons/tree13.png"
];

const keyOf = url => { const u = new URL(url, self.location); return u.origin + u.pathname; };
const indexKey = keyOf('./');
let off = false;
const flagReady = caches.has(FLAG).then(v => { off = v; }).catch(() => {});     // 起動し直されても、オフの目印を覚えている

const precache = () => caches.open(CACHE).then(c => Promise.all(FILES.map(f =>
  fetch(f, { cache: 'reload' }).then(r => { if (r.ok) return c.put(keyOf(f), r); }).catch(() => {}))));   // 1つ取れなくても、全体は止めない

self.addEventListener('install', e => { e.waitUntil(flagReady.then(() => off || precache())); self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('yokohama-offline-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  if (e.data === 'off') {
    off = true;
    e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('yokohama-offline-')).map(k => caches.delete(k))))
      .then(() => self.registration.unregister()).catch(() => {}));            // 自分でも登録を消す
  } else if (e.data === 'on') {
    off = false;
    e.waitUntil(precache());
  }
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;             // 外のサーバーは、扱わない
  const key = keyOf(req.url);
  e.respondWith(flagReady.then(() =>
    fetch(req.url, { cache: 'no-cache' }).then(res => {          // まずネットワーク(毎回、最新版を確認)
      if (!off && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return res;
    }).catch(() => off ? Response.error() : caches.match(key).then(hit => hit || (req.mode === 'navigate' ? caches.match(indexKey).then(r => r || caches.match(keyOf('index.html'))) : undefined)
      ).then(r => r || Response.error()))
  ));
});
