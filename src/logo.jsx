import { useState } from 'react';

// Shrinks the logo so it doesn't fill the browser's storage.
export async function readLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 400, h = img.naturalHeight || 400, k = Math.min(1, 400 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL('image/png');
    if (png.length < 300000) return png;
    // Photos are far smaller as JPG, which has no transparency, so put white behind.
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

export function LogoPicker({ id, logo, brand, onLogo, onRemove, removeLabel = 'Remove logo' }) {
  const [msg, setMsg] = useState('');
  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setMsg('');
    try { onLogo(await readLogo(file)); }
    catch (err) { console.error(err); setMsg('That image could not be read. Try a PNG or JPG.'); }
  };
  return (
    <div className="picker">
      {logo && <img className="logo framed" src={logo} alt="Your logo" />}
      <div className="row">
        <label className="btn">{logo ? 'Change logo' : 'Upload logo'}<input id={id} type="file" accept="image/*" onChange={pick} /></label>
        {!logo && brand && <button className="btn" onClick={() => { setMsg(''); onLogo(brand); }}>Use my brand logo</button>}
        {logo && <button className="btn" onClick={() => { setMsg(''); onRemove(); }}>{removeLabel}</button>}
      </div>
      <div role="alert" className="red">{msg}</div>
    </div>
  );
}
