/**
 * Tennis Group – cầu nối giữa app và Google Sheets.
 *
 * Cài đặt: xem HUONG-DAN-GOOGLE-SHEETS.md. Tóm tắt:
 *   1. Tạo Google Sheets mới → Tiện ích mở rộng → Apps Script → dán toàn bộ file này → Lưu.
 *   2. Chọn hàm caiDat → Chạy (cấp quyền) → xem link quản trị trong tab "keys".
 *   3. Triển khai → Tùy chọn triển khai mới → Ứng dụng web: Thực thi với tư cách "Tôi", Ai có quyền truy cập "Bất kỳ ai".
 *
 * Dữ liệu:
 *   tab "docs": mỗi dòng một mục dữ liệu của app (path | json | updated | deleted).
 *   tab "keys": link riêng của từng thành viên (key | role | member | note | active | created).
 *   Có thể đọc thẳng trong Sheets; muốn bảng dễ đọc thì dùng menu Tennis Group → Làm mới bảng xem.
 */

var SHEET_DOCS = "docs", SHEET_KEYS = "keys";
var PRIVATE = ["contacts", "joins", "jvotes"];   // chỉ thành viên có link riêng mới đọc được
var MAX_DOC = 50000;                            // giới hạn kích thước một mục (ký tự)
var JOIN_LIMIT_HOUR = 20;                       // số đơn gia nhập tối đa mỗi giờ từ người chưa có link

/* ---------- Web app ---------- */
function doGet() { return out_({ok: true, app: "Tennis Group"}); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out_({error: "bad_request"}); }
  try { return out_(handle_(req || {})); }
  catch (x) { return out_({error: x.code || "server", message: String(x.message || x)}); }
}

function handle_(req) {
  var who = auth_(req.key);
  switch (req.op) {
    case "whoami": return {role: who.role, member: who.member, note: who.note};
    case "pull": return pull_(+req.since || 0, who);
    case "set": return write_(String(req.path || ""), req.data, who, false);
    case "delete": return write_(String(req.path || ""), null, who, true);
    case "bulk": need_(who, "admin"); return bulk_(req.ops || [], who);
    case "keys": need_(who, "admin"); return {keys: listKeys_()};
    case "addKey": need_(who, "admin"); return addKey_(req.role === "admin" ? "admin" : "member", String(req.member || ""), String(req.note || ""));
    case "revokeKey": need_(who, "admin"); return revokeKey_(String(req.k || ""), who);
    default: throw err_("bad_request", "op?");
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function err_(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
function need_(who, role) {
  if (role === "admin" ? who.role !== "admin" : !who.role) throw err_("permission-denied", "Cần link " + (role === "admin" ? "quản trị" : "thành viên"));
}

/* ---------- Link riêng (key) ---------- */
function auth_(key) {
  key = String(key || "").trim();
  if (!key) return {role: ""};
  var rows = sheet_(SHEET_KEYS).getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === key && rows[i][4] === true) return {role: String(rows[i][1]) === "admin" ? "admin" : "member", member: String(rows[i][2] || ""), note: String(rows[i][3] || ""), key: key};
  }
  return {role: ""};
}
function newKey_() {
  var a = "abcdefghijkmnpqrstuvwxyz23456789", s = "";
  var b = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  for (var i = 0; i < 16; i++) s += a.charAt(parseInt(b.substr(i * 2, 2), 16) % a.length);
  return s;
}
function listKeys_() {
  var rows = sheet_(SHEET_KEYS).getDataRange().getValues(), r = [];
  for (var i = 1; i < rows.length; i++) if (rows[i][0]) r.push({k: String(rows[i][0]), role: String(rows[i][1]), member: String(rows[i][2] || ""), note: String(rows[i][3] || ""), active: rows[i][4] === true, created: rows[i][5] ? new Date(rows[i][5]).getTime() : 0});
  return r;
}
function addKey_(role, member, note) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var k = newKey_();
    sheet_(SHEET_KEYS).appendRow([k, role, member, note, true, new Date()]);
    return {k: k, role: role, member: member, note: note, active: true};
  } finally { lock.releaseLock(); }
}
function revokeKey_(k, who) {
  if (k === who.key) throw err_("bad_request", "Không tự thu hồi link đang dùng");
  var sh = sheet_(SHEET_KEYS), rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) if (String(rows[i][0]) === k) { sh.getRange(i + 1, 5).setValue(false); return {ok: true}; }
  throw err_("not-found", "Không có link này");
}

/* ---------- Dữ liệu ---------- */
function isPrivate_(path) { return PRIVATE.indexOf(path.split("/")[0]) >= 0; }

function pull_(since, who) {
  var rows = sheet_(SHEET_DOCS).getDataRange().getValues(), now = Date.now(), docs = [];
  for (var i = 1; i < rows.length; i++) {
    var p = String(rows[i][0]), t = +rows[i][2] || 0;
    if (!p || t <= since) continue;
    if (isPrivate_(p) && !who.role) continue;
    var d = null;
    if (rows[i][3] !== true) { try { d = JSON.parse(rows[i][1]); } catch (x) { continue; } }
    docs.push({p: p, d: d, t: t});
  }
  return {now: now, role: who.role, docs: docs};
}

function write_(path, data, who, del) {
  if (!/^[a-z]+\/[A-Za-z0-9_\-]{1,80}$/.test(path)) throw err_("bad_request", "Đường dẫn không hợp lệ");
  var json = del ? "" : JSON.stringify(data || {});
  if (json.length > MAX_DOC) throw err_("bad_request", "Mục dữ liệu quá lớn");
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = sheet_(SHEET_DOCS), rows = sh.getDataRange().getValues(), row = 0;
    for (var i = 1; i < rows.length; i++) if (String(rows[i][0]) === path) { row = i + 1; break; }
    var exists = row && rows[row - 1][3] !== true;
    if (!who.role) {
      // người chưa có link: chỉ được gửi đơn gia nhập mới
      if (del || path.split("/")[0] !== "joins" || exists) throw err_("permission-denied", "Cần link thành viên");
      var c = CacheService.getScriptCache(), n = +(c.get("joins") || 0);
      if (n >= JOIN_LIMIT_HOUR) throw err_("quota_exceeded", "Quá nhiều đơn, thử lại sau");
      c.put("joins", String(n + 1), 3600);
    }
    var t = Math.max(Date.now(), (+PropertiesService.getScriptProperties().getProperty("last") || 0) + 1);
    PropertiesService.getScriptProperties().setProperty("last", String(t));
    var vals = [[path, json, t, !!del, who.member || who.note || (who.role ? who.role : "khách")]];
    if (row) sh.getRange(row, 1, 1, 5).setValues(vals); else if (!del) sh.appendRow(vals[0]);
    return {ok: true, t: t};
  } finally { lock.releaseLock(); }
}

/** Ghi nhiều mục một lần (chỉ quản trị) – dùng khi chuyển dữ liệu cũ vào. */
function bulk_(ops, who) {
  if (ops.length > 2000) throw err_("bad_request", "Tối đa 2000 mục mỗi lần");
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = sheet_(SHEET_DOCS), rows = sh.getDataRange().getValues(), idx = {}, add = [], n = 0;
    for (var i = 1; i < rows.length; i++) idx[String(rows[i][0])] = i;
    var t = Math.max(Date.now(), (+PropertiesService.getScriptProperties().getProperty("last") || 0) + 1);
    ops.forEach(function (o) {
      var path = String(o.path || ""), del = !!o.del;
      if (!/^[a-z]+\/[A-Za-z0-9_\-]{1,80}$/.test(path)) return;
      var json = del ? "" : JSON.stringify(o.data || {});
      if (json.length > MAX_DOC) return;
      var r = [path, json, t, del, who.member || who.note || who.role];
      if (path in idx) rows[idx[path]] = r; else if (!del) { idx[path] = rows.length + add.length; add.push(r); }
      n++;
    });
    PropertiesService.getScriptProperties().setProperty("last", String(t));
    if (rows.length > 1) sh.getRange(2, 1, rows.length - 1, 5).setValues(rows.slice(1).map(function (r) { return [r[0], r[1], r[2], r[3], r[4]]; }));
    if (add.length) sh.getRange(rows.length + 1, 1, add.length, 5).setValues(add);
    return {ok: true, n: n, t: t};
  } finally { lock.releaseLock(); }
}

/* ---------- Cài đặt & tiện ích ---------- */
function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(name === SHEET_KEYS ? ["key", "role", "member", "note", "active", "created"] : ["path", "json", "updated", "deleted", "by"]);
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Chạy một lần: tạo tab docs/keys và link quản trị đầu tiên (xem ở tab keys). */
function caiDat() {
  sheet_(SHEET_DOCS);
  var keys = listKeys_().filter(function (k) { return k.role === "admin" && k.active; });
  var k = keys.length ? keys[0] : addKey_("admin", "", "Quản trị đầu tiên");
  Logger.log("Mã quản trị: " + k.k + "  → mở app rồi bấm 👤 và nhập mã này (hoặc thêm #k=" + k.k + " vào cuối link app).");
  return k.k;
}

/** Dọn các dòng đã xoá quá 30 ngày (tuỳ chọn, chạy tay hoặc hẹn giờ). */
function donDep() {
  var sh = sheet_(SHEET_DOCS), rows = sh.getDataRange().getValues(), lim = Date.now() - 30 * 864e5;
  for (var i = rows.length - 1; i >= 1; i--) if (rows[i][3] === true && (+rows[i][2] || 0) < lim) sh.deleteRow(i + 1);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Tennis Group")
    .addItem("Làm mới bảng xem (Thành viên, Thu chi)", "lamMoiBangXem")
    .addItem("Tạo link quản trị đầu tiên", "caiDat")
    .addToUi();
}

/** Tạo các tab dễ đọc cho Ban điều hành từ dữ liệu app (chỉ để xem; sửa dữ liệu trong app). */
function lamMoiBangXem() {
  var rows = sheet_(SHEET_DOCS).getDataRange().getValues(), col = {};
  for (var i = 1; i < rows.length; i++) {
    if (rows[i][3] === true || !rows[i][0]) continue;
    var p = String(rows[i][0]).split("/"), d; try { d = JSON.parse(rows[i][1]); } catch (x) { continue; }
    (col[p[0]] = col[p[0]] || {})[p[1]] = d;
  }
  var mem = col.members || {}, ct = col.contacts || {};
  var mrows = Object.keys(mem).map(function (id) { var m = mem[id], c = ct[id] || {};
    return [+m.no || "", m.name || "", m.role || "", m.type === "vl" ? "Vãng lai" : "Cố định", c.phone || "", m.level || "", m.active === false ? "Tạm nghỉ" : "Đang sinh hoạt", id]; })
    .sort(function (a, b) { return (a[0] || 999) - (b[0] || 999); });
  view_("Thành viên", ["Số", "Tên", "Chức danh", "Loại", "Zalo", "Trình", "Trạng thái", "Mã"], mrows);
  var name = function (id) { var m = mem[id]; return m ? ((m.no ? m.no + ". " : "") + m.name) : id; };
  var money = Object.keys(col.moneys || {}).map(function (id) { var x = col.moneys[id];
    return [x.date || "", x.kind === "in" ? "Thu" : "Chi", +x.amount || 0, x.note || x.cat || "", x.pot || ""]; })
    .sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
  view_("Thu chi", ["Ngày", "Loại", "Số tiền", "Nội dung", "Quỹ"], money);
  var dues = Object.keys(col.dues || {}).map(function (id) { var x = col.dues[id]; return [x.mo || "", name(x.m), +x.amount || 0]; })
    .sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1])); });
  view_("Hội phí", ["Tháng", "Thành viên", "Đã đóng"], dues);
}
function view_(name, head, rows) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold");
  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  sh.setFrozenRows(1);
}
