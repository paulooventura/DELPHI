/**
 * Agon signup emails. Google Apps Script web app, owned by contact@pauloventura.org.
 * Sends from agon@pauloventura.org (an alias of contact@, also listed in Gmail → Settings → Accounts → Send mail as).
 *
 * The database posts a one-time ticket here for each new enrollment
 * (supabase/migrations/20261222000000_agon_mail.sql). This script trades the ticket for the
 * details, then sends (1) an alert to Paulo and (2) a short confirmation to the person.
 * A made-up or used ticket does nothing. The key below is the public one the app already ships.
 *
 * SETUP: paste this file and appsscript.json → run `setup` once and approve → Deploy → Web app
 * (Execute as: Me, Access: Anyone) → put the /exec URL in public.agon_mail_config.
 * After an edit: Deploy → Manage deployments → edit → New version.
 */

var ALERT_TO = 'contact@pauloventura.org';
var FROM = 'agon@pauloventura.org';
var SUPABASE_URL = 'https://ookjqagkelkoggpqwbti.supabase.co';
var SUPABASE_PUBLIC_KEY = 'sb_publishable_bxwxlcOcIzDILRK6KHcfcQ_0BpVeha-';
var KINDS = { venue: 'Venue', investor: 'Backer', promoter: 'Promoter', role: 'Crew', client: 'Client' };

/** Run once from the editor: approves the permissions and sends Paulo one test email. */
function setup() {
  send_(ALERT_TO, 'Agon email is set up', ['Signup alerts will arrive here, from ' + FROM + '.']);
}

function doPost(e) {
  var token = '';
  try { token = String(JSON.parse(e.postData.contents).token || ''); } catch (err) {}
  if (!/^[0-9a-f-]{36}$/i.test(token)) return done_(false);

  var r = claim_(token);
  if (!r) return done_(false);

  try { alert_(r); } catch (err) { console.error('alert failed: ' + err); }
  if (r.confirm) {
    try { confirm_(r); } catch (err) { console.error('confirmation failed: ' + err); }
  }
  return done_(true);
}

function doGet() { return done_(false); }

function claim_(token) {
  var res = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/agon_mail_claim', {
    method: 'post',
    contentType: 'application/json',
    headers: { apikey: SUPABASE_PUBLIC_KEY },
    payload: JSON.stringify({ p_token: token }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    console.error('claim failed: ' + res.getResponseCode());
    return null;
  }
  return JSON.parse(res.getContentText());
}

function alert_(r) {
  var kind = KINDS[r.kind] || r.kind;
  send_(ALERT_TO, 'Agon signup: ' + kind + ', ' + r.display_name, [
    'New ' + kind.toLowerCase() + ' signup, waiting for your review.',
    '',
    'Name: ' + r.display_name,
    'City: ' + r.city,
    r.headline ? 'About: ' + r.headline : null,
    'Email: ' + r.contact_email,
    r.files ? 'Certificate files: ' + r.files : null,
    '',
    'Approve or reject: https://delphi.pauloventura.org/admin'
  ]);
}

/** Fixed words only. Nothing typed into the form is repeated, so the form can't be used to send spam. */
function confirm_(r) {
  send_(r.contact_email, 'We got your Agon signup', [
    'Thanks for signing up for Agon. Your signup arrived, and a person will review it.',
    '',
    'We will write to this address when it is approved, or if we have a question. Your email and phone stay private.',
    '',
    'Agon introduces people. Any agreement, and any pay, is between you and them.',
    'The rules: https://delphi.pauloventura.org/agonrules',
    '',
    'If this was not you, or you want your entry removed, reply to this email.'
  ]);
}

function send_(to, subject, lines) {
  to = String(to).trim();
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+$/.test(to)) throw new Error('bad address');
  var body = lines.filter(function (l) { return l !== null; }).join('\r\n');
  var raw = [
    'From: Agon <' + FROM + '>',
    'To: <' + to + '>',
    'Subject: =?UTF-8?B?' + b64_(subject.replace(/\s+/g, ' ').slice(0, 120)) + '?=',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64_(body).replace(/(.{76})/g, '$1\r\n')
  ].join('\r\n');
  Gmail.Users.Messages.send({ raw: Utilities.base64EncodeWebSafe(raw) }, 'me');
}

function b64_(s) { return Utilities.base64Encode(s, Utilities.Charset.UTF_8); }

function done_(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}
