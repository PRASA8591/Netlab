export type OtpEmailPurpose = 'register' | 'password_reset';

export interface RenderedOtpEmail {
  subject: string;
  htmlBody: string;
  textBody: string;
  senderName: string;
  senderEmail: string;
}

export const NETLAB_SENDER_NAME = 'PrasaTek NetLab';
export const NETLAB_SENDER_EMAIL = 'prasateksystemsolutions8591@gmail.com';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates branded, responsive, dark/light-compatible HTML + plain-text email payloads
 * for Registration Verification and Password Reset OTP emails.
 * Contains zero external image dependencies so clients render reliably with images blocked.
 */
export function buildOtpEmail(params: {
  purpose: OtpEmailPurpose;
  otp: string;
  recipientName?: string;
  expiresInMinutes?: number;
  lang?: 'en' | 'si';
}): RenderedOtpEmail {
  const { purpose, otp, recipientName, expiresInMinutes = 5, lang = 'en' } = params;
  const safeOtp = escapeHtml(otp);
  const spacedOtp = safeOtp.split('').join(' ');
  const safeName = escapeHtml((recipientName || '').trim() || 'Network Learner');
  const isRegister = purpose === 'register';

  const subject = isRegister
    ? 'Verify Your PrasaTek NetLab Account'
    : 'Reset Your PrasaTek NetLab Password';

  const heading = isRegister
    ? lang === 'si'
      ? 'ඔබගේ PrasaTek NetLab ගිණුම සත්‍යාපනය කරන්න'
      : 'Verify Your Email Address'
    : lang === 'si'
    ? 'ඔබගේ PrasaTek NetLab මුරපදය නැවත සකසන්න'
    : 'Password Reset Verification';

  const intro = isRegister
    ? lang === 'si'
      ? `ආයුබෝවන් ${safeName}, PrasaTek NetLab හි ලියාපදිංචි වීමට ස්තූතියි. ඔබගේ ගිණුම සක්‍රීය කිරීම සඳහා පහත ඉලක්කම් 6 ක සත්‍යාපන කේතය ඇතුළත් කරන්න.`
      : `Hello ${safeName}, thank you for registering with PrasaTek NetLab. Enter the 6-digit verification code below to verify your email address and activate your student account.`
    : lang === 'si'
    ? `ආයුබෝවන් ${safeName}, ඔබගේ PrasaTek NetLab ගිණුමේ මුරපදය නැවත සැකසීම සඳහා ඉල්ලීමක් අපට ලැබී ඇත. ඉදිරියට යාමට පහත ඉලක්කම් 6 ක කේතය භාවිතා කරන්න.`
    : `Hello ${safeName}, we received a request to reset the password for your PrasaTek NetLab account. Enter the 6-digit verification code below to continue.`;

  const expiryNotice =
    lang === 'si'
      ? `මෙම කේතය මිනිත්තු ${expiresInMinutes} කින් කල් ඉකුත් වේ. එක් වරක් පමණක් භාවිතා කළ හැක.`
      : `This code expires in ${expiresInMinutes} minutes and can only be used once.`;

  const securityWarning =
    lang === 'si'
      ? 'ආරක්ෂක අවවාදය: මෙම කේතය කිසිවෙකු සමඟ බෙදා නොගන්න. PrasaTek System Solutions කිසි විටෙක දුරකථනයෙන් හෝ පණිවිඩයකින් ඔබගේ OTP කේතය ඉල්ලා නොසිටී. ඔබ මෙම ඉල්ලීම සිදු නොකළේ නම්, මෙම ඊමේල් පණිවිඩය නොසලකා හරින්න.'
      : 'Security Warning: Never share this code with anyone. PrasaTek System Solutions will never ask for your verification code. If you did not request this email, you can safely ignore it — your account remains secure.';

  const actionLabel = isRegister
    ? 'ACCOUNT VERIFICATION CODE'
    : 'PASSWORD RESET CODE';

  const textBody = [
    'PrasaTek NetLab — PrasaTek System Solutions',
    '==========================================',
    '',
    isRegister
      ? 'Verify Your PrasaTek NetLab Account'
      : 'Reset Your PrasaTek NetLab Password',
    '',
    isRegister
      ? `Hello ${recipientName?.trim() || 'Network Learner'},`
      : `Hello ${recipientName?.trim() || 'Network Learner'},`,
    '',
    isRegister
      ? 'Enter the 6-digit verification code below to verify your email and finish creating your account:'
      : 'Enter the 6-digit verification code below to verify your request and reset your password:',
    '',
    `    ${otp}`,
    '',
    `Expiration: This code expires in ${expiresInMinutes} minutes and is valid for one-time use only.`,
    '',
    'Security Warning: Never share this verification code with anyone. If you did not request this, please ignore this message.',
    '',
    '---',
    'PrasaTek NetLab | https://netlab.prasatek.lk',
    `Sent by ${NETLAB_SENDER_NAME} (${NETLAB_SENDER_EMAIL})`,
  ].join('\n');

  const htmlBody = `<!DOCTYPE html>
<html lang="${lang === 'si' ? 'si' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#0f172a;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:#1e293b;border:1px solid #334155;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 20px 32px;background-color:#0b1220;border-bottom:1px solid #334155;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td>
                    <span style="display:inline-block;padding:6px 12px;border-radius:8px;background-color:#0284c7;color:#ffffff;font-weight:700;font-size:14px;letter-spacing:0.5px;">PrasaTek NetLab</span>
                    <div style="margin-top:8px;font-size:12px;color:#94a3b8;letter-spacing:0.3px;">PrasaTek System Solutions &bull; Network &amp; CCTV Simulation Platform</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;color:#f8fafc;">${heading}</h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.65;color:#cbd5e1;">${intro}</p>

              <!-- OTP Box -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px 0;">
                <tr>
                  <td align="center" style="background-color:#0f172a;border:2px solid #0ea5e9;border-radius:12px;padding:22px 16px;">
                    <div style="font-size:11px;font-weight:600;letter-spacing:1.8px;color:#38bdf8;margin-bottom:10px;">${actionLabel}</div>
                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:36px;font-weight:800;letter-spacing:8px;color:#f8fafc;line-height:1.1;">${spacedOtp}</div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px 0;font-size:13px;line-height:1.5;color:#7dd3fc;text-align:center;font-weight:600;">
                &#9201; ${escapeHtml(expiryNotice)}
              </p>

              <!-- Security Warning -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="background-color:#172033;border-left:4px solid #f59e0b;border-radius:6px;padding:14px 16px;">
                    <p style="margin:0;font-size:12px;line-height:1.55;color:#fde68a;">${escapeHtml(securityWarning)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;background-color:#0b1220;border-top:1px solid #334155;font-size:11px;line-height:1.6;color:#64748b;text-align:center;">
              <div>Sent automatically by <strong style="color:#94a3b8;">${NETLAB_SENDER_NAME}</strong> (${NETLAB_SENDER_EMAIL})</div>
              <div style="margin-top:4px;">
                <a href="https://netlab.prasatek.lk" style="color:#38bdf8;text-decoration:none;">https://netlab.prasatek.lk</a>
                &nbsp;&bull;&nbsp; &copy; ${new Date().getUTCFullYear()} PrasaTek System Solutions
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    htmlBody,
    textBody,
    senderName: NETLAB_SENDER_NAME,
    senderEmail: NETLAB_SENDER_EMAIL,
  };
}
