const $ = (s) => document.querySelector(s);
const chat = $("#chat"), messagesEl = $("#messages"), welcome = $("#welcome");
const input = $("#input"), send = $("#send"), historyEl = $("#history");
let messages = [];
let chats = JSON.parse(localStorage.getItem("nexai_chats") || "[]");

function saveChat() {
  if (!messages.length) return;
  const title = (messages.find(m => m.role === "user")?.content || "گفت‌وگوی جدید").slice(0, 34);
  const item = { id: Date.now(), title, messages };
  chats = [item, ...chats.filter(c => c.id !== activeId)].slice(0, 20);
  activeId = item.id;
  localStorage.setItem("nexai_chats", JSON.stringify(chats));
  renderHistory();
}
let activeId = null;

function renderHistory() {
  historyEl.innerHTML = "";
  chats.forEach(c => {
    const b = document.createElement("button");
    b.textContent = "◌  " + c.title;
    b.onclick = () => { activeId = c.id; messages = [...c.messages]; renderMessages(); };
    historyEl.appendChild(b);
  });
}
function addMessage(role, content, className="") {
  const row = document.createElement("div");
  row.className = `message ${role} ${className}`;
  const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = role === "user" ? "ش" : "N";
  const bubble = document.createElement("div"); bubble.className = "bubble"; bubble.textContent = content;
  row.append(avatar, bubble); messagesEl.appendChild(row); chat.scrollTop = chat.scrollHeight;
  return bubble;
}
function renderMessages() {
  messagesEl.innerHTML = "";
  welcome.classList.toggle("hidden", messages.length > 0);
  messages.forEach(m => addMessage(m.role, m.content));
  chat.scrollTop = chat.scrollHeight;
}
async function checkHealth() {
  const dot = document.querySelector(".status-dot"), label = $("#statusText");
  try {
    const r = await fetch("/api/health");
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error();
    dot.classList.add("ok");
    label.textContent = d.configured ? "سرور متصل است" : "سرور آماده؛ کلید API تنظیم نشده";
  } catch { label.textContent = "سرور در دسترس نیست"; }
}
async function sendMessage(text) {
  const value = text.trim();
  if (!value || send.disabled) return;
  welcome.classList.add("hidden");
  messages.push({ role: "user", content: value });
  addMessage("user", value);
  input.value = ""; input.style.height = "auto";
  send.disabled = true;
  const typing = addMessage("assistant", "در حال فکر کردن…", "typing");
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages })
    });
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); }
    catch { throw new Error("پاسخ سرور JSON نیست. آدرس API یا تنظیمات هاست را بررسی کنید."); }
    if (!response.ok) throw new Error(data.error || `خطای سرور: ${response.status}`);
    if (!data.answer) throw new Error("پاسخ معتبری از هوش مصنوعی دریافت نشد.");
    typing.textContent = data.answer;
    typing.parentElement.classList.remove("typing");
    messages.push({ role: "assistant", content: data.answer });
    saveChat();
  } catch (e) {
    typing.textContent = "خطا: " + e.message;
    typing.parentElement.classList.remove("typing");
  } finally { send.disabled = false; input.focus(); chat.scrollTop = chat.scrollHeight; }
}
$("#form").addEventListener("submit", e => { e.preventDefault(); sendMessage(input.value); });
input.addEventListener("input", () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 180) + "px"; });
input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#form").requestSubmit(); } });
$("#newChat").onclick = () => { messages = []; activeId = null; renderMessages(); document.querySelector(".sidebar").classList.remove("open"); };
$("#clearBtn").onclick = () => { messages = []; activeId = null; renderMessages(); };
$("#menuBtn").onclick = () => document.querySelector(".sidebar").classList.toggle("open");
document.querySelectorAll("[data-prompt]").forEach(b => b.onclick = () => sendMessage(b.dataset.prompt));
renderHistory(); renderMessages(); checkHealth();
