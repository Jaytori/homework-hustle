/**
 * Homework Hustle — automatic sync helper (Google Apps Script)
 * Runs in YOUR Google account and passes the app's Google Calendar and
 * Google Tasks requests through, so phones never need to sign in.
 * Only calendar and tasks addresses are allowed, and only with the key below.
 */
const KEY = 'CHANGE-ME-TO-A-LONG-SECRET';   // must match "Sync key" in the app

const ALLOWED = /^https:\/\/(www\.googleapis\.com\/calendar\/v3|tasks\.googleapis\.com\/tasks\/v1)\//;

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out_({ status: 400, body: 'bad request' }); }
  if (!req || req.key !== KEY) return out_({ status: 403, body: 'wrong key' });
  if (!ALLOWED.test(req.url || '')) return out_({ status: 400, body: 'address not allowed' });
  const opts = {
    method: String(req.method || 'GET').toLowerCase(),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  };
  if (req.body) { opts.payload = req.body; opts.contentType = 'application/json'; }
  const r = UrlFetchApp.fetch(req.url, opts);
  return out_({ status: r.getResponseCode(), body: r.getContentText() });
}

function doGet() {
  return ContentService.createTextOutput('Homework Hustle sync is running ✅');
}

/** Run this once from the editor to grant access (Calendar, Tasks, internet). */
function authorize() {
  UrlFetchApp.fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=1',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  UrlFetchApp.fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=1',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  Logger.log('All set ✅');
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
