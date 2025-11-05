const VerificationEmail = (displayName, otp, email) => {
  const year = new Date().getFullYear();
  const client = process.env.CLIENT_URL || 'http://localhost:5173';
  const verifyLink = `${client.replace(/\/$/, '')}/verify?email=${encodeURIComponent(email || '')}&otp=${encodeURIComponent(otp)}`;
  // Modern, responsive email template. Keep styles conservative for email client compatibility.
  return `<!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Verify your email</title>
    <style>
      /* Basic reset */
      body { margin:0; padding:0; background:#f5f7fb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial; color:#111; }
      .wrapper { width:100%; padding:24px 16px; box-sizing:border-box; }
      .card { max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; box-shadow:0 6px 18px rgba(10,20,40,0.08); overflow:hidden; }
      .header { background: linear-gradient(90deg,#0ea5a0,#06b6d4); padding:22px 24px; color:#fff; }
      .brand { font-weight:700; font-size:20px; letter-spacing:0.2px; }
      .content { padding:28px 24px; }
      h1 { margin:0 0 12px 0; font-size:20px; }
      p { margin:0 0 12px 0; color:#556; line-height:1.45; }
      .otp-box { display:flex; align-items:center; justify-content:center; gap:12px; margin:18px 0; }
      .otp { background:#f1fbfb; border:1px solid #dff3f4; padding:14px 20px; border-radius:10px; font-weight:700; font-size:22px; letter-spacing:3px; color:#004d40; }
      .btn { display:inline-block; background:#06b6d4; color:#fff; padding:12px 18px; border-radius:8px; text-decoration:none; font-weight:600; }
      .muted { color:#8b95a1; font-size:13px; }
      .footer { padding:18px 24px; background:#fafbfd; color:#8b95a1; font-size:13px; text-align:center; }
      @media (max-width:420px){ .otp { font-size:20px; padding:12px 16px; } .content { padding:18px 16px } }
    </style>
  </head>
  <body>
    <div class="wrapper">
      <div class="card" role="article" aria-labelledby="verify-heading">
        <div class="header">
          <div class="brand">GroceryWise</div>
        </div>
        <div class="content">
          <h1 id="verify-heading">Verify your email</h1>
          <p>Hi ${displayName || 'there'},</p>
          <p>Thanks for creating an account. Use the verification code below to complete your sign up. This code will expire in 10 minutes.</p>

          <div class="otp-box" aria-hidden="false">
            <div class="otp" role="status" aria-label="Your verification code">${otp}</div>
          </div>

          <p>If the button below doesn't work, enter the code in the app.</p>
          <p><a class="btn" href="${verifyLink}">Verify account</a></p>

          <hr style="border:none;border-top:1px solid #f0f3f6;margin:18px 0">
          <p class="muted">If you didn't request this, you can safely ignore this email. For help, reply to this message.</p>
        </div>
        <div class="footer">&copy; ${year} GroceryWise — All rights reserved</div>
      </div>
    </div>
  </body>
  </html>`;
}

const PasswordResetEmail = (displayName, otp, email) => {
  const year = new Date().getFullYear();
  const client = process.env.CLIENT_URL || 'http://localhost:5173';
  // Point the button to the server verify endpoint so a single click from an email client
  // will validate the OTP server-side and then redirect to the client reset page with a short-lived reset token.
  // Prefer an explicit SERVER_URL for the backend. If not set, default to localhost:8000
  const serverBase = (process.env.SERVER_URL || 'http://localhost:8000').replace(/\/$/, '');
  const resetLink = `${serverBase}/api/user/verify-reset-link?email=${encodeURIComponent(email || '')}&otp=${encodeURIComponent(otp)}&mode=forgot`;
  return `<!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Reset your password</title>
    <style>
      body { margin:0; padding:0; background:#f5f7fb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial; color:#111; }
      .wrapper { width:100%; padding:24px 16px; box-sizing:border-box; }
      .card { max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; box-shadow:0 6px 18px rgba(10,20,40,0.08); overflow:hidden; }
      .header { background: linear-gradient(90deg,#f97316,#ef4444); padding:22px 24px; color:#fff; }
      .brand { font-weight:700; font-size:20px; letter-spacing:0.2px; }
      .content { padding:28px 24px; }
      h1 { margin:0 0 12px 0; font-size:20px; }
      p { margin:0 0 12px 0; color:#556; line-height:1.45; }
      .otp-box { display:flex; align-items:center; justify-content:center; gap:12px; margin:18px 0; }
      .otp { background:#fff6f6; border:1px solid #ffe6e6; padding:14px 20px; border-radius:10px; font-weight:700; font-size:22px; letter-spacing:3px; color:#7f1d1d; }
      .btn { display:inline-block; background:#ef4444; color:#fff; padding:12px 18px; border-radius:8px; text-decoration:none; font-weight:600; }
      .muted { color:#8b95a1; font-size:13px; }
      .footer { padding:18px 24px; background:#fff6f6; color:#8b95a1; font-size:13px; text-align:center; }
      @media (max-width:420px){ .otp { font-size:20px; padding:12px 16px; } .content { padding:18px 16px } }
    </style>
  </head>
  <body>
    <div class="wrapper">
      <div class="card" role="article" aria-labelledby="reset-heading">
        <div class="header">
          <div class="brand">GroceryWise</div>
        </div>
        <div class="content">
          <h1 id="reset-heading">Reset your password</h1>
          <p>Hi ${displayName || 'there'},</p>
          <p>We received a request to reset the password for your account. If you requested this reset, you can either click the button below or use the one-time code shown. This link and code will expire in 10 minutes.</p>

          <div class="otp-box" aria-hidden="false">
            <div class="otp" role="status" aria-label="Your password reset code">${otp}</div>
          </div>

          <p><a class="btn" href="${resetLink}">Reset password</a></p>

          <hr style="border:none;border-top:1px solid #fef2f2;margin:18px 0">
          <p class="muted">If you didn't request this, you can safely ignore this email. For help, reply to this message.</p>
        </div>
        <div class="footer">&copy; ${year} GroceryWise — All rights reserved</div>
      </div>
    </div>
  </body>
  </html>`;
}

// Account-initiated password change email (sent when a logged-in user requests a change
// from the My Account page). This template emphasizes the account context and includes
// the same reset link but slightly different copy and styling.
const PasswordResetAccountEmail = (displayName, otp, email) => {
  const year = new Date().getFullYear();
  const client = process.env.CLIENT_URL || 'http://localhost:5173';
  const serverBaseAcct = (process.env.SERVER_URL || 'http://localhost:8000').replace(/\/$/, '');
  const resetLink = `${serverBaseAcct}/api/user/verify-reset-link?email=${encodeURIComponent(email || '')}&otp=${encodeURIComponent(otp)}&mode=account`;
  return `<!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Confirm password change</title>
    <style>
      body { margin:0; padding:0; background:#f5f7fb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial; color:#111; }
      .wrapper { width:100%; padding:24px 16px; box-sizing:border-box; }
      .card { max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; box-shadow:0 6px 18px rgba(10,20,40,0.08); overflow:hidden; }
      .header { background: linear-gradient(90deg,#0ea5a0,#06b6d4); padding:22px 24px; color:#fff; }
      .brand { font-weight:700; font-size:20px; letter-spacing:0.2px; }
      .content { padding:28px 24px; }
      h1 { margin:0 0 12px 0; font-size:20px; }
      p { margin:0 0 12px 0; color:#556; line-height:1.45; }
      .note { background:#f0f9f4; border:1px solid #daf7e9; padding:12px; border-radius:8px; color:#065f46; }
      .btn { display:inline-block; background:#06b6d4; color:#fff; padding:12px 18px; border-radius:8px; text-decoration:none; font-weight:600; }
      .muted { color:#8b95a1; font-size:13px; }
      .footer { padding:18px 24px; background:#f8fafc; color:#8b95a1; font-size:13px; text-align:center; }
      @media (max-width:420px){ .content { padding:18px 16px } }
    </style>
  </head>
  <body>
    <div class="wrapper">
      <div class="card" role="article" aria-labelledby="account-reset-heading">
        <div class="header">
          <div class="brand">GroceryWise</div>
        </div>
        <div class="content">
          <h1 id="account-reset-heading">Confirm password change</h1>
          <p>Hi ${displayName || 'there'},</p>
          <p>We received a request to change your password from your account settings. For security, please confirm the change by clicking the button below. This link will expire in 10 minutes.</p>

          <div class="note">If you did not request this from your account, please ignore this message or contact support immediately.</div>

          <p style="margin-top:16px;"><a class="btn" href="${resetLink}">Confirm password change</a></p>

          <hr style="border:none;border-top:1px solid #eef2f7;margin:18px 0">
          <p class="muted">If you need help, reply to this message or contact support.</p>
        </div>
        <div class="footer">&copy; ${year} GroceryWise — All rights reserved</div>
      </div>
    </div>
  </body>
  </html>`;
}

const PasswordChangedEmail = (displayName, email) => {
  const year = new Date().getFullYear();
  return `<!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Password changed</title>
    <style>
      body { margin:0; padding:0; background:#f5f7fb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial; color:#111; }
      .wrapper { width:100%; padding:24px 16px; box-sizing:border-box; }
      .card { max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; box-shadow:0 6px 18px rgba(10,20,40,0.08); overflow:hidden; }
      .header { background: linear-gradient(90deg,#374151,#1f2937); padding:22px 24px; color:#fff; }
      .brand { font-weight:700; font-size:20px; letter-spacing:0.2px; }
      .content { padding:28px 24px; }
      h1 { margin:0 0 12px 0; font-size:20px; }
      p { margin:0 0 12px 0; color:#556; line-height:1.45; }
      .muted { color:#8b95a1; font-size:13px; }
      .footer { padding:18px 24px; background:#f8fafc; color:#8b95a1; font-size:13px; text-align:center; }
      @media (max-width:420px){ .content { padding:18px 16px } }
    </style>
  </head>
  <body>
    <div class="wrapper">
      <div class="card" role="article" aria-labelledby="changed-heading">
        <div class="header">
          <div class="brand">GroceryWise</div>
        </div>
        <div class="content">
          <h1 id="changed-heading">Your password was changed</h1>
          <p>Hi ${displayName || 'there'},</p>
          <p>This is a confirmation that the password for the account ${email || ''} was recently changed.</p>
          <p>If you made this change, no further action is required. If you did not, please reset your password immediately or contact support.</p>
          <hr style="border:none;border-top:1px solid #eef2f7;margin:18px 0">
          <p class="muted">If you need help, reply to this message or contact support.</p>
        </div>
        <div class="footer">&copy; ${year} GroceryWise — All rights reserved</div>
      </div>
    </div>
  </body>
  </html>`;
}

export { VerificationEmail, PasswordResetEmail, PasswordResetAccountEmail, PasswordChangedEmail };
