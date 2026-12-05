# EMAIL BRANDING REPORT — NET/JRF SMART ACADEMY

## 1. Branded Email Templates Created (`IMPLEMENTED`)
All 4 Supabase Auth HTML templates have been authored in `supabase/email-templates/` using Supabase's secure `{{ .ConfirmationURL }}` / `{{ .Token }}` placeholders and linking to `https://imsmarthere07.github.io/net-jrf-smart-prep/`:

1. **`supabase/email-templates/confirm-signup.html`**
   - **Subject:** `Verify your NET/JRF Smart Academy account`
   - **Includes:** Academy header, welcome message, email verification instructions, prominent **Verify My Email** CTA button (`{{ .ConfirmationURL }}`), fallback link, and academy footer.
2. **`supabase/email-templates/reset-password.html`**
   - **Subject:** `Reset your NET/JRF Smart Academy password`
   - **Includes:** Password recovery message, **Reset My Password** CTA button (`{{ .ConfirmationURL }}`), fallback link, and academy footer.
3. **`supabase/email-templates/email-change.html`**
   - **Subject:** `Confirm your new email for NET/JRF Smart Academy`
   - **Includes:** Confirmation for `{{ .NewEmail }}` with **Confirm New Email** CTA button (`{{ .ConfirmationURL }}`).
4. **`supabase/email-templates/reauthentication.html`**
   - **Subject:** `Security verification code — NET/JRF Smart Academy`
   - **Includes:** Styled one-time code box (`{{ .Token }}`).

## 2. Custom Sender Identity & SMTP Status (`BLOCKED` — Requires Owner Domain & SMTP)
- **Desired Sender Display Name:** `NET/JRF Smart Academy`
- **Why Custom SMTP Is Required:** Supabase's built-in email service sends from Supabase's default domain (`noreply@mail.app.supabase.io`) and cannot use a custom domain sender identity without **Custom SMTP** enabled in Supabase Dashboard.
- **No Fabricated Sender Address:** No sender email address has been invented or configured.
- **Owner Inputs Needed:**
  1. A domain-based sender email address you own (e.g., `no-reply@your-academy-domain.com`).
  2. SMTP credentials from a transactional provider (e.g., Resend, Brevo, Postmark, SendGrid, or Amazon SES): SMTP Host, Port (`465` or `587`), Username, and Password/API Key.
  3. DNS verification on your domain: **SPF**, **DKIM**, and **DMARC** records verified with your SMTP provider so Gmail delivers with your custom sender identity and passes authentication checks.

## 3. Steps to Apply in Supabase Dashboard
1. Open `https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/auth/templates`:
   - Paste each HTML file from `supabase/email-templates/` into **Confirm signup**, **Reset password**, **Change email address**, and **Reauthentication**, with the corresponding Subject line.
2. Open `https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/settings/auth`:
   - Enable **Custom SMTP**, set **Sender name** to `NET/JRF Smart Academy`, enter your verified domain sender email and SMTP host/port/credentials, and save.
3. Send a test signup from `https://imsmarthere07.github.io/net-jrf-smart-prep/#/login` and verify Gmail shows `NET/JRF Smart Academy` as sender and the **Verify My Email** button redirects back to `https://imsmarthere07.github.io/net-jrf-smart-prep/#/auth/callback`.

## 4. Live Delivery Verification Status
- **Templates Authored:** `IMPLEMENTED`
- **Custom Sender Identity & Gmail Delivery Test:** `BLOCKED` until the owner provides a verified domain-based sender email + SMTP credentials and pastes the templates into Supabase Dashboard.
