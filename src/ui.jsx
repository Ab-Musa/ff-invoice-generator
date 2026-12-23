import { useEffect, useRef } from 'react';
import { COLORS } from './calc.js';

export function Dialog({ title, onClose, children }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function Confirm({ title, text, action, onYes, onClose }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="row end">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn danger" onClick={() => { onClose(); onYes(); }}>{action}</button>
      </div>
    </Dialog>
  );
}

export function Area({ value, min = 1, ...rest }) {
  return <textarea rows={Math.max(min, value.split('\n').length)} value={value} {...rest} />;
}

export const Options = ({ map }) => Object.entries(map).map(([k, v]) => <option key={k} value={k}>{v}</option>);

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function Colours({ label, value, onPick }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="swatches">
        {COLORS.map(([name, hex]) => <button type="button" key={hex} aria-label={name} title={name} aria-pressed={hex === value} style={{ background: hex }} onClick={() => onPick(hex)} />)}
        <label><input type="color" value={value} onChange={(e) => onPick(e.target.value)} />Any colour</label>
      </div>
    </fieldset>
  );
}

export const Mark = () => <span className="mark" aria-hidden="true">FF</span>;
