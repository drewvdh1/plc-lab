// Section checkpoint quizzes. Passing (80%+) marks the section complete.
import { markDone, recordCheckpoint, isDone } from "./progress.js";

export const CHECKPOINTS = {
  home: [
    {
      q: "In what order does a PLC do its work every scan?",
      opts: ["Write outputs, read inputs, run the program", "Read inputs, run the program, write outputs", "Run the program, read inputs, write outputs", "It reacts to each input the instant it changes"],
      a: 1, why: "Inputs are copied into memory first, the program runs on that snapshot, then outputs are written. Then it repeats.", src: "ad_scan"
    },
    {
      q: "The Stop button's input LED is ON while nobody is touching it. Why?",
      opts: ["The input card is faulty", "Stop is wired normally closed, so a broken wire looks like a press and stops the machine", "The PLC forces it on during the scan", "Stop is wired normally open"],
      a: 1, why: "Normally closed stop wiring fails safe: a broken wire drops the input just like pressing Stop.", src: "digikey_estop"
    },
    {
      q: "A 0 to 100 °C transmitter on a 4-20 mA loop reads 0 mA. What is the most likely meaning?",
      opts: ["It is exactly 0 °C", "It is 100 °C", "The loop is broken or unpowered", "The PLC is in program mode"],
      a: 2, why: "0 °C would be 4 mA (the live zero). 0 mA means no current is flowing, which points to a broken wire or lost power.", src: "fluke_420"
    },
    {
      q: "Which device actually switches the motor's line power on and off?",
      opts: ["The discrete output card", "The PLC CPU", "The motor contactor", "The HMI"],
      a: 2, why: "The output card energizes the contactor's small coil; the contactor's big contacts switch the motor power.", src: "controlcom_io"
    },
    {
      q: "Which managed switch feature splits one physical switch into separate logical networks?",
      opts: ["Port mirroring", "VLANs", "IGMP snooping", "Diagnostic relay"],
      a: 1, why: "VLANs separate traffic into virtual networks. Port mirroring copies traffic for troubleshooting; IGMP snooping filters multicast.", src: "balluff_switch"
    }
  ]
};

export function renderCheckpoint(host, id, cite, onPass) {
  const qs = CHECKPOINTS[id];
  let idx = 0, score = 0;
  const done = isDone(id);
  host.innerHTML = `
    <div class="eyebrow">Checkpoint</div>
    <h3>Check what you learned</h3>
    <p class="muted">${qs.length} questions. Get ${Math.ceil(qs.length * 0.8)} right to mark this section complete.${done ? " <b style='color:#5ee69a'>Already completed.</b> Take it again any time." : ""}</p>
    <div class="cq-host"></div>`;
  const qhost = host.querySelector(".cq-host");
  const show = () => {
    const q = qs[idx];
    qhost.innerHTML = `<div class="cq"><div class="muted small">Question ${idx + 1} of ${qs.length}</div>
      <div class="q">${q.q}</div>
      <div class="opts">${q.opts.map((o, i) => `<button data-i="${i}">${o}</button>`).join("")}</div>
      <div class="fb" hidden></div></div>`;
    qhost.querySelectorAll(".opts button").forEach(b => b.addEventListener("click", () => {
      const i = +b.dataset.i, ok = i === q.a;
      if (ok) score++;
      qhost.querySelectorAll(".opts button").forEach(x => { x.disabled = true; if (+x.dataset.i === q.a) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      const fb = qhost.querySelector(".fb");
      fb.hidden = false;
      fb.innerHTML = `<b style="color:${ok ? "#5ee69a" : "#ff7a7a"}">${ok ? "Correct." : "Not quite."}</b> ${q.why}<sup>${cite([q.src])}</sup>
        <div style="margin-top:10px"><button class="btn sm primary nextq">${idx + 1 < qs.length ? "Next question" : "See result"}</button></div>`;
      fb.querySelector(".nextq").addEventListener("click", () => { idx++; idx < qs.length ? show() : finish(); });
    }));
  };
  const finish = () => {
    recordCheckpoint(id, score, qs.length);
    const pass = score / qs.length >= 0.8;
    if (pass) { markDone(id, score / qs.length); onPass && onPass(); }
    qhost.innerHTML = `<div class="cq-result ${pass ? "pass" : "fail"}"><b>${score} / ${qs.length}.</b> ${pass ? "Section complete. Nice work." : "Not quite there. Review the parts you missed and try again."}
      <div style="margin-top:10px"><button class="btn sm again">Try again</button></div></div>`;
    qhost.querySelector(".again").addEventListener("click", () => { idx = 0; score = 0; show(); });
  };
  show();
}
