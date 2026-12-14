import { SOURCES } from "./sources.js";
import { PANEL_PARTS } from "./panelParts.js";
import { ControlPanel } from "./panel.js";
import { load, isDone } from "./progress.js";
import { renderCheckpoint } from "./checkpoint.js";

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
load();

// ---------- sections / nav ----------
const SECTIONS = [
  { id: "home", name: "Home", stage: 1, built: true, blurb: "PLCs, control panels and what an industrial network is" },
  { id: "basics", name: "PLC Basics", stage: 2, blurb: "Scan cycle, I/O, ladder, timers, counters, IEC 61131-3 languages",
    topics: ["Animated scan cycle", "Inputs & outputs", "Ladder logic", "Timers", "Counters", "Latches", "Function blocks", "Structured text", "IEC 61131-3 languages"] },
  { id: "ladder", name: "Ladder Simulator", stage: 3, blurb: "Build rungs, toggle inputs, watch them energize",
    topics: ["Place contacts and coils", "Toggle inputs", "Live power flow", "Start/stop motor", "Tank fill", "Traffic light with timers"] },
  { id: "net", name: "Networking", stage: 4, blurb: "OSI, IPv4, subnets, ARP, DHCP, DNS, NAT, VLANs",
    topics: ["OSI and TCP/IP", "MAC vs IP", "IPv4 and CIDR", "Gateways", "ARP, DHCP, DNS, NAT", "Switching vs routing", "VLANs", "Subnet calculator", "Subnetting drill"] },
  { id: "protocols", name: "Industrial Protocols", stage: 5, blurb: "Modbus, EtherNet/IP, Profinet, BACnet/IP, field by field",
    topics: ["Modbus RTU & TCP", "Register maps", "EtherNet/IP", "Profinet", "BACnet/IP", "Packet anatomy"] },
  { id: "builder", name: "Network Builder", stage: 6, blurb: "Drag devices, assign IPs and VLANs, test reachability",
    topics: ["Drag and drop devices", "IP, mask, gateway, VLAN", "Can A reach B?", "Why or why not"] },
  { id: "ot", name: "OT Network Design", stage: 7, blurb: "Purdue model, IT vs OT, DMZs, ISA/IEC 62443",
    topics: ["Purdue model", "IT vs OT", "Segmentation", "Firewalls and DMZs", "ISA/IEC 62443 basics"] },
  { id: "quiz", name: "Quiz", stage: 8, blurb: "Spaced repetition across every section",
    topics: ["Question bank", "Spaced repetition", "Progress tracker"] },
  { id: "sources", name: "Sources", stage: 9, built: true, blurb: "Every source used on the site" }
];
const LEARN = SECTIONS.filter(s => s.id !== "sources");

function buildNav() {
  $("#nav").innerHTML = SECTIONS.map(s => `<a href="#/${s.id}" data-route="${s.id}" class="${s.built ? "" : "locked"}">
    <span>${s.name}</span>${isDone(s.id) ? `<i class="ok">✓</i>` : s.built ? "" : `<span class="st">Stage ${s.stage}</span>`}</a>`).join("");
  const done = LEARN.filter(s => isDone(s.id)).length;
  $("#prog-bar").style.width = (done / LEARN.length * 100) + "%";
  $("#prog-txt").textContent = `${done} of ${LEARN.length} sections complete`;
  $("#roadmap").innerHTML = LEARN.map(s => `<li><a href="#/${s.id}"><i class="n${isDone(s.id) ? " done" : ""}">${isDone(s.id) ? "✓" : s.stage}</i>
    <div><b>${s.name}</b><span>${s.blurb}${s.built ? "" : " · coming in Stage " + s.stage}</span></div></a></li>`).join("");
}

// ---------- citations & sources ----------
const SRC_IDS = Object.keys(SOURCES);
const cite = ids => ids.map(id => SOURCES[id]
  ? `<a class="cite" href="#/sources?s=${id}" title="${esc(SOURCES[id].org)}">[${SRC_IDS.indexOf(id) + 1}]</a>` : "").join("");
$$("[data-cite]").forEach(s => { s.innerHTML = cite(s.dataset.cite.split(",")); });
$("#source-list").innerHTML = SRC_IDS.map(id => {
  const s = SOURCES[id];
  return `<li id="src-${id}"><div><div class="t">${esc(s.title)}</div><div class="org">${esc(s.org)}</div><a href="${s.url}" target="_blank" rel="noopener">${esc(s.url)}</a></div></li>`;
}).join("");

// ---------- 3D control panel ----------
const PARTS = Object.fromEntries(PANEL_PARTS.map(p => [p.id, p]));
const label = $("#hover-label");
let current = null;
const panel = new ControlPanel($("#panel-canvas"), {
  onHover(id, e, action) {
    if (!id || !PARTS[id]) { label.hidden = true; return; }
    label.innerHTML = action ? `${action === "start" ? "START" : "STOP"} button<span>Press and hold</span>` : `${esc(PARTS[id].name)}<span>Click to learn</span>`;
    label.hidden = false; moveLabel(e);
  },
  onHoverMove: moveLabel,
  onSelect(id) { if (PARTS[id]) showPart(id); }
});
panel.setInteractive(true);
window.__panel = panel;
function moveLabel(e) { if (e) { label.style.left = e.clientX + 16 + "px"; label.style.top = e.clientY + 14 + "px"; } }

function showPart(id) {
  current = id;
  const p = PARTS[id];
  $("#pc-group").textContent = p.group;
  $("#pc-title").textContent = p.name;
  $("#pc-what").textContent = p.what;
  $("#pc-why").textContent = p.why;
  $("#pc-bas").innerHTML = `<b>In building automation:</b> ${esc(p.bas)}`;
  $("#pc-fact").innerHTML = `${esc(p.fact)}<sup>${cite([p.src])}</sup>`;
  const card = $("#part-card");
  card.hidden = true; void card.offsetWidth; card.hidden = false;
  $(".hero-title").style.opacity = 0;
  $$(".chip").forEach(c => c.classList.toggle("on", c.dataset.id === id));
  panel.select(id);
}
function closePart() { current = null; $("#part-card").hidden = true; $(".hero-title").style.opacity = 1; $$(".chip").forEach(c => c.classList.remove("on")); panel.select(null); }
const step = d => { const ids = PANEL_PARTS.map(p => p.id); showPart(ids[(ids.indexOf(current) + d + ids.length) % ids.length]); };

$("#part-chips").innerHTML = PANEL_PARTS.map(p => `<button class="chip" data-id="${p.id}">${esc(p.name)}</button>`).join("");
$$(".chip").forEach(c => c.addEventListener("click", () => { showPart(c.dataset.id); $("#view-home").scrollTo({ top: 0, behavior: "smooth" }); }));
$$("[data-focus]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); showPart(b.dataset.focus); $("#view-home").scrollTo({ top: 0, behavior: "smooth" }); }));
$("#pc-close").addEventListener("click", closePart);
$("#pc-prev").addEventListener("click", () => step(-1));
$("#pc-next").addEventListener("click", () => step(1));
$("#panel-home").addEventListener("click", closePart);
for (const [id, which] of [["#pb-start", "start"], ["#pb-stop", "stop"]]) {
  const b = $(id);
  b.addEventListener("pointerdown", e => { e.preventDefault(); panel.press(which, true); });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => panel.press(which, false));
}
window.addEventListener("keydown", e => { if (e.key === "Escape" && current) closePart(); });

// ---------- checkpoint ----------
renderCheckpoint($("#cp-home"), "home", cite, buildNav);

// ---------- router ----------
let route = null;
function go() {
  const h = location.hash.replace(/^#\/?/, "");
  const [path, q] = h.split("?");
  const params = new URLSearchParams(q || "");
  const sec = SECTIONS.find(s => s.id === path) || SECTIONS[0];
  route = sec.id;
  const view = sec.id === "home" ? "home" : sec.id === "sources" ? "sources" : "soon";
  $$(".view").forEach(v => (v.hidden = v.id !== "view-" + view));
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.route === sec.id));
  label.hidden = true;
  if (view === "home") { panel.resume(); panel.resize(); } else panel.pause();
  if (view === "soon") {
    $("#soon-body").innerHTML = `<div class="eyebrow">Stage ${sec.stage}</div><h2>${sec.name}</h2>
      <p class="lead" style="margin:14px auto 0">${sec.blurb}. This section gets built in Stage ${sec.stage}, after you pass the checkpoint for the stage before it.</p>
      <ul>${(sec.topics || []).map(t => `<li>${t}</li>`).join("")}</ul>`;
  }
  if (view === "sources") {
    const li = params.get("s") && document.getElementById("src-" + params.get("s"));
    if (li) setTimeout(() => { li.scrollIntoView({ behavior: "smooth", block: "center" }); li.classList.add("flash"); setTimeout(() => li.classList.remove("flash"), 1800); }, 60);
  }
}
window.addEventListener("hashchange", go);
buildNav();
go();
