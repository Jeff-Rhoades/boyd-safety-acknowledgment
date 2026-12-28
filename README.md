# Boyd Electric Handbook and Safety Acknowledgment

Mobile-first signing page for field employees. Employees open a public link, complete the three acknowledgments, and sign on screen. The app stores the signed PDF and, when email is configured, sends it to Jeff Rhoades.

## Personalized links

`/?name=Jane%20Doe&start=01/15/2027`

Name and start date stay editable. The form also works with no query parameters.

## Admin

Open `/admin` and enter the generated `HANDBOOK_ADMIN_KEY` from App Secrets.

## Email

Set `RESEND_API_KEY` or SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`). Optional: `ACK_EMAIL_FROM`, `SMTP_PORT`.

## Local development

```bash
npm install
env -u DATABASE_URL npm run dev
```
