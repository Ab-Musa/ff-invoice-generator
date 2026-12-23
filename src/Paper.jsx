import { useLayoutEffect, useRef, useState } from 'react';
import { lineAmount, longDate, lookOf, money, num, payLines, quantity, taxLine, totals } from './calc.js';
import { SizedLogo } from './logo.jsx';

const WIDTH = 690;

// The finished invoice, laid out like the PDF.
export default function Paper({ inv }) {
  const t = totals(inv), k = lookOf(inv), cash = (v) => money(v, inv.currency), pay = payLines(inv);
  const lines = inv.items.filter((i) => i.desc.trim() || lineAmount(i));
  const notes = inv.showNotes && inv.notes.trim();
  return (
    <article className="paper" style={{ width: WIDTH }} aria-label="Finished invoice">
      <div className="top" style={{ background: k.headBg, color: k.headFg, borderBottom: k.line && `3px solid ${k.line}` }}>
        <div>
          {inv.logo ? <SizedLogo src={inv.logo} size={inv.logoSize} scale={0.905} /> : <span className="initial" aria-hidden="true" style={{ background: k.markBg, color: k.markFg }}>{(inv.from.trim()[0] || '?').toUpperCase()}</span>}
          <strong>{inv.from.trim() || 'Your name'}</strong>
          {inv.fromAddr.trim() && <p>{inv.fromAddr}</p>}
          {inv.fromTax.trim() && <p>{taxLine(inv.fromTax)}</p>}
        </div>
        <div className="word" style={{ color: k.wordFg }}>Invoice</div>
      </div>
      <div className="sheet">
        <div className="halves">
          <div>
            <span className="soft">Bill to</span>
            <p><b>{inv.to.trim() || 'Company name'}</b></p>
            {inv.toAddr.trim() && <p>{inv.toAddr}</p>}
            {inv.toEmail && <p>{inv.toEmail}</p>}
            {inv.toTax.trim() && <p>{taxLine(inv.toTax)}</p>}
          </div>
          <dl>
            <dt>Invoice no.</dt><dd>{inv.no || 'not set'}</dd>
            {inv.po.trim() && <><dt>PO number</dt><dd>{inv.po}</dd></>}
            <dt>Issued</dt><dd>{longDate(inv.issued)}</dd>
            <dt>Due</dt><dd><b>{longDate(inv.due)}</b></dd>
          </dl>
        </div>
        <table>
          <thead><tr><th>Description</th><th>Quantity</th><th>Price</th><th>Amount</th></tr></thead>
          <tbody>
            {lines.map((i) => <tr key={i.id}><th scope="row">{i.desc}</th><td>{quantity(i)}</td><td>{cash(num(i.rate))}</td><td><b>{cash(lineAmount(i))}</b></td></tr>)}
            {!lines.length && <tr><td className="soft">Your work appears here</td><td /><td /><td /></tr>}
          </tbody>
        </table>
        <div className="sums">
          <div><span>Subtotal</span><span>{cash(t.subtotal)}</span></div>
          {t.discount > 0 && <div><span>Discount ({num(inv.discount)}%)</span><span>-{cash(t.discount)}</span></div>}
          {t.tax > 0 && <div><span>Tax ({num(inv.tax)}%)</span><span>{cash(t.tax)}</span></div>}
          <div className="grand" style={{ borderColor: k.text }}><b>Total due</b><strong style={{ color: k.text }}>{cash(t.total)}</strong></div>
        </div>
        {(pay.length > 0 || notes) && <div className="halves foot">
          {pay.length > 0 && <div><b>Payment information</b><dl>{pay.map(([label, value]) => (label ? [<dt key={label}>{label}</dt>, <dd key={label + 1}>{value}</dd>] : <dd className="wide" key="other">{value}</dd>))}</dl></div>}
          {notes && <div><b>Notes</b><p>{inv.notes}</p></div>}
        </div>}
      </div>
    </article>
  );
}

// Shrinks the whole page to fit narrow screens, so it always looks like the PDF.
export function FittedPaper({ inv }) {
  const ref = useRef(), [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const fit = () => { const w = ref.current?.clientWidth; if (w) setZoom(Math.min(1, w / WIDTH)); };
    const watch = new ResizeObserver(fit);
    fit();
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={ref} className="fit"><div style={{ zoom }}><Paper inv={inv} /></div></div>;
}
