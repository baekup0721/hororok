const $ = (id) => document.getElementById(id);
const pick = $("pick");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const KEY = "baekhororok.week"; // { "2026-12-30": "영상ID", ... }
const SITE = "https://baekup0721.github.io/hororok/"; // 공유할 때 붙는 주소
const DAYS = 8; // 오늘 포함
const COLORS = ["#F2CB61", "#8FB7C9", "#E0705A"]; // 캡슐 색: 노랑, 파랑, 빨강

const imageOf = (menu) => `images/${menu.id}.webp`;
const videoOf = (menu) => `https://www.youtube.com/shorts/${menu.id}`;
const foodOf = (menu) => menu.food ?? menu.name;
const byId = (id) => MENUS.find((menu) => menu.id === id);

let current = null; // 지금 화면에 나온 메뉴
let busy = false;
let editing = false; // 최근 일주일에서 지울 음식을 고르는 중
let seen = new Set(); // 고르지 않고 넘긴 음식. 바로 또 나오지 않게 함

/* 날짜와 저장 */

function dayAgo(n) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
}

function keyOf(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const dot = (date) => `${date.getMonth() + 1}.${date.getDate()}`;

let memory = {}; // 브라우저가 저장을 막았을 때 대신 씀

// 오늘 메뉴를 정하면 지난주 같은 요일(마지막 칸)은 지움
const trim = (week) => (week[0].menu ? week.slice(0, DAYS - 1) : week);

// 최근 8일만 남김. [오늘, 어제, ...] 순서
function readWeek() {
  let saved = memory;
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? memory; } catch {}
  return trim(Array.from({ length: DAYS }, (_, n) => {
    const date = dayAgo(n);
    const key = keyOf(date);
    return { date, key, menu: byId(saved[key]) ?? null, when: n ? dot(date) : "오늘" };
  }));
}

function save(week) {
  memory = Object.fromEntries(trim(week).filter((day) => day.menu).map((day) => [day.key, day.menu.id]));
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch {}
}

function saveToday(menu) {
  const week = readWeek();
  week[0].menu = menu;
  save(week);
}

const picked = () => readWeek().filter((day) => day.menu);
const eatenOn = (menu) => picked().find((day) => foodOf(day.menu) === foodOf(menu));

// 오늘 메뉴를 정했으면 지우기 전에는 다시 뽑을 수 없음
const locked = () => Boolean(readWeek()[0].menu);

/* 뽑기 */

function draw() {
  const blocked = new Set(picked().map((day) => foodOf(day.menu)));
  if (current) blocked.add(foodOf(current));
  const left = MENUS.filter((menu) => !blocked.has(foodOf(menu)));
  let pool = left.filter((menu) => !seen.has(foodOf(menu)));
  if (!pool.length) {
    seen = new Set();
    pool = left;
  }
  const menu = pool[Math.floor(Math.random() * pool.length)];
  seen.add(foodOf(menu));
  return menu;
}

/* 화면 */

function setInfo(date, name, quote, menu) {
  $("date").textContent = date;
  $("name").textContent = name;
  $("quote").textContent = quote;
  $("video").parentElement.hidden = !menu;
  if (menu) $("video").href = videoOf(menu);
}

function shareOf(menu) {
  const text = `오늘 메뉴는 ${menu.name}!\n“${menu.quote}”\n▶ ${videoOf(menu)}\n\n#백호 #BAEKHO #컴백호 #점메추`;
  return `https://x.com/intent/post?${new URLSearchParams({ text, url: SITE })}`;
}

function setButtons(state) {
  const done = locked();
  const eaten = state === "open" && eatenOn(current);
  $("eat").hidden = state !== "open" || done;
  $("eat").disabled = Boolean(eaten);
  $("eat").textContent = eaten ? `${eaten.when}에 고른 음식이에요` : "이걸로 먹을래!";
  $("go").hidden = state === "saved";
  $("go").textContent = state !== "open" ? "호로록!" : done ? "오늘 고른 메뉴 보기" : "한 번 더!";
  $("skip").hidden = state !== "open" || done;
  $("share").hidden = state !== "saved";
  if (state === "saved") $("share").href = shareOf(current);
}

function setPhoto(menu) {
  $("photo").hidden = !menu;
  if (!menu) return;
  $("photo").src = imageOf(menu);
  $("photo").alt = menu.name;
}

function ready() {
  const today = dayAgo(0);
  current = null;
  pick.dataset.state = "ready";
  setPhoto(null);
  setInfo(`${today.getMonth() + 1}월 ${today.getDate()}일`, "오늘 메뉴를 뽑아보세요", `백호가 추천한 ${MENUS.length}가지 메뉴`);
  setButtons("ready");
  mark();
}

function show(menu) {
  const state = readWeek()[0].menu === menu ? "saved" : "open";
  current = menu;
  pick.dataset.state = state;
  setPhoto(menu);
  setInfo(state === "saved" ? "오늘 메뉴로 정했어요" : `${menu.date.replaceAll("-", ".")} 컴백호`, menu.name, `“${menu.quote}”`, menu);
  setButtons(state);
  mark();
}

async function roll() {
  if (busy || locked()) return;
  busy = true;
  $("go").setAttribute("aria-disabled", "true");
  const menu = draw();
  const image = new Image();
  image.src = imageOf(menu);

  if (!calm.matches) {
    setPhoto(null);
    setInfo("", "호로로로록…", "");
    setButtons("turn");
    $("capsule").style.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    pick.dataset.state = "turn";
    await wait(800);
    pick.dataset.state = "drop";
    await Promise.all([wait(700), Promise.race([image.decode().catch(() => {}), wait(3000)])]);
    setPhoto(menu);
    pick.dataset.state = "crack";
    await wait(400);
  }

  show(menu);
  $("live").textContent = `${menu.name}. 이 메뉴로 정하거나 한 번 더 뽑을 수 있어요.`;
  $("go").removeAttribute("aria-disabled");
  busy = false;
}

function choose() {
  if (busy || !current || eatenOn(current) || locked()) return;
  saveToday(current);
  seen = new Set();
  drawShelf();
  show(current);
  $("name").focus({ preventScroll: true }); // 누른 버튼이 사라지므로 메뉴 이름으로 옮김
  $("live").textContent = `오늘 메뉴로 ${current.name} 저장했어요.`;
}

const toPick = () => pick.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });

function open(menu) {
  if (busy) return;
  show(menu);
  toPick();
}

// 최근 일주일에서 지움. 오늘 메뉴를 지우면 다시 뽑을 수 있음
function remove(key) {
  if (busy) return;
  const week = readWeek();
  const day = week.find((one) => one.key === key);
  if (!day?.menu) return drawShelf();
  const { menu, when } = day;
  day.menu = null;
  save(week);
  if (when === "오늘") {
    seen.add(foodOf(menu)); // 방금 지운 음식이 바로 또 나오지 않게 함
    start();
  } else {
    drawShelf();
    if (pick.dataset.state === "open") show(current);
    else mark();
  }
  $("live").textContent = `${when} ${menu.name} 지웠어요.`;
  if (editing) $("edit").focus({ preventScroll: true });
}

// 지난 날은 고른 음식이 있는 날만 보여줌
function drawShelf() {
  const any = picked().length > 0;
  editing &&= any;
  $("edit").hidden = !any;
  $("edit").textContent = editing ? "완료" : "편집";
  $("edit").setAttribute("aria-pressed", String(editing));
  $("shelf").replaceChildren(...readWeek().filter((day, n) => !n || day.menu).map(({ date, key, menu, when }) => {
    const today = when === "오늘";
    const li = document.createElement("li");
    const slot = document.createElement(menu && !editing ? "a" : "button");
    const ball = document.createElement("span");
    const label = document.createElement("small");
    slot.className = `slot${today ? " today" : ""}${menu ? "" : " empty"}`;
    ball.className = "ball";
    label.textContent = today ? when : `${when} ${"일월화수목금토"[date.getDay()]}`;
    slot.append(ball, label, menu?.name ?? "뽑기");
    if (menu) {
      const img = document.createElement("img");
      img.src = imageOf(menu);
      img.alt = "";
      ball.append(img);
    }
    if (menu && editing) {
      slot.type = "button";
      slot.classList.add("remove");
      slot.setAttribute("aria-label", `${label.textContent}, ${menu.name} 지우기`);
      slot.addEventListener("click", () => remove(key));
    } else if (menu) {
      slot.href = videoOf(menu);
      slot.target = "_blank";
      slot.rel = "noopener";
      slot.title = `${menu.name} 영상 보기`;
      slot.setAttribute("aria-label", `${label.textContent}, ${menu.name} 영상 보기 (새 창)`);
    } else {
      slot.type = "button";
      slot.setAttribute("aria-label", "오늘 메뉴 뽑기");
      slot.addEventListener("click", () => {
        if (busy) return;
        ready();
        toPick();
      });
    }
    li.append(slot);
    return li;
  }));
}

// 전체 메뉴에 지금 보는 음식과 최근에 고른 음식을 표시
function mark() {
  document.querySelectorAll(".item").forEach((el) => {
    const menu = byId(el.dataset.id);
    const eaten = eatenOn(menu);
    el.setAttribute("aria-current", String(menu === current));
    el.querySelector(".ate").textContent = eaten ? `${eaten.when} 고른 음식` : "";
    el.querySelector(".ate").hidden = !eaten;
  });
}

function start() {
  const today = readWeek()[0].menu;
  drawShelf();
  if (today) show(today);
  else ready();
}

// 사이트 데이터 차단 등으로 저장이 안 되면 안내를 바꿈
function canSave() {
  try {
    localStorage.setItem(`${KEY}.test`, "1");
    localStorage.removeItem(`${KEY}.test`);
    return true;
  } catch {
    return false;
  }
}
if (!canSave()) $("keep").textContent = "지금은 브라우저가 저장을 막고 있어서, 새로고침하거나 창을 닫으면 기록이 사라져요.";

$("count").textContent = MENUS.length;
$("grid").append(...MENUS.map((menu) => {
  const li = document.createElement("li");
  const button = document.createElement("button");
  const img = document.createElement("img");
  const name = document.createElement("span");
  const ate = document.createElement("span");
  button.type = "button";
  button.className = "item";
  button.dataset.id = menu.id;
  img.src = imageOf(menu);
  img.alt = "";
  img.loading = "lazy";
  img.width = 800;
  img.height = 640;
  name.textContent = menu.name;
  ate.className = "ate";
  button.append(img, name, ate);
  button.addEventListener("click", () => open(menu));
  li.append(button);
  return li;
}));

$("go").addEventListener("click", () => {
  if (locked()) start(); // 다른 메뉴를 보다가 오늘 메뉴로 돌아감
  else roll();
});
$("edit").addEventListener("click", () => {
  editing = !editing;
  drawShelf();
});
$("eat").addEventListener("click", choose);
$("skip").addEventListener("click", () => {
  start(); // 고르지 않고 처음 화면으로
  $("name").focus({ preventScroll: true });
});
$("share").addEventListener("click", (event) => {
  if (event.detail > 1) event.preventDefault(); // 정하기를 두 번 눌렀을 때 그 자리에 나온 공유가 열리지 않게 함
});
$("stage").addEventListener("click", () => {
  if (pick.dataset.state === "ready") roll();
});

// 켜 둔 채로 날짜가 바뀌면 오늘 칸을 새로 만듦
let day = keyOf(dayAgo(0));
document.addEventListener("visibilitychange", () => {
  if (document.hidden || busy || day === keyOf(dayAgo(0))) return;
  day = keyOf(dayAgo(0));
  start();
});

start();
