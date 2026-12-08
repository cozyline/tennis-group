// Kiểm thử nhanh Tennis Group bằng Playwright với db giả lập trong bộ nhớ (tests/mock.js).
// Chạy: node tests/smoke.js   (cần playwright + chromium)
const path = require("path");
const { chromium } = require("playwright");
const APP = "file://" + path.resolve(__dirname, "..", "index.html");
const MOCK = path.resolve(__dirname, "mock.js");

function seed(store){
  store["club/info"] = {name:"Tennis Group", fee:1200000, guestFee:150000, cap:16, courts:2, place:"Sân X", start:"2027-01", bank:"VCB 0123", bankOwner:"Nguyễn Văn A", momo:"0909", hotline:"0901234567"};
  const roles = {m0:"Chủ tịch", m1:"Phó chủ tịch – Tài chính", m2:"Ủy viên – Tổ chức", m3:"Ủy viên dự khuyết"};
  for(let i = 0; i < 12; i++) store["members/m"+i] = {no:i+1, name:i === 11 ? "Member 12" : "Anh "+i, level:String(500+i*20), active:true, role:roles["m"+i]||""};
  for(const d of ["2027-03-03","2027-03-05"]) store["sessions/s"+d] = {date:d, time:"20:00", end:"22:00", cost:1600000};
  store["matches/x1"] = {date:"2027-03-03", a:["m1","m2"], b:["m3","m4"], sa:6, sb:3, code:"2703-01"};
  for(const m of ["m1","m2","m3"]) store[`confirms/x1__${m}`] = {mt:"x1", m, sa:6, sb:3, code:"2703-01"};
  store["tourney/2027-H1"] = {period:"2027-H1", prizes:{p1:1000000, p2:600000, p3:300000, other:[]}};
}
const fails = [];
const check = (ok, msg) => { console.log((ok ? "✓ " : "✗ ") + msg); if(!ok) fails.push(msg); };

(async () => {
  const store = {}; seed(store);
  const b = await chromium.launch(), errs = [];
  for(const [vw, scheme] of [[390, "light"], [1280, "dark"]]){
    const ctx = await b.newContext({viewport:{width:vw, height:900}, colorScheme:scheme});
    await ctx.exposeBinding("__dbAll", () => JSON.stringify(store));
    await ctx.exposeBinding("__dbSet", (s, p, d) => { store[p] = JSON.parse(d); });
    await ctx.exposeBinding("__dbDel", (s, p) => { delete store[p]; });
    await ctx.exposeBinding("__notify", async () => {});
    await ctx.addInitScript({path:MOCK});
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date("2027-03-05T18:30:00"));
    p.on("pageerror", e => errs.push(`${vw}: ${e.message}`));
    await p.addInitScript(() => localStorage.setItem("hoiTennis.me", "m0"));
    await p.goto(APP); await p.waitForTimeout(400);
    for(const t of ["home","members","sessions","pair","matches","fund","charter","intro"]){
      await p.evaluate(t => go(t), t); await p.waitForTimeout(60);
      check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${vw}px: trang ${t} không tràn ngang`);
    }
    for(const fn of ["settings()","editMember('m1')","editSession()","editMatch()","editBudget()","inviteDlg()","recruitDlg()","editPrizes('2027-H1')","offDlg('m2')","editCharter()"]){
      await p.evaluate(f => eval(f), fn); await p.waitForTimeout(40);
      await p.evaluate(() => { const d = document.querySelector("dialog[open]"); d && d.close(); });
    }
    if(vw === 390){
      check(await p.evaluate(() => due()) === 1335000, "phí tháng = hội phí 1.200.000 + banh 135.000");
      check(await p.evaluate(() => soonInfo(S.sessions.find(s => s.date === "2027-03-05")).cls) === "soon", "buổi trong 24h được làm nổi bật");
      check(!(await p.evaluate(() => matchStatus(S.matches[0]).valid)), "trận thiếu 1 xác nhận chưa hợp lệ");
      store["confirms/x1__m4"] = {mt:"x1", m:"m4", sa:6, sb:3, code:"2703-01"}; await p.evaluate(() => window.__fire()); await p.waitForTimeout(100);
      check(await p.evaluate(() => matchStatus(S.matches[0]).valid), "đủ 4 xác nhận thì hợp lệ");
      check(JSON.stringify(await p.evaluate(() => standings("2027-H1").slice(0,2).map(r => r.pts))) === "[3,3]", "thắng 3 điểm");
      // đơn gia nhập -> ý kiến -> duyệt
      await p.evaluate(() => { whoTab = "moi"; setMe(null); go("home"); }); await p.waitForTimeout(80);
      await p.fill("#joinForm [name=name]", "Người Mới"); await p.fill("#joinForm [name=phone]", "0912345678");
      for(const [n, v] of [["gender","Nữ"],["age","25–34"],["exp","1–2 năm"]]) await p.selectOption(`#joinForm [name=${n}]`, v);
      for(const k of ["fh","bh","sl","dir","s1","s2","ret","vf","vb","sm","dr","lob"]) await p.click(`#joinForm input[name=sk_${k}][value="4"] + b`);
      check(await p.inputValue("#joinForm [name=level]") === "650", "khảo sát TB 4 → gợi ý trình 650");
      await p.click("#joinForm button[type=submit]"); await p.waitForTimeout(200);
      const jk = Object.keys(store).find(k => k.startsWith("joins/")); check(!!jk, "đơn gia nhập được lưu");
      await p.evaluate(() => { localStorage.removeItem("hoiTennis.join"); setMe("m1"); }); await p.waitForTimeout(80);
      await p.click('button:text-is("Cho ý kiến")'); await p.click("dialog button[value=ok]"); await p.waitForTimeout(150);
      check(Object.keys(store).some(k => k.startsWith("jvotes/")), "Ban điều hành cho ý kiến");
      await p.evaluate(() => setMe("m0")); await p.waitForTimeout(80);
      await p.click('button:text-is("Duyệt")'); await p.click("#cf button[value=yes]"); await p.waitForTimeout(900);
      const id = jk.split("/")[1];
      check(store["members/"+id] && !("phone" in store["members/"+id]) && store["contacts/"+id].phone === "0912345678", "duyệt: SĐT lưu riêng ở contacts");
      check(store["members/"+id].no === 13, "duyệt: thành viên mới nhận số thứ tự kế tiếp (13)");
      // A + B: số mong muốn, tạo đủ suất còn thiếu, người mới nhận suất trống
      await p.evaluate(() => { const d = document.querySelector("dialog[open]"); d && d.close(); });
      await p.evaluate(() => W("club/info", {...C.club, target:15})); await p.waitForTimeout(150);
      await p.evaluate(() => go("members")); await p.waitForTimeout(100);
      check(/Hội viên cố định: 13\/15/.test(await p.textContent("#view")) && /Còn thiếu 2/.test(await p.textContent("#view")), "hiện tiến độ 13/15, còn thiếu 2");
      await p.click('button:text-is("Tạo đủ 2 suất còn thiếu")'); await p.waitForTimeout(300);
      const slots = Object.entries(store).filter(([k, v]) => k.startsWith("members/") && v.slotAt).map(([k, v]) => v.no).sort();
      check(slots.join(",") === "14,15", "tạo 2 suất Member 14, 15");
      check(/Hội viên cố định: 15\/15/.test(await p.textContent("#view")), "đủ 15/15 sau khi tạo suất");
      check(/Hội cần thêm 2 thành viên cố định/.test(await p.evaluate(() => recruitText("zl"))), "bài tuyển ghi cần thêm 2");
      check((await p.$$eval("#topTabs button", b => b.map(x => x.textContent))).join("|") === "Trang chủ|Giới thiệu|Điều lệ|Quỹ|📲 Cài app", "hàng nút Trang chủ · Giới thiệu · Điều lệ · Quỹ · Cài app");
      await p.click("#btnInstall"); await p.waitForTimeout(200);
      check(/claude\.ai nên không cài được/.test(await p.textContent("#dlg")) && /cozyline\.github\.io\/tennis-group/.test(await p.inputValue("#dlg input")), "nút Cài app: hướng dẫn + link bản web");
      await p.evaluate(() => dlg.close());
      await p.click('#topTabs button:text-is("Quỹ")'); await p.waitForTimeout(100);
      check(await p.evaluate(() => tab) === "fund", "nút Quỹ mở trang Quỹ");
      // chọn số thứ tự rồi nhập tên
      await p.evaluate(() => { const d = document.querySelector("dialog[open]"); d && d.close(); setMe(null); go("home"); whoTab = "hoi"; render(); }); await p.waitForTimeout(100);
      await p.click('.chip:text-is("Member 12")'); await p.waitForTimeout(150);
      await p.fill("dialog [name=name]", "Tú"); await p.click("dialog button[value=ok]"); await p.waitForTimeout(200);
      check(store["members/m11"].name === "Tú" && store["members/m11"].no === 12, "chọn số 12 → nhập tên Tú, giữ số thứ tự");
      check(/Bạn là\s*12\. Tú/.test(await p.textContent(".me")), "hiện \"12. Tú\" để theo dõi");
      await p.evaluate(() => setMe("m0")); await p.waitForTimeout(80);
      await p.evaluate(() => { const d = document.querySelector("dialog[open]"); d && d.close(); });
      // trả giải + liên hoan thiếu chia đều
      await p.evaluate(() => { go("fund"); prizePeriod = "2027-H1"; render(); });
      await p.click("text=Ghi chi từ quỹ tournament"); await p.click("#cf button[value=yes]"); await p.waitForTimeout(400);
      await p.click("text=Ghi chi liên hoan"); await p.fill("dialog [name=cost]", "1000000"); await p.click("dialog button[value=ok]"); await p.waitForTimeout(300);
      const P = store["tourney/2027-H1"].party; check(P && P.short > 0 && P.per > 0, `liên hoan thiếu → chia ${P && P.per}đ/người`);
    }
    await ctx.close();
  }
  check(!errs.length, "không có lỗi JavaScript" + (errs.length ? ": " + errs.join("; ") : ""));
  await b.close();
  console.log(fails.length ? `\n${fails.length} lỗi` : "\nTất cả đều đạt");
  process.exit(fails.length ? 1 : 0);
})();
