const nodemailer = require('nodemailer');
require('dotenv').config();

// Create transport (update with real SMTP credentials when ready)
let transporter;
try {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || ''
    }
  });
} catch (err) {
  console.warn('⚠️  Email transport not configured. Set SMTP_* env vars to enable emails.');
  transporter = null;
}

const sendMail = async ({ to, subject, html, text }) => {
  if (!transporter) {
    console.warn('⚠️  Email skipped — SMTP not configured');
    return { success: false, error: 'SMTP not configured' };
  }
  try {
    const info = await transporter.sendMail({
      from: `"PlacementPro" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text
    });
    console.log(`✉️  Email sent: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error('Email error:', err.message);
    return { success: false, error: err.message };
  }
};

const sendDriveNotification = async (studentEmail, studentName, drive) => {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0f0c29;color:#fff;padding:30px;border-radius:12px;">
      <h2 style="color:#a855f7;">🎯 New Placement Drive Alert!</h2>
      <p>Hi <strong>${studentName}</strong>,</p>
      <p>You are eligible for the following drive:</p>
      <div style="background:rgba(168,85,247,0.1);border:1px solid #a855f7;border-radius:8px;padding:20px;margin:20px 0;">
        <h3 style="margin:0 0 10px;color:#c084fc;">${drive.title}</h3>
        <p style="margin:5px 0;">🏢 Company: <strong>${drive.company_name}</strong></p>
        <p style="margin:5px 0;">💰 Package: <strong>₹${(drive.salary_package/100000).toFixed(2)} LPA</strong></p>
        <p style="margin:5px 0;">📅 Deadline: <strong>${new Date(drive.application_deadline).toLocaleDateString('en-IN')}</strong></p>
      </div>
      <a href="http://localhost:5500/frontend/dashboard/student.html" 
         style="background:#a855f7;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;display:inline-block;">
        Apply Now
      </a>
      <p style="margin-top:20px;color:#9ca3af;font-size:12px;">PlacementPro — Your Career, Our Priority</p>
    </div>
  `;
  return sendMail({ to: studentEmail, subject: `🎯 New Placement Drive: ${drive.title}`, html });
};

const sendApplicationEmail = async (studentEmail, studentName, drive) => {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fdfdfd;color:#1a1a2e;padding:30px;border:1px solid #e5e7eb;border-radius:12px;">
      <h2 style="color:#8b5cf6;">🎉 Application Received!</h2>
      <p>Hi <strong>${studentName}</strong>,</p>
      <p>You have successfully applied for the following placement drive:</p>
      <div style="background:rgba(139, 92, 246, 0.05);border:1px solid #8b5cf6;border-radius:8px;padding:20px;margin:20px 0;">
        <h3 style="margin:0 0 10px;color:#6d28d9;">${drive.title}</h3>
        <p style="margin:5px 0;">🏢 Company: <strong>${drive.company_name}</strong></p>
        <p style="margin:5px 0;">💰 Package: <strong>${(drive.salary_package/100000).toFixed(2)} LPA</strong></p>
        <p style="margin:5px 0;">📅 Drive Date: <strong>${new Date(drive.drive_date).toLocaleDateString('en-IN')}</strong></p>
      </div>
      <p>Our team and the company recruiters will review your profile. You will be notified of any status updates or interview schedules.</p>
      <p style="margin-top:20px;color:#9ca3af;font-size:12px;">PlacementPro — Verified Career Identity</p>
    </div>
  `;
  return sendMail({ to: studentEmail, subject: `Application Confirmed: ${drive.title} @ ${drive.company_name}`, html });
};

module.exports = { sendMail, sendDriveNotification, sendApplicationEmail };
