/**
 * PrasaTek NetLab — Secure Email OTP Delivery Service (Google Apps Script)
 * Sender Account: prasateksystemsolutions8591@gmail.com
 *
 * SETUP INSTRUCTIONS: See GOOGLE_APPS_SCRIPT_SETUP.md
 * 1. Store your shared secret in Project Settings -> Script Properties:
 *    Key:   SHARED_SECRET
 *    Value: <strong 32+ byte random string matching Vercel GOOGLE_APPS_SCRIPT_SHARED_SECRET>
 * 2. Deploy as Web App:
 *    Execute as: Me (prasateksystemsolutions8591@gmail.com)
 *    Who has access: Anyone (requests are strictly authenticated by SHARED_SECRET)
 *
 * SECURITY:
 * - Never hardcode passwords or SHARED_SECRET inside this file.
 * - Never log OTP codes, HTML email bodies, or SHARED_SECRET.
 */

var SENDER_NAME = 'PrasaTek NetLab';
var MAX_SENDS_PER_EMAIL_PER_HOUR = 6;
var MIN_COOLDOWN_SECONDS = 55;
var MAX_DAILY_QUOTA_BUFFER = 5;

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Constant-time string comparison to reduce timing side-channel exposure.
 */
function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  var lenA = a.length;
  var lenB = b.length;
  var diff = lenA ^ lenB;
  var maxLen = Math.max(lenA, lenB);
  for (var i = 0; i < maxLen; i++) {
    var ca = i < lenA ? a.charCodeAt(i) : 0;
    var cb = i < lenB ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function checkAppsScriptRateLimit(email) {
  var cache = CacheService.getScriptCache();
  var now = Date.now();
  var keyHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email)
    .map(function (byte) {
      var v = byte < 0 ? byte + 256 : byte;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('')
    .slice(0, 32);

  var cacheKey = 'otp_rl_' + keyHash;
  var raw = cache.get(cacheKey);
  var timestamps = [];
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed.filter(function (ts) {
          return typeof ts === 'number' && now - ts < 3600000;
        });
      }
    } catch (e) {
      timestamps = [];
    }
  }

  if (timestamps.length > 0) {
    var lastSent = timestamps[timestamps.length - 1];
    if (now - lastSent < MIN_COOLDOWN_SECONDS * 1000) {
      return { ok: false, error: 'Resend cooldown active. Please wait before requesting another code.' };
    }
  }

  if (timestamps.length >= MAX_SENDS_PER_EMAIL_PER_HOUR) {
    return { ok: false, error: 'Hourly email rate limit exceeded for this recipient.' };
  }

  timestamps.push(now);
  cache.put(cacheKey, JSON.stringify(timestamps), 3600);
  return { ok: true };
}

/**
 * Health check endpoint (GET returns zero sensitive data).
 */
function doGet() {
  var hasSecret = Boolean(PropertiesService.getScriptProperties().getProperty('SHARED_SECRET'));
  var remainingQuota = 0;
  try {
    remainingQuota = MailApp.getRemainingDailyQuota();
  } catch (e) {
    remainingQuota = -1;
  }
  return jsonResponse({
    ok: true,
    service: 'PrasaTek NetLab Email Gateway',
    configured: hasSecret,
    quotaAvailable: remainingQuota > MAX_DAILY_QUOTA_BUFFER,
  });
}

/**
 * Authenticated email delivery endpoint (POST from Vercel/Express backend only).
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, code: 'bad-request', error: 'Empty request body.' });
    }

    var expectedSecret = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET') || '';
    if (!expectedSecret || expectedSecret.length < 16) {
      Logger.log('[ERROR] SHARED_SECRET script property is missing or too short.');
      return jsonResponse({
        ok: false,
        code: 'server-misconfigured',
        error: 'Email gateway shared secret is not configured in Script Properties.',
      });
    }

    var payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse({ ok: false, code: 'invalid-json', error: 'Request body must be valid JSON.' });
    }

    var providedSecret =
      typeof payload.secret === 'string'
        ? payload.secret.trim()
        : typeof payload.sharedSecret === 'string'
        ? payload.sharedSecret.trim()
        : '';
    if (!providedSecret || !timingSafeEqualStr(providedSecret, expectedSecret.trim())) {
      Logger.log('[WARN] Rejected unauthorized email request (secret mismatch).');
      return jsonResponse({ ok: false, code: 'unauthorized', error: 'Unauthorized request.' });
    }

    var to = normalizeEmail(payload.to);
    var purpose = String(payload.purpose || 'register');
    var subject = String(payload.subject || '').trim().slice(0, 160);
    var textBody = String(payload.textBody || '');
    var htmlBody = String(payload.htmlBody || '');
    var senderName = String(payload.senderName || SENDER_NAME).trim().slice(0, 80) || SENDER_NAME;

    if (!isValidEmail(to)) {
      return jsonResponse({ ok: false, code: 'invalid-email', error: 'Invalid recipient email address.' });
    }

    if (purpose !== 'register' && purpose !== 'password_reset') {
      return jsonResponse({ ok: false, code: 'invalid-purpose', error: 'Unsupported email purpose.' });
    }

    if (!subject || (!textBody && !htmlBody)) {
      return jsonResponse({ ok: false, code: 'missing-content', error: 'Email subject and body are required.' });
    }

    var rl = checkAppsScriptRateLimit(to);
    if (!rl.ok) {
      Logger.log('[WARN] Rate limit hit for purpose=' + purpose);
      return jsonResponse({ ok: false, code: 'rate-limited', error: rl.error });
    }

    var remaining = MailApp.getRemainingDailyQuota();
    if (remaining <= MAX_DAILY_QUOTA_BUFFER) {
      Logger.log('[ERROR] Gmail daily sending quota exhausted.');
      return jsonResponse({
        ok: false,
        code: 'quota-exceeded',
        error: 'Daily email sending quota reached. Please try again later.',
      });
    }

    var plainText = textBody || 'Please view this message in an HTML-capable email client.';
    var mailOptions = {
      name: senderName,
      htmlBody: htmlBody || undefined,
    };

    try {
      MailApp.sendEmail(to, subject, plainText, mailOptions);
    } catch (mailErr) {
      Logger.log('[WARN] MailApp failed, attempting GmailApp fallback: ' + (mailErr && mailErr.message ? mailErr.message : String(mailErr)));
      GmailApp.sendEmail(to, subject, plainText, mailOptions);
    }

    Logger.log('[INFO] Sent email purpose=' + purpose + ' status=sent');
    return jsonResponse({
      ok: true,
      status: 'sent',
      purpose: purpose,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    Logger.log('[ERROR] Failed to deliver email: ' + (err && err.message ? err.message : String(err)));
    return jsonResponse({
      ok: false,
      code: 'delivery-failed',
      error: 'Email delivery failed on the mail gateway.',
    });
  }
}

/**
 * Manual test helper inside Apps Script Editor:
 * Sends a harmless test message (NO OTP) to the sender account itself.
 */
function testSendSelf() {
  var selfEmail = Session.getActiveUser().getEmail();
  if (!selfEmail) {
    throw new Error('Could not resolve active Gmail address. Run as prasateksystemsolutions8591@gmail.com.');
  }
  GmailApp.sendEmail(
    selfEmail,
    'PrasaTek NetLab Email Gateway Test',
    'Your Google Apps Script email gateway is authorized and working.',
    {
      name: SENDER_NAME,
      htmlBody:
        '<div style="font-family:sans-serif;padding:24px;background:#0f172a;color:#e2e8f0;border-radius:12px;">' +
        '<h2 style="color:#38bdf8;margin-top:0;">PrasaTek NetLab Gateway Verified</h2>' +
        '<p>This confirms Google Apps Script can send branded emails from <strong>' +
        selfEmail +
        '</strong>.</p></div>',
    }
  );
  Logger.log('[INFO] Test email sent successfully to ' + selfEmail);
}
