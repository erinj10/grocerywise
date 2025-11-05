import { sendEmail } from "./emailService.js";

// sendEmailFun supports both calling styles:
// 1) sendEmailFun(to, subject, text, html)
// 2) sendEmailFun({ to, subject, text, html }) or sendEmailFun({ sendTo, subject, ... })
const sendEmailFun = async (arg1, subject, text, html) => {
    let toAddr = null;
    // object-style call: sendEmailFun({ sendTo: email, subject, text, html })
    if (typeof arg1 === 'object' && arg1 !== null) {
        toAddr = arg1.to || arg1.sendTo;
        subject = arg1.subject || subject;
        text = arg1.text || text;
        html = arg1.html || html;
    } else {
        // positional-style call: sendEmailFun(to, subject, text, html)
        toAddr = arg1;
    }

    if (!toAddr) {
        console.error('sendEmailFun: missing recipient address (to)');
        return false;
    }

    const result = await sendEmail({ to: toAddr, subject, text, html });
    return !!(result && result.success);
};

export default sendEmailFun;
