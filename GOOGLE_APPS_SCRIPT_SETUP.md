# Google Apps Script Email OTP Setup Guide — PrasaTek NetLab

This guide walks you through deploying the secure email delivery gateway for **PrasaTek NetLab** using the dedicated sender account **`prasateksystemsolutions8591@gmail.com`**.

> **Security Notice:** Never enter, hardcode, or commit the Gmail account password anywhere. Google Apps Script authorizes sending through Google's official OAuth consent dialog when you run/deploy the script as that account.

---

## Step 1: Sign In & Open Google Apps Script
1. Sign in to Google using **`prasateksystemsolutions8591@gmail.com`**.
2. Open [https://script.google.com](https://script.google.com).

## Step 2: Create a New Project
1. Click **New project**.
2. Click **Untitled project** at the top and rename it to:
   ```
   PrasaTek NetLab Email Gateway
   ```

## Step 3: Add the Email Delivery Script
1. Open the default `Code.gs` file in the editor.
2. Delete any placeholder `function myFunction() {}` code.
3. Copy the entire contents of `google-apps-script/Code.gs` from this repository and paste it into `Code.gs`.
4. Press **Ctrl + S** (or **Cmd + S**) to save.

## Step 4: Configure the Shared Secret Securely
1. Generate a strong random shared secret (at least 32 random bytes / 64 hex characters) locally using Node.js or OpenSSL:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Generate a **second, separate** random secret for `OTP_HASH_SECRET` in Vercel:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. In Google Apps Script, click the **Project Settings** gear icon (left sidebar).
3. Scroll down to **Script Properties** and click **Add script property**.
4. Enter:
   - **Property:** `SHARED_SECRET`
   - **Value:** *(paste your first generated 64-character secret)*
5. Click **Save script properties**.

> Never paste `SHARED_SECRET` inside `Code.gs` or any GitHub file.

## Step 5: Authorize Gmail Access (First Test)
1. Return to the **Editor** view (`<>`).
2. In the function dropdown at the top toolbar, select **`testSendSelf`**.
3. Click **Run**.
4. Click **Review permissions** → choose **`prasateksystemsolutions8591@gmail.com`**.
5. If Google shows *"Google hasn't verified this app"*, click **Advanced** → **Go to PrasaTek NetLab Email Gateway (unsafe)** → **Allow**.
6. Check the inbox of `prasateksystemsolutions8591@gmail.com` for **"PrasaTek NetLab Email Gateway Test"**.

## Step 6: Deploy as a Web App
1. Click **Deploy** (top right) → **New deployment**.
2. Click the gear icon next to **Select type** → choose **Web app**.
3. Configure deployment settings carefully:
   - **Description:** `PrasaTek NetLab OTP Email Gateway v1`
   - **Execute as:** **`Me (prasateksystemsolutions8591@gmail.com)`**
   - **Who has access:** **`Anyone`** *(required so Vercel's server can POST to it; requests without the valid `SHARED_SECRET` are immediately rejected)*
4. Click **Deploy**.

## Step 7: Copy the Web App Deployment URL
1. Copy the generated **Web app URL**. It looks like:
   ```
   https://script.google.com/macros/s/AKfycb.../exec
   ```
2. Keep this URL strictly for server-side configuration.

## Step 8: Add the URL to Vercel Environment Variables
1. Open your Vercel project dashboard → **Settings** → **Environment Variables**.
2. Add:
   - **Key:** `GOOGLE_APPS_SCRIPT_URL`
   - **Value:** `https://script.google.com/macros/s/.../exec`
   - **Environments:** Production, Preview, Development
3. **Do NOT** prefix with `VITE_`.

## Step 9: Add the Shared Secret & OTP Hash Secret to Vercel
Add both server-only variables in Vercel → **Settings** → **Environment Variables**:
- **Key:** `GOOGLE_APPS_SCRIPT_SHARED_SECRET`
  - **Value:** *(exact same secret stored in Apps Script `SHARED_SECRET`)*
- **Key:** `OTP_HASH_SECRET`
  - **Value:** *(your second unique 64-character random secret for HMAC-SHA256 OTP hashing)*
- Confirm **`FIREBASE_SERVICE_ACCOUNT_JSON`** is also set for Firebase project `netlab-7c157`.
- **Redeploy** the Vercel project so the new environment variables take effect.

## Step 10: Test Email Delivery
1. Verify the Apps Script health check directly in a browser:
   ```
   GET https://script.google.com/macros/s/.../exec
   ```
   Expected response:
   ```json
   {
     "ok": true,
     "service": "PrasaTek NetLab Email Gateway",
     "configured": true,
     "quotaAvailable": true
   }
   ```
2. Open `https://netlab.prasatek.lk` → click **Sign In** → **Register** → enter a real email address you own and click **Create Account** to confirm the 6-digit OTP email arrives from **PrasaTek NetLab** (`prasateksystemsolutions8591@gmail.com`).
3. Verify the **Reset** (Forgot Password) tab also delivers a branded reset code email.

*(Never expose your shared secret in browser dev tools or frontend code.)*

## Step 11: Checking Apps Script Execution Logs
1. Open your Apps Script project → click **Executions** (clock/list icon in the left sidebar).
2. Inspect each `doPost` run for:
   - `Sent email purpose=register status=sent`
   - `Sent email purpose=password_reset status=sent`
   - `Rejected unauthorized email request` *(indicates secret mismatch)*
   - `Rate limit hit` *(indicates cooldown or hourly limit triggered)*
   - `Gmail daily sending quota exhausted`
3. Note that `Code.gs` **never logs OTP codes, email bodies, or `SHARED_SECRET`**.

## Step 12: Troubleshooting Gmail Sending Limits & Authorization
| Issue | Cause | Fix |
| --- | --- | --- |
| `unauthorized` | `SHARED_SECRET` in Apps Script does not match `GOOGLE_APPS_SCRIPT_SHARED_SECRET` in Vercel | Re-copy both values carefully with no trailing spaces/quotes and redeploy Vercel. |
| `server-misconfigured` | `SHARED_SECRET` Script Property is missing or shorter than 16 characters | Add a 32+ byte random string in Apps Script → Project Settings → Script Properties. |
| `quota-exceeded` | Standard Gmail accounts allow ~100 emails/day via Apps Script; Google Workspace accounts allow ~1,500/day | Wait 24 hours for quota reset or upgrade sender account to Google Workspace. |
| `apps-script-unreachable` / HTML returned | Deployment access is not set to **Anyone** or the `/dev` URL was used instead of `/exec` | Create a **New deployment** (Web app, Execute as: Me, Who has access: Anyone) and use the `/exec` URL. |
| Authorization expired | Account password changed or OAuth access revoked | Re-run `testSendSelf` inside Apps Script Editor to re-authorize Gmail access. |
| Code changes not live | Edited `Code.gs` without updating Web App deployment | Click **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. |

---

*PrasaTek NetLab — PrasaTek System Solutions*
