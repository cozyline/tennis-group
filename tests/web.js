// Kiểm thử bản web (Google Sheets): chạy chính apps-script/Code.gs trên Sheets giả lập, app chạy trên trình duyệt.
// Chạy: npm run test:web
const {chromium} = require("playwright");
const path = require("path");
const {createGas, serveGas} = require("./fake-gas.js");
require("./serve.js"); // app tại http://127.0.0.1:5555
const APP = "http://127.0.0.1:5555/index.html", GAS = "http://127.0.0.1:5556/exec";
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if(!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const gas = createGas(); await serveGas(gas, 5556);
  const ADMIN = gas.caiDat();
  const put = (p, d) => gas.handle_({op:"set", key:ADMIN, path:p, data:d});
  put("club/info", {name:"Tennis Group", fee:1200000, guestFee:150000, cap:16, courts:2, start:"2027-01", hotline:"0901234567", bankOwner:"Nguyễn Văn A – PCT tài chính"});
  const roles = ["Chủ tịch", "Phó chủ tịch – Tài chính", "Ủy viên – Tổ chức", "Ủy viên dự khuyết"];
  for(let i = 1; i <= 12; i++) put("members/m" + i, {no:i, name:"Member " + i, role:roles[i - 1] || "", type:"cd", active:true, level:"550"});
  put("contacts/m1", {phone:"0901111111"});
  const doc = p => { const r = gas.sheets.docs.rows.find(x => x[0] === p); return r && !r[3] ? JSON.parse(r[1]) : null; };

  const browser = await chromium.launch();
  async function page(hash = ""){
    const ctx = await browser.newContext({viewport:{width:390, height:844}});
    const p = await ctx.newPage(); p.errors = [];
    p.on("pageerror", e => p.errors.push(e.message));
    await ctx.route("**/firebase-config.js", r => r.fulfill({body:"window.FIREBASE_CONFIG=null;", contentType:"text/javascript"}));
    await ctx.route("**/sheets-config.js", r => r.fulfill({body:`window.SHEETS_URL="${GAS}";window.SHEETS_POLL=800;`, contentType:"text/javascript"}));
    await p.goto(APP + hash); await sleep(1500);
    return p;
  }
  const status = p => p.textContent("#status");

  // 1) Khách xem trang công khai
  const guest = await page();
  ok(/Chỉ xem/.test(await status(guest)), "khách: Chỉ xem – " + await status(guest));
  ok(await guest.evaluate(() => Object.keys(C.members).length) === 12, "khách: thấy 12 thành viên");
  ok(await guest.evaluate(() => Object.keys(C.contacts).length) === 0, "khách: KHÔNG thấy SĐT");
  ok(await guest.isVisible("#btnAcc"), "khách: có nút 👤");
  await guest.evaluate(() => W("members/m2", {...C.members.m2, name:"Hack"})); await sleep(500);
  ok(doc("members/m2").name === "Member 2", "khách: KHÔNG sửa được dữ liệu");
  // gửi đơn gia nhập không cần link
  await guest.evaluate(() => W("joins/j1", {name:"Người Mới", phone:"0907777777", type:"cd", gender:"Nam", age:"25–34", exp:"1–2 năm", skills:{fh:3}, level:"600", note:"", at:today()})); await sleep(500);
  ok(doc("joins/j1") && doc("joins/j1").name === "Người Mới", "khách: gửi được đơn gia nhập");

  // 2) Quản trị mở link quản trị, tạo link riêng cho Member 1
  const adm = await page("#k=" + ADMIN);
  ok(/Đã đồng bộ/.test(await status(adm)), "quản trị: ghi được – " + await status(adm));
  ok(!(await adm.evaluate(() => location.hash)), "mã trong link được cất vào máy, xoá khỏi thanh địa chỉ");
  ok(await adm.evaluate(() => Object.keys(C.contacts).length) === 1, "quản trị: thấy SĐT");
  await adm.click("#btnAcc"); await sleep(400);
  ok(/Link riêng của thành viên \(0\/12\)/.test(await adm.textContent("#dlg")), "quản trị: danh sách link riêng");
  await adm.click("#dlg button:has-text('Tạo link') >> nth=0"); await sleep(800);
  const inv = await adm.evaluate(() => (document.querySelector("#dlg textarea")||{}).value || "");
  const m1key = (/#k=([a-z0-9]+)/.exec(inv) || [])[1];
  ok(!!m1key && /thành viên số 1/.test(inv), "quản trị: tin mời Zalo có link riêng của Member 1");
  await adm.evaluate(() => dlg.close());

  // 3) Member 1 mở link riêng → app tự nhận ra, hỏi tên
  const m1 = await page("#k=" + m1key); await sleep(600);
  ok(await m1.evaluate(() => ME) === "m1", "Member 1: app tự nhận ra là số 1");
  ok(await m1.isVisible("text=Bạn là thành viên số 1"), "Member 1: được hỏi tên");
  await m1.fill("#dlg [name=name]", "An"); await m1.click("#dlg button[value=ok]"); await sleep(700);
  ok(doc("members/m1").name === "An" && doc("members/m1").no === 1, "Member 1: lưu tên An, giữ số 1");
  await sleep(1500);
  ok(await guest.evaluate(() => mname("m1")) === "1. An", "khách: tự cập nhật thấy \"1. An\" (đồng bộ)");
  // Chủ tịch duyệt đơn
  ok(await m1.evaluate(() => !!C.joins.j1), "Chủ tịch: thấy đơn gia nhập");
  await m1.evaluate(() => { go("home"); approveJoin("j1", true); }); await sleep(200);
  await m1.click("#cf button[value=yes]"); await sleep(1500);
  ok(doc("members/j1") && doc("members/j1").no === 13 && !doc("joins/j1"), "Chủ tịch: duyệt → thành viên số 13");
  ok(doc("contacts/j1") && doc("contacts/j1").phone === "0907777777", "duyệt: SĐT lưu riêng tư");
  await m1.evaluate(() => dlg.open && dlg.close());

  // 4) Thu hồi link → chỉ còn xem
  await adm.evaluate(() => { dlg.open && dlg.close(); loadKeys(); }); await sleep(800);
  await adm.evaluate(k => revokeKey(k), m1key); await adm.click("#cf button[value=yes]"); await sleep(800);
  await m1.reload(); await sleep(2000);
  ok(/Chỉ xem/.test(await status(m1)), "Member 1: bị thu hồi → chỉ xem");
  ok(await m1.evaluate(() => Object.keys(C.contacts).length) === 0, "Member 1: bị thu hồi → không còn thấy SĐT");

  // 5) Nhập dữ liệu cũ hàng loạt (quản trị)
  const dump = {format:"tennis-group-dump", v:1, at:new Date().toISOString(), name:"Tennis Group", docs:{
    "sessions/s1":{date:"2027-01-05", time:"20:00", end:"22:00", court:"Sân A", cost:0, note:""},
    "dues/2027-01__m2":{mo:"2027-01", m:"m2", amount:1335000}, "contacts/m2":{phone:"0902222222"}}};
  await adm.evaluate(d => { dlg.open && dlg.close(); importText(JSON.stringify(d)); }, dump); await sleep(200);
  await adm.click("#cf button[value=yes]"); await sleep(1500);
  ok(doc("sessions/s1") && doc("dues/2027-01__m2") && doc("contacts/m2"), "quản trị: nhập hàng loạt 3 mục");
  ok(await adm.evaluate(() => !!C.sessions.s1 && C.contacts.m2.phone === "0902222222"), "quản trị: thấy ngay dữ liệu vừa nhập");
  await sleep(1200);
  ok(await guest.evaluate(() => !!C.sessions.s1 && !C.contacts.m2), "khách: thấy lịch mới, không thấy SĐT");

  // 6) Giao diện
  for(const [n, p] of [["khách", guest], ["quản trị", adm]]){
    await p.evaluate(() => { dlg.open && dlg.close(); });
    for(const t of ["home","members","sessions","pair","matches","fund"]){ await p.evaluate(t => go(t), t); await sleep(120);
      const w = await p.evaluate(() => document.documentElement.scrollWidth); if(w > 391) ok(false, `${n}: tab ${t} tràn ngang ${w}px`); }
  }
  ok(true, "không tràn ngang 6 tab ở 390px");
  await guest.evaluate(() => go("home")); await guest.screenshot({path: path.join(__dirname, "../web-khach.png")});
  await adm.evaluate(() => go("members")); await adm.click("#btnAcc"); await sleep(300); await adm.screenshot({path: path.join(__dirname, "../web-quantri.png")});
  for(const [n, p] of [["khách",guest],["quản trị",adm],["Member 1",m1]]) ok(!p.errors.length, `${n}: không lỗi JS ${p.errors.join(" | ")}`);
  await browser.close();
  console.log(fails ? `\n${fails} lỗi` : "\nTất cả đều đạt"); process.exit(fails ? 1 : 0);
})();
