/* ============================================================
   ШТАБ · Консоль управления VIVO
   Меню быстрых команд + терминал + журнал.
   ============================================================ */

/* ---------- МЕНЮ БЫСТРЫХ КОМАНД ---------- */
const COMMANDS = [
  {
    group: "🚀 Установка и запуск",
    items: [
      { label: "Установить защиту", cmd: "bash defense.sh install", desc: "поставить firewall + IDS + монитор" },
      { label: "Запустить защиту",  cmd: "bash defense.sh start",   desc: "поднять все сервисы" },
      { label: "Статус защиты",     cmd: "bash defense.sh status",  desc: "что запущено, что упало" },
      { label: "Остановить защиту", cmd: "bash defense.sh stop",    desc: "снять все сервисы" },
    ]
  },
  {
    group: "🛡 Firewall",
    items: [
      { label: "Показать правила",  cmd: "bash firewall.sh list",   desc: "текущие правила nftables/iptables" },
      { label: "Применить правила", cmd: "bash firewall.sh apply",  desc: "default-deny + rate-limit" },
      { label: "Забанить IP",       cmd: "bash firewall.sh ban 1.2.3.4", desc: "замени 1.2.3.4 на нужный" },
      { label: "Разбанить IP",      cmd: "bash firewall.sh unban 1.2.3.4", desc: "снять бан с IP" },
      { label: "Сбросить всё",      cmd: "bash firewall.sh flush",  desc: "⚠ очистить все правила" },
    ]
  },
  {
    group: "🔍 IDS / Атаки",
    items: [
      { label: "Хвост IDS-лога",    cmd: "tail -n 50 ids.log",      desc: "последние 50 строк обнаружений" },
      { label: "Живой мониторинг",  cmd: "tail -f ids.log",         desc: "следить в реальном времени" },
      { label: "Список банов",      cmd: "cat banned_ips.txt",      desc: "все забаненные адреса" },
      { label: "Счётчик атак",      cmd: "grep -c ALERT ids.log",   desc: "сколько срабатываний всего" },
    ]
  },
  {
    group: "📊 Мониторинг",
    items: [
      { label: "Порты и сервисы",   cmd: "bash monitor.sh",         desc: "проверка 8000/8001/8443" },
      { label: "Открытые порты",    cmd: "ss -tulpn",               desc: "что слушает сейчас" },
      { label: "Процессы",          cmd: "ps aux | grep -E 'deno|caddy|ids'", desc: "живы ли сервисы" },
      { label: "Диск",              cmd: "df -h",                   desc: "место на диске" },
      { label: "Память",            cmd: "free -h",                 desc: "использование RAM" },
    ]
  },
  {
    group: "📜 Логи",
    items: [
      { label: "Лог Caddy",         cmd: "tail -n 50 caddy.log",    desc: "веб-запросы" },
      { label: "Лог Штаба",         cmd: "tail -n 50 shtab.log",    desc: "события сервера" },
      { label: "Лог авторизации",   cmd: "tail -n 50 /var/log/auth.log", desc: "SSH-входы" },
      { label: "Ошибки за сутки",   cmd: "grep -i error caddy.log | tail -n 30", desc: "только ошибки" },
    ]
  },
  {
    group: "🔒 Аудит безопасности",
    items: [
      { label: "Проверка харденинга", cmd: "bash harden.sh check",  desc: "аудит прав и настроек" },
      { label: "Применить харденинг", cmd: "bash harden.sh apply",  desc: "закрыть дыры" },
      { label: "Права на .env",       cmd: "ls -la .env",           desc: "должно быть 600" },
      { label: "Проверка SSH",        cmd: "grep -E 'PermitRootLogin|MaxAuthTries' /etc/ssh/sshd_config", desc: "настройки SSH" },
    ]
  }
];

/* ---------- DOM ---------- */
const menuEl   = document.getElementById("cmdMenu");
const termEl   = document.getElementById("terminal");
const logEl    = document.getElementById("log");
const formEl   = document.getElementById("cmdForm");
const inputEl  = document.getElementById("cmdInput");
const searchEl = document.getElementById("cmdSearch");

/* ---------- РЕНДЕР МЕНЮ ---------- */
function renderMenu(filter = "") {
  const f = filter.trim().toLowerCase();
  menuEl.innerHTML = "";
  COMMANDS.forEach(g => {
    const items = g.items.filter(it =>
      !f || it.label.toLowerCase().includes(f) ||
      it.cmd.toLowerCase().includes(f) ||
      (it.desc || "").toLowerCase().includes(f)
    );
    if (!items.length) return;
    const wrap = document.createElement("div");
    wrap.className = "group";
    wrap.innerHTML = `<div class="group-title">${g.group}</div>`;
    items.forEach(it => {
      const b = document.createElement("button");
      b.className = "cmd-btn";
      b.innerHTML = `${it.label}<span class="desc">${it.desc || ""}</span><code>${it.cmd}</code>`;
      b.onclick = () => runCommand(it.cmd);
      wrap.appendChild(b);
    });
    menuEl.appendChild(wrap);
  });
}

/* ---------- ТЕРМИНАЛ ---------- */
function addLine(text, cls = "out") {
  const d = document.createElement("div");
  d.className = "line " + cls;
  d.textContent = text;
  termEl.appendChild(d);
  termEl.scrollTop = termEl.scrollHeight;
}

function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}
function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text; document.body.appendChild(ta);
  ta.select(); try { document.execCommand("copy"); } catch (e) {}
  document.body.removeChild(ta);
}

function runCommand(cmd) {
  addLine(cmd, "cmd");
  copyToClipboard(cmd);
  addLine("↳ скопировано в буфер. Вставь в SSH-сессию VIVO.", "sys");
  addToLog(cmd);
  inputEl.value = "";
}

/* ---------- ЖУРНАЛ ---------- */
function addToLog(cmd, output = "") {
  const entry = document.createElement("div");
  entry.className = "entry";
  const t = new Date().toLocaleTimeString("ru-RU");
  entry.innerHTML =
    `<div class="t">${t}</div>` +
    `<div class="c">$ ${escapeHtml(cmd)}</div>` +
    (output ? `<div class="o">${escapeHtml(output)}</div>` : "");
  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- СОБЫТИЯ ---------- */
formEl.addEventListener("submit", e => {
  e.preventDefault();
  const v = inputEl.value.trim();
  if (v) runCommand(v);
});

searchEl.addEventListener("input", () => renderMenu(searchEl.value));

document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById("tab-" + tab.dataset.tab).classList.add("active");
    fitScreen();
  };
});

document.getElementById("btnClear").onclick = () => {
  termEl.innerHTML = '<div class="line sys">Консоль очищена.</div>';
};
document.getElementById("btnClearLog").onclick = () => { logEl.innerHTML = ""; };

document.getElementById("btnPasteOut").onclick = () => {
  const out = prompt("Вставь сюда вывод команды с VIVO:");
  if (out) {
    const last = logEl.lastElementChild;
    if (last && !last.querySelector(".o")) {
      const o = document.createElement("div");
      o.className = "o"; o.textContent = out;
      last.appendChild(o);
    } else {
      addToLog("(ручной ввод)", out);
    }
  }
};

document.getElementById("btnExport").onclick = () => {
  const lines = [];
  logEl.querySelectorAll(".entry").forEach(e => {
    lines.push(e.querySelector(".t")?.textContent || "");
    lines.push(e.querySelector(".c")?.textContent || "");
    const o = e.querySelector(".o");
    if (o) lines.push(o.textContent);
    lines.push("");
  });
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "shtab_console_log.txt";
  a.click();
};

/* ---------- АВТОПОДСТРОЙКА ПОД ЭКРАН ---------- */
function fitScreen(){
  const vv = window.visualViewport;
  const h = Math.round((vv && vv.height) || window.innerHeight);
  document.documentElement.style.setProperty("--app-h", h + "px");
  if (termEl) termEl.scrollTop = termEl.scrollHeight;
  if (logEl)  logEl.scrollTop  = logEl.scrollHeight;
}
window.addEventListener("resize", fitScreen);
window.addEventListener("orientationchange", () => setTimeout(fitScreen, 150));
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", fitScreen);
  window.visualViewport.addEventListener("scroll", fitScreen);
}

/* ---------- СТАРТ ---------- */
renderMenu();
fitScreen();
