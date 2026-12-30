# Boyd Electric Handbook and Safety Acknowledgment

Mobile-first signing page for field employees. Employees open a public link, complete the three acknowledgments, and sign on screen. The app stores the signed PDF and, when email is configured, sends it to Jeff Rhoades.

## Personalized links

`/?name=Jane%20Doe&start=01/15/2027`

Name and start date stay editable. The form also works with no query parameters.

## Emergency Contact Info

`/emergency-contact?name=Jane%20Doe`

The employee name stays editable. Secondary contact fields are optional unless any one of them is filled in.

## Done confirmation

Email buttons can open a public confirmation page. Opening the link does not send mail. The employee presses Confirm, and the app emails Jeff.

`/done?n=Jane%20Doe&s=License%20renewed%20-%20Apprentice%20%2356630&t=abcdefghijklmnopqrstuvwx&k=license&r=56630%7C2026-12-30`

`n` is the employee name, `s` is the short task, and `t` is a 24-character base64url one-time token. `k` (kind) and `r` (reference) are optional. A downstream process validates the token.

## Admin

Open `/admin` and enter the generated `HANDBOOK_ADMIN_KEY` from App Secrets.

## Email

Set `RESEND_API_KEY`. With no verified domain, Resend sends from `onboarding@resend.dev` to Jeff's Resend account address. Optional override: `ACK_EMAIL_FROM`. SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_PORT`) is used only when `RESEND_API_KEY` is unset.

## Local development

```bash
npm install
env -u DATABASE_URL npm run dev
```
