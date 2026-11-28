import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOGO_PATH = path.resolve(__dirname, "../../../frontend/public/SmallSquareLogoJpg.jpg");

const sendEmail = async (param1, param2, param3) => {
    let email, subject, message;

    if (typeof param1 === "object" && param1 !== null) {
        ({ email, subject, message } = param1);
    } else {
        email = param1;
        subject = param2;
        message = param3;
    }

    try {
        const hasLogo = fs.existsSync(LOGO_PATH);
        const logoUrl = process.env.RENDER_EXTERNAL_URL || process.env.CLIENT_URL;
        const wrapHtml = (imgSrc) => {
            const logoHeader = imgSrc
                ? `<div style="margin-bottom:20px;text-align:center;"><img src="${imgSrc}" alt="ShopNext" style="width:72px;height:72px;border-radius:12px;object-fit:contain;" /></div>`
                : "";
            return `
              <div style="font-family:'Outfit',Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;color:#111827;">
                ${logoHeader}
                ${message}
              </div>
            `;
        };

        // 1. Brevo HTTPS API (300 free emails/day, works on Render & sends to ANY email using a verified Gmail sender)
        const brevoApiKey = process.env.BREVO_API_KEY;
        if (brevoApiKey) {
            const senderEmail = process.env.EMAIL_FROM || process.env.EMAIL_USER || process.env.GMAIL_USER || process.env.EMAIl_USER;
            if (!senderEmail) {
                console.warn("[ShopNext Email] EMAIL_FROM or EMAIL_USER is required with BREVO_API_KEY.");
                return;
            }
            const brevoLogo = logoUrl ? `${logoUrl.replace(/\/$/, "")}/SmallSquareLogoJpg.jpg` : "";
            const res = await fetch("https://api.brevo.com/v3/smtp/email", {
                method: "POST",
                headers: {
                    "api-key": brevoApiKey,
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    sender: { name: "ShopNext Support", email: senderEmail },
                    to: [{ email }],
                    subject,
                    htmlContent: wrapHtml(brevoLogo),
                }),
            });

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(`Brevo API error (${res.status}): ${errText}`);
            }

            console.log(`[ShopNext Email] Email successfully sent via Brevo to ${email}`);
            return;
        }

        // 2. Fallback to Gmail SMTP (works on localhost / environments with open SMTP)
        const user = process.env.EMAIL_USER || process.env.GMAIL_USER || process.env.EMAIl_USER;
        const pass = process.env.EMAIL_PASS || process.env.GMAIL_PASS;

        if (!user || !pass) {
            console.warn(`[ShopNext Email] Email credentials not configured. Skipping dispatch to ${email}`);
            return;
        }

        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: { user, pass },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
        });

        const mailOptions = {
            from: `"ShopNext Support" <${user}>`,
            to: email,
            subject,
            html: wrapHtml(hasLogo ? "cid:shopnext-logo" : ""),
            ...(hasLogo
                ? {
                      attachments: [
                          {
                              filename: "SmallSquareLogoJpg.jpg",
                              path: LOGO_PATH,
                              cid: "shopnext-logo",
                          },
                      ],
                  }
                : {}),
        };

        await transporter.sendMail(mailOptions);
        console.log(`[ShopNext Email] Email successfully sent to ${email}`);
    } catch (error) {
        console.error(`[ShopNext Email] Failed to send email to ${email}:`, error.message);
    }
};

export { sendEmail };
export default sendEmail;
