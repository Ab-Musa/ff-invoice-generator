import { useState } from 'react';
import { LOGO_SIZE, logoWidth } from './calc.js';

// Shrinks the logo so it doesn't fill the browser's storage.
export async function readLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 800, h = img.naturalHeight || 800;
    const c = document.createElement('canvas'), x = c.getContext('2d');
    for (let side = 800; ; side = Math.round(side * 0.75)) {
      const k = Math.min(1, side / Math.max(w, h));
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      x.drawImage(img, 0, 0, c.width, c.height);
      const png = c.toDataURL('image/png');
      if (png.length < 300000 || side < 150) return png;
      // Photos are far smaller as JPG. That has no transparency, so see-through logos shrink instead.
      const { data } = x.getImageData(0, 0, c.width, c.height);
      let solid = true;
      for (let i = 3; i < data.length && solid; i += 4) solid = data[i] === 255;
      if (solid) return c.toDataURL('image/jpeg', 0.85);
    }
  } finally { URL.revokeObjectURL(url); }
}

// The logo at its chosen size, once its shape is known.
export function SizedLogo({ src, size, scale = 1, className = '', alt = '' }) {
  const [shape, setShape] = useState(null);
  return <img className={'logo sized ' + className} src={src} alt={alt} onLoad={(e) => setShape([e.target.naturalWidth || 1, e.target.naturalHeight || 1])} style={shape ? { width: logoWidth(...shape, size) * scale } : { visibility: 'hidden', width: 56 }} />;
}

export function LogoPicker({ id, logo, size, onSize, sized, onBrand, onLogo, onRemove, removeLabel = 'Remove logo' }) {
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
      {logo && (sized ? <SizedLogo className="framed" src={logo} size={size} alt="Your logo" /> : <img className="logo framed" src={logo} alt="Your logo" />)}
      <div className="row">
        <label className="btn">{logo ? 'Change logo' : 'Upload logo'}<input id={id} type="file" accept="image/*" onChange={pick} /></label>
        {!logo && onBrand && <button className="btn" onClick={() => { setMsg(''); onBrand(); }}>Use my brand logo</button>}
        {logo && <button className="btn" onClick={() => { setMsg(''); onRemove(); }}>{removeLabel}</button>}
      </div>
      {logo && <label className="size">Logo size<span>{size}%</span><input type="range" aria-valuetext={size + '%'} min={LOGO_SIZE.min} max={LOGO_SIZE.max} step="10" value={size} onChange={(e) => onSize(Number(e.target.value))} /></label>}
      <div role="alert" className="red">{msg}</div>
    </div>
  );
}
