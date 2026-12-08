// Chạy apps-script/Code.gs trong Node với Google Sheets giả lập (bộ nhớ), phục vụ như Ứng dụng web Apps Script.
const fs = require("fs"), path = require("path"), vm = require("vm"), http = require("http"), crypto = require("crypto");
function makeSheet(name){
  const rows = [];
  const sh = {
    name, rows,
    getDataRange: () => ({getValues: () => rows.map(r => r.slice())}),
    appendRow: r => { rows.push(r.slice()); },
    getRange: (row, col, nr = 1, nc = 1) => ({
      setValues: v => { for(let i = 0; i < nr; i++) for(let j = 0; j < nc; j++){ (rows[row - 1 + i] = rows[row - 1 + i] || [])[col - 1 + j] = v[i][j]; } return sh.getRange(row, col, nr, nc); },
      setValue: v => { (rows[row - 1] = rows[row - 1] || [])[col - 1] = v; },
      setFontWeight: () => {}
    }),
    deleteRow: r => rows.splice(r - 1, 1), setFrozenRows: () => {}, clearContents: () => { rows.length = 0; }
  };
  return sh;
}
function createGas(){
  const sheets = {}, props = {}, cache = {};
  const ss = {getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet(n))};
  const ctx = {
    SpreadsheetApp: {getActiveSpreadsheet: () => ss, getUi: () => ({createMenu: () => ({addItem(){ return this; }, addToUi(){}})})},
    ContentService: {createTextOutput: s => ({content: s, setMimeType(){ return this; }}), MimeType: {JSON: "json"}},
    LockService: {getScriptLock: () => ({waitLock(){}, releaseLock(){}})},
    PropertiesService: {getScriptProperties: () => ({getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }})},
    CacheService: {getScriptCache: () => ({get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }})},
    Utilities: {getUuid: () => crypto.randomUUID()},
    Logger: {log(){}}, Date, JSON, Math, String, Error, parseInt
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../apps-script/Code.gs"), "utf8"), ctx);
  ctx.sheets = sheets;
  return ctx;
}
function serveGas(gas, port){
  return new Promise(ok => {
    const srv = http.createServer((q, r) => {
      let body = ""; q.on("data", c => body += c); q.on("end", () => {
        const res = q.method === "POST" ? gas.doPost({postData: {contents: body}}) : gas.doGet({});
        r.writeHead(200, {"content-type": "application/json", "access-control-allow-origin": "*"}); r.end(res.content);
      });
    }).listen(port, "127.0.0.1", () => ok(srv));
  });
}
module.exports = {createGas, serveGas};
