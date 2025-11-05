import http from 'http';
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL,
        pass: process.env.EMAIL_PASS
    },
});

// Verify SMTP transporter connectivity on startup (helps diagnose credential/connectivity issues)
transporter.verify().then(() => {
    console.log('SMTP transporter verified - ready to send emails');
}).catch((err) => {
    console.error('SMTP transporter verification failed:', err && err.message ? err.message : err);
});

async function sendEmail({ to, subject, text, html }) {
    try {
        const info = await transporter.sendMail({
            from: process.env.EMAIL,
            to,
            subject,
            text,
            html
        });
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('Error sending email:', error);
        return { success: false, error: error.message };
    }
}

export { sendEmail };