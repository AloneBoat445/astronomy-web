// ตาราง Top 10 ของทุกเกม: ออนไลน์ถ้าใช้ได้ ไม่งั้นแสดงของเครื่องนี้
// หน้าเกมต้องมี: [data-board] (หนึ่งหรือหลายที่), [data-board-title], [data-board-note], [data-public],
//                [data-saved], [data-after-save] (ปุ่มเล่นใหม่), ฟอร์ม .save-form ที่มีช่องชื่อ
import { cleanName, getTop, submitScore } from "../lib/scores.js";
import { beginPlay, sendScore, worldTop } from "../lib/online.js";

export function createBoard(root, game) {
  const $ = (q) => root.querySelector(q);
  const ui = { lists: root.querySelectorAll("[data-board]"), title: $("[data-board-title]"), note: $("[data-board-note]"), open: $("[data-public]"), saved: $("[data-saved]"), form: $(".save-form"), after: $("[data-after-save]") };
  let world = null; // Top 10 ออนไลน์ (null = ใช้ไม่ได้)
  let round = null; // รหัสรอบเล่นจาก server (Promise)
  let kept = null; // รอบที่เก็บในเครื่องไปแล้ว
  let result = null; // { score, proof } ของรอบที่เพิ่งจบ

  // me = แถวของเราที่เพิ่งบันทึก (ใช้ textContent กันโค้ดแปลกในชื่อ)
  function render(me) {
    const top = world ?? getTop(game);
    const mine = me ? top.findIndex((e) => e.name === me.name && e.score === me.score) : -1;
    const best = getTop(game)[0]?.score;
    ui.open.hidden = !world;
    ui.title.textContent = world ? "World top 10" : "Top 10 on this device";
    ui.note.textContent = !world ? "Scores are saved in this browser."
      : best ? `Your best on this device: ${best}.` : "Finish a game to join the board.";
    for (const list of ui.lists) {
      const rows = top.map((e, i) => {
        const li = document.createElement("li"), name = document.createElement("span"), score = document.createElement("b");
        if (i === mine) li.className = "me";
        name.textContent = e.name;
        score.textContent = e.score;
        li.append(name, score);
        return li;
      });
      if (!rows.length) {
        const li = document.createElement("li");
        li.className = "empty";
        li.textContent = "No scores yet. Be the first!";
        rows.push(li);
      }
      list.replaceChildren(...rows);
    }
  }

  // เก็บในเครื่องก่อนเสมอ แล้วค่อยส่งขึ้นตารางออนไลน์
  async function save(rawName) {
    const name = cleanName(rawName), play = round, { score, proof } = result;
    if (kept !== play) submitScore(game, name, score); // กดส่งซ้ำไม่เก็บซ้ำ
    kept = play;
    ui.form.hidden = true;
    ui.after?.focus({ preventScroll: true }); // ฟอร์มหายไป โฟกัสไปปุ่มเล่นใหม่
    render({ name, score });
    const ticket = await play; // ได้รหัสรอบ = ตารางออนไลน์เปิดอยู่ แม้โหลดตารางไม่ทันตอนแรก
    if (!ticket && !world) return;
    const same = () => round === play && result; // ยังอยู่หน้าจบเกมรอบเดิม
    if (same()) ui.saved.textContent = "Sending your score...";
    const res = await sendScore({ game, play: ticket, name, score, proof });
    if (res?.top) world = res.top;
    if (!same()) return render();
    if (!res && ticket) ui.form.hidden = false; // เน็ตหลุด: ให้กดส่งใหม่ได้
    ui.saved.textContent = !res?.top ? "Saved on this device. The world board did not take it this time."
      : res.top.some((e) => e.name === res.name && e.score === score) ? "You are on the world board!" : "Sent. Not in the top 10 yet.";
    render({ name: res?.name ?? name, score });
  }

  ui.form.addEventListener("submit", (e) => { e.preventDefault(); if (result) save(ui.form.querySelector("input").value); });
  render();
  worldTop(game).then((top) => { world = top; render(); });

  return {
    // เริ่มรอบใหม่ (server เริ่มจับเวลา)
    begin() { result = null; round = beginPlay(game); ui.saved.textContent = ""; },
    // จบรอบ: เปิดช่องใส่ชื่อถ้ามีคะแนน; proof = ข้อมูลให้ server ตรวจ (บางเกม)
    end(score, proof) { result = { score, proof }; ui.form.hidden = score <= 0; render(); return score > 0; },
  };
}
