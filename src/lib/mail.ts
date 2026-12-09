import "server-only";
import nodemailer from "nodemailer";

// SMTP_URL works with any SMTP provider (Amazon SES, Brevo, Resend, ZeptoMail...), e.g. SES:
//   smtps://USER:PASS@email-smtp.<region>.amazonaws.com:465
// MAIL_FROM is the sender, e.g. "ردّاد <no-reply@your-domain>".
// Without SMTP_URL (local development) the message is printed to the server console.
const transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;

export async function sendMail(to: string, subject: string, text: string) {
  if (!transport) {
    if (process.env.NODE_ENV === "production") {
      console.error("[mail] SMTP_URL is not set; email not sent:", subject);
      return false;
    }
    console.log(`\n[mail:dev] to=${to}\nsubject=${subject}\n${text}\n`);
    return true;
  }
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM ?? "Raddad <no-reply@localhost>", to, subject, text });
    return true;
  } catch (err) {
    console.error("[mail] send failed:", err);
    return false;
  }
}
