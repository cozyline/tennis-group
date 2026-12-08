// Kiểm thử bản web (Firebase) trên trình duyệt với máy giả lập Firestore + Auth.
// Chạy: npm run test:firebase  (tự bật máy giả lập; cần Java)
const {chromium} = require("playwright");
const fs = require("fs"), path = require("path");
const FB = path.join(__dirname, "../node_modules/firebase");
const PROJ = "demo-tg";
require("./serve.js"); // phục vụ app tại http://127.0.0.1:5555
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if(!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(url, body, method="POST"){ const r = await fetch(url, {method, headers:{"content-type":"application/json", authorization:"Bearer owner"}, body: body && JSON.stringify(body)}); return r.json().catch(()=>({})); }
async function seed(){
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJ}/databases/(default)/documents`, {method:"DELETE"});
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJ}/accounts`, {method:"DELETE"});
  for(const [e, n] of [["chu@test.vn","Chủ App"],["kien@test.vn","Member 1"],["moi@test.vn","Người Mới"]])
    await api(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {email:e, password:"secret12", displayName:n});
}
async function page(browser, opts={}){
  const ctx = await browser.newContext({viewport:{width:390, height:844}, ...opts});
  const p = await ctx.newPage(); p.errors = [];
  p.on("pageerror", e => p.errors.push(e.message + " @ " + (e.stack||"").split("\n").slice(1,4).join(" ")));
  await ctx.route("https://www.gstatic.com/firebasejs/**", r => r.fulfill({path: path.join(FB, path.basename(new URL(r.request().url()).pathname)), contentType:"text/javascript"}));
  await ctx.route("http://127.0.0.1:5555/**", r => {
    let f = new URL(r.request().url()).pathname.replace(/^\//,"") || "index.html";
    if(f === "firebase-config.js") return r.fulfill({body:`window.FIREBASE_CONFIG={apiKey:"demo",authDomain:"${PROJ}.firebaseapp.com",projectId:"${PROJ}",emulator:true}`, contentType:"text/javascript"});
    r.continue();
  });
  await p.goto("http://127.0.0.1:5555/index.html"); await sleep(1500);
  return p;
}
const login = (p, e) => p.evaluate(e => fbAuth.signInWithEmailAndPassword(e, "secret12"), e);
const status = p => p.textContent("#status");
(async () => {
  await seed();
  const browser = await chromium.launch({args:["--no-proxy-server"]});
  // 1) Khách chưa đăng nhập
  const guest = await page(browser);
  ok(/Chỉ xem/.test(await status(guest)), "khách: trạng thái Chỉ xem – " + await status(guest));
  ok(await guest.isVisible("#btnAcc"), "khách: thấy nút tài khoản 👤");
  // 2) Chủ app nhận quyền + nhập dữ liệu
  const own = await page(browser);
  await login(own, "chu@test.vn"); await sleep(1200);
  await own.click("#btnAcc"); await sleep(300);
  ok(await own.isVisible("text=Nhận quyền chủ app"), "chủ: thấy nút Nhận quyền chủ app");
  await own.click("text=Nhận quyền chủ app"); await own.click("#cf button[value=yes]"); await sleep(1500);
  ok(/Chủ app/.test(await own.textContent("#dlg")), "chủ: vai trò Chủ app");
  ok(/Đã đồng bộ/.test(await status(own)), "chủ: ghi được – " + await status(own));
  const dump = {format:"tennis-group-dump", v:1, at:new Date().toISOString(), name:"Tennis Group", docs:{
    "club/info":{name:"Tennis Group", fee:1200000, guestFee:150000, cap:16, courts:2, start:"2027-01", hotline:"0901234567"},
    "members/m15":{name:"Member 1", role:"Chủ tịch", type:"cd", active:true, level:"600"},
    "members/m04":{name:"Member 2", role:"Phó chủ tịch – Tài chính", type:"cd", active:true, level:"600"},
    "members/m05":{name:"Member 3", role:"Ủy viên – Tổ chức", type:"cd", active:true, level:"600"},
    "contacts/m15":{phone:"0901111111"}, "club/owner":{uid:"hack"} }};
  await own.evaluate(d => { dlg.open && dlg.close(); importText(JSON.stringify(d)); }, dump); await sleep(300);
  await own.click("#cf button[value=yes]"); await sleep(2500);
  ok(await own.evaluate(() => Object.keys(C.members).length) === 3, "chủ: nhập 3 thành viên");
  ok(await own.evaluate(() => (C.contacts.m15||{}).phone) === "0901111111", "chủ: nhập SĐT riêng tư");
  ok(await own.evaluate(() => acc.owner) !== "hack", "nhập dữ liệu không ghi đè chủ app");
  await sleep(800);
  ok(await guest.evaluate(() => Object.keys(C.members).length) === 3, "khách: thấy thành viên realtime");
  ok(await guest.evaluate(() => Object.keys(C.contacts).length) === 0, "khách: KHÔNG thấy SĐT");
  // 3) Chủ tịch xin quyền, chủ cấp
  const kien = await page(browser);
  await login(kien, "kien@test.vn"); await sleep(1500);
  await kien.click("#btnAcc"); await sleep(300);
  await kien.selectOption("#dlg select[name=m]", "m15"); await kien.click("#dlg button[value=ok]"); await sleep(1200);
  ok(/Đang chờ cấp quyền/.test(await kien.textContent("#dlg")), "Chủ tịch: đang chờ cấp quyền");
  await own.click("#btnAcc"); await sleep(500);
  ok(/Member 1/.test(await own.textContent("#dlg")), "chủ: thấy yêu cầu của Chủ tịch");
  await own.click("#dlg button:has-text('Cấp')"); await sleep(1500);
  ok(/Được ghi dữ liệu/.test(await kien.textContent("#dlg")), "Chủ tịch: đã được ghi dữ liệu");
  ok(/Đã đồng bộ/.test(await status(kien)), "Chủ tịch: trạng thái ghi được");
  ok(await kien.evaluate(() => ME) === "m15", "Chủ tịch: tự chọn là Chủ tịch");
  await kien.evaluate(() => dlg.close());
  // 4) Người mới gửi đơn (đăng nhập khi gửi), Chủ tịch duyệt → tự có quyền
  const moi = await page(browser);
  await moi.evaluate(() => { const app = {name:"Người Mới", phone:"0907777777", type:"cd", gender:"Nam", age:"25–34", exp:"1–2 năm", skills:{fh:3}, level:"600", note:"", at:today()}; joinSignIn(app); });
  ok(await moi.isVisible("text=Đăng nhập để gửi đơn"), "người mới: được mời đăng nhập khi gửi đơn");
  await login(moi, "moi@test.vn"); await sleep(2000);
  const jid = await kien.evaluate(() => Object.keys(C.joins)[0]);
  ok(!!jid, "Chủ tịch: thấy đơn gia nhập");
  await kien.evaluate(id => approveJoin(id, true), jid); await sleep(200);
  await kien.click("#cf button[value=yes]"); await sleep(2500);
  ok(await kien.evaluate(id => !!C.members[id], jid), "Chủ tịch: đã duyệt thành thành viên");
  ok(/Đã đồng bộ/.test(await status(moi)), "người mới: tự có quyền ghi sau khi duyệt – " + await status(moi));
  ok(await moi.evaluate(() => ME) === jid, "người mới: app tự nhận ra là mình");
  // 5) Thu hồi quyền
  await own.evaluate(() => dlg.close()); await own.click("#btnAcc"); await sleep(400);
  await own.evaluate(() => { const id = Object.values(ADM.editors).find(e => e.name === "Member 1").id; revokeAcc(id); });
  await own.click("#cf button[value=yes]"); await sleep(1500);
  ok(/Chỉ xem/.test(await status(kien)), "Chủ tịch: bị thu hồi → chỉ xem");
  // 6) Giao diện không tràn + không lỗi JS
  for(const [n, p] of [["khách", guest], ["chủ", own]]){
    await p.evaluate(() => dlg.open && dlg.close());
    for(const t of ["home","members","sessions","pair","matches","fund"]){ await p.evaluate(t => go(t), t); await sleep(150);
      const w = await p.evaluate(() => document.documentElement.scrollWidth); if(w > 391) ok(false, `${n}: tab ${t} tràn ngang ${w}px`); }
  }
  ok(true, "không tràn ngang 6 tab ở 390px");
  await guest.evaluate(() => go("home")); await guest.screenshot({path: path.join(__dirname, "../web-fb-khach.png")});
  await own.evaluate(() => go("home")); await own.click("#btnAcc"); await sleep(300); await own.screenshot({path: path.join(__dirname, "../web-fb-chu.png")});
  for(const [n, p] of [["khách",guest],["chủ",own],["Chủ tịch",kien],["người mới",moi]]) ok(!p.errors.length, `${n}: không lỗi JS ${p.errors.join(" | ")}`);
  await browser.close();
  console.log(fails ? `\n${fails} lỗi` : "\nTất cả đều đạt"); process.exit(fails ? 1 : 0);
})();
