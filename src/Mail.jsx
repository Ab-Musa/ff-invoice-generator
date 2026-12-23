import { useState } from 'react';
import { longDate, money, totals } from './calc.js';
import { Area, Dialog, saveBlob } from './ui.jsx';

export async function savePdf(inv) {
  const { makePdf } = await import('./pdf.jsx');
  saveBlob(await makePdf(inv), `${inv.no} ${inv.to}`.replace(/[\\/:*?"<>|\n]+/g, '-').trim() + '.pdf');
}

const total = (inv) => money(totals(inv).total, inv.currency);

function Mail({ title, inv, first, help, action, before, children, onClose }) {
  const [to, setTo] = useState(inv.toEmail);
  const [subject, setSubject] = useState(first.subject);
  const [body, setBody] = useState(first.body);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = !before || (await before());
    setBusy(false);
    if (!ok) return;
    location.href = `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
    setOpened(true);
  };
  return (
    <Dialog title={title} onClose={onClose}>
      {opened ? children(to) : <form onSubmit={start}>
        <label>To<input className="field" type="email" required value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label>Subject<input className="field" value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
        <label>Message<Area className="field" min={7} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <p className="soft">{help}</p>
        <div className="row end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Making the PDF' : action}</button></div>
      </form>}
    </Dialog>
  );
}

export function Send({ inv, pdf, onClose, onSent }) {
  const first = {
    subject: `Invoice ${inv.no} from ${inv.from}`,
    body: `Hi ${inv.to},\n\nPlease find invoice ${inv.no}${inv.po.trim() ? ` (PO ${inv.po.trim().replace(/^PO[\s:#-]*/i, '')})` : ''} for ${total(inv)} attached. It is due by ${longDate(inv.due)}.\n\nThank you,\n${inv.from}`
  };
  return (
    <Mail title="Send invoice" inv={inv} first={first} before={pdf} onClose={onClose} action="Download PDF and open email" help="This downloads the PDF and opens the message in your email app. You attach the PDF and press send.">
      {(to) => <>
        <p>The PDF is in your downloads and your email app should be open. Attach the PDF, then send the email.</p>
        <p>If no email app opened, email the PDF to {to} yourself.</p>
        <div className="row end"><button className="btn" onClick={onClose}>Not sent yet</button><button className="btn primary" onClick={onSent}>I sent it</button></div>
      </>}
    </Mail>
  );
}

export function Remind({ inv, onClose }) {
  const first = {
    subject: `Reminder: invoice ${inv.no} from ${inv.from}`,
    body: `Hi ${inv.to},\n\nInvoice ${inv.no} for ${total(inv)} was due on ${longDate(inv.due)} and I haven't received the payment yet. Could you let me know when to expect it?\n\nIf you have already paid, please ignore this message.\n\nThank you,\n${inv.from}`
  };
  return (
    <Mail title={`Remind ${inv.to}`} inv={inv} first={first} onClose={onClose} action="Open email" help="This opens the message in your email app. Nothing is sent until you press send there.">
      {(to) => <>
        <p>Your email app should be open with the reminder ready to send.</p>
        <p>If no email app opened, email {to} yourself.</p>
        <div className="row end"><button className="btn primary" onClick={onClose}>Close</button></div>
      </>}
    </Mail>
  );
}
