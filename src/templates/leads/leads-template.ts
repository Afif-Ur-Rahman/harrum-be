interface LeadTemplate {
  name: string;
  phone?: string;
  message?: string;
  brandName?: string;
}

const BRAND = {
  pageBg: "#020617",
  cardBg: "#0f172a",
  panelBg: "#1e293b",
  accent: "#06b6d4",
  accentAlt: "#d946ef",
  gradient: "linear-gradient(90deg,#06b6d4 0%,#3b82f6 50%,#d946ef 100%)",
  headingText: "#ffffff",
  bodyText: "#cbd5e1",
  mutedText: "#94a3b8",
  divider: "rgba(255,255,255,0.1)",
};

export const sanitize = (value?: string) => value?.replace(/[<>]/g, "") ?? "";

export const leadTemplate = (options: LeadTemplate) => {
  const {
    name,
    phone = "Not provided",
    message = "No message provided",
    brandName = "Harrum Cloth House",
  } = options;

  const safeName = sanitize(name);
  const safePhone = sanitize(phone);
  const safeMessage = sanitize(message).replace(/\n/g, "<br>");

  const previewText = `New Lead Received: ${safeName} (${safePhone})`;

  return `
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charSet="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>New Lead - ${brandName}</title>
      <style>
        @media (max-width: 600px) {
          .card { padding: 24px !important; }
          .pad { padding: 20px !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background:${BRAND.pageBg};font-family:'Inter', 'Segoe UI', sans-serif;color:${BRAND.headingText};">
      <span style="display:none !important;visibility:hidden;opacity:0;height:0;width:0;mso-hide:all;">
        ${previewText}
      </span>

      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="padding:32px 16px;background:${BRAND.pageBg};">
        <tr>
          <td align="center">
            <table class="card" width="100%" style="max-width:560px;background:${BRAND.cardBg};border:1px solid ${BRAND.divider};border-radius:24px;overflow:hidden;padding:0;box-shadow:0 24px 48px rgba(0,0,0,0.45);">

              <!-- Gradient top bar (solid cyan fallback) -->
              <tr>
                <td bgcolor="${BRAND.accent}" style="height:6px;line-height:6px;font-size:0;background:${BRAND.gradient};">&nbsp;</td>
              </tr>

              <tr>
                <td style="padding:20px;">

                  <!-- Brand bar -->
                  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="padding-bottom:28px;border-bottom:1px solid ${BRAND.divider};">
                    <tr>
                      <td align="left">
                        <span style="font-size:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${BRAND.accent};">
                          ${brandName}
                        </span>
                      </td>
                      <td align="right" style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.mutedText};">
                        New Lead
                      </td>
                    </tr>
                  </table>

                  <!-- Header -->
                  <div style="text-align:left;padding:20px 0 8px 0;">
                    <h1 style="margin:0;font-size:26px;font-weight:700;letter-spacing:0.5px;color:${BRAND.headingText};">
                      You&rsquo;ve got a new inquiry
                    </h1>
                    <p style="margin:10px 0 0 0;color:${BRAND.bodyText};font-size:15px;line-height:1.6;">
                      A new potential customer has reached out through the Harrum Cloth House website.
                    </p>
                  </div>

                  <!-- Lead details -->
                  <div style="padding:20px 0;">
                    <table class="pad" width="100%" border="0" cellspacing="0" cellpadding="0" style="background:${BRAND.panelBg};border:1px solid ${BRAND.divider};border-left:3px solid ${BRAND.accent};border-radius:16px;padding:28px;">
                      <tr>
                        <td style="padding-bottom:18px;">
                          <p style="margin:0 0 4px 0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.mutedText};">Name</p>
                          <p style="margin:0;font-size:16px;font-weight:600;color:${BRAND.headingText};">${safeName}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:18px;border-top:1px solid ${BRAND.divider};padding-top:18px;">
                          <p style="margin:0 0 4px 0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.mutedText};">Phone</p>
                          <p style="margin:0;font-size:16px;font-weight:600;">
                            <a href="tel:${safePhone}" style="color:${BRAND.accent};text-decoration:none;">${safePhone}</a>
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="border-top:1px solid ${BRAND.divider};padding-top:18px;">
                          <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.mutedText};">Message</p>
                          <p style="margin:0;color:${BRAND.bodyText};font-size:15px;line-height:1.7;">${safeMessage}</p>
                        </td>
                      </tr>
                    </table>
                  </div>

                  <!-- Next steps -->
                  <div style="padding-bottom:28px;">
                    <p style="margin:0 0 12px 0;font-size:15px;font-weight:600;color:${BRAND.headingText};">
                      Recommended next steps
                    </p>
                    <table border="0" cellspacing="0" cellpadding="0">
                      <tr><td style="padding:4px 0;color:${BRAND.bodyText};font-size:14px;line-height:1.7;"><span style="color:${BRAND.accent};">&#8226;</span>&nbsp; Contact them within 24 hours for best conversion.</td></tr>
                      <tr><td style="padding:4px 0;color:${BRAND.bodyText};font-size:14px;line-height:1.7;"><span style="color:${BRAND.accent};">&#8226;</span>&nbsp; Review the full details in the Leads section.</td></tr>
                      <tr><td style="padding:4px 0;color:${BRAND.bodyText};font-size:14px;line-height:1.7;"><span style="color:${BRAND.accent};">&#8226;</span>&nbsp; Mark as contacted once you&rsquo;ve followed up.</td></tr>
                    </table>
                  </div>

                  <!-- Footer -->
                  <div style="padding-top:20px;border-top:1px solid ${BRAND.divider};font-size:12px;color:${BRAND.mutedText};text-align:center;">
                    &copy; ${new Date().getFullYear()} ${brandName}. All rights reserved.
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;
};
