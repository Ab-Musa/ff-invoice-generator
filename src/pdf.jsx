import { Document, Font, Image, Page, pdf, Text, View } from '@react-pdf/renderer';
import latin400 from '@fontsource/libre-franklin/files/libre-franklin-latin-400-normal.woff?url';
import latin600 from '@fontsource/libre-franklin/files/libre-franklin-latin-600-normal.woff?url';
import latin800 from '@fontsource/libre-franklin/files/libre-franklin-latin-800-normal.woff?url';
import ext400 from '@fontsource/libre-franklin/files/libre-franklin-latin-ext-400-normal.woff?url';
import ext600 from '@fontsource/libre-franklin/files/libre-franklin-latin-ext-600-normal.woff?url';
import ext800 from '@fontsource/libre-franklin/files/libre-franklin-latin-ext-800-normal.woff?url';
import cyr400 from '@fontsource/libre-franklin/files/libre-franklin-cyrillic-400-normal.woff?url';
import cyr600 from '@fontsource/libre-franklin/files/libre-franklin-cyrillic-600-normal.woff?url';
import cyr800 from '@fontsource/libre-franklin/files/libre-franklin-cyrillic-800-normal.woff?url';
import greek400 from '@fontsource/inter/files/inter-greek-400-normal.woff?url';
import greek600 from '@fontsource/inter/files/inter-greek-600-normal.woff?url';
import greek800 from '@fontsource/inter/files/inter-greek-800-normal.woff?url';
import { lineAmount, logoWidth, longDate, lookOf, money, num, payLines, quantity, taxLine, totals } from './calc.js';

// Each file covers one script; the list below is the fallback order.
const files = { Franklin: [latin400, latin600, latin800], FranklinExt: [ext400, ext600, ext800], FranklinCyrillic: [cyr400, cyr600, cyr800], InterGreek: [greek400, greek600, greek800] };
for (const [family, srcs] of Object.entries(files)) Font.register({ family, fonts: srcs.map((src, i) => ({ src, fontWeight: 400 + i * 200 })) });
Font.registerHyphenationCallback((word) => [word]);

const bold = { fontWeight: 600 }, soft = { color: '#5c5c5c' };
const line = (side, width, color) => ({ [`border${side}Width`]: width, [`border${side}Color`]: color, [`border${side}Style`]: 'solid' });
const W = ['40%', '19%', '20%', '21%'];

export function InvoicePdf({ inv, shape }) {
  const t = totals(inv), k = lookOf(inv), cash = (v) => money(v, inv.currency), pay = payLines(inv);
  const notes = inv.showNotes ? inv.notes.trim() : '', long = notes.length > 500 || notes.split('\n').length > 12;
  const cell = (i, extra) => ({ width: W[i], textAlign: i ? 'right' : 'left', paddingLeft: i ? 8 : 0, ...extra });
  const sum = (label, value) => <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}><Text>{label}</Text><Text>{value}</Text></View>;
  const fact = (label, value, style) => <View key={label} style={{ flexDirection: 'row', marginBottom: 2 }}><Text style={{ width: 82, ...soft }}>{label}</Text><Text style={{ flex: 1, ...style }}>{value}</Text></View>;
  return (
    <Document title={`Invoice ${inv.no}`} author={inv.from}>
      <Page size="A4" style={{ fontFamily: Object.keys(files), fontSize: 11, lineHeight: 1.45, color: '#1a1a1a', paddingTop: 36, paddingBottom: 52 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: -36, padding: '34 38 28', backgroundColor: k.headBg, color: k.headFg, ...(k.line ? line('Bottom', 2.5, k.line) : {}) }}>
          <View style={{ width: '58%' }}>
            {inv.logo ? <Image src={inv.logo} style={{ width: Math.min(290, logoWidth(...shape, inv.logoSize) * 0.78), objectFit: 'contain', alignSelf: 'flex-start', marginBottom: 10 }} />
              : <View style={{ width: 40, height: 40, marginBottom: 10, borderRadius: 3, backgroundColor: k.markBg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontWeight: 800, fontSize: 19, lineHeight: 1.2, color: k.markFg }}>{(inv.from.trim()[0] || '?').toUpperCase()}</Text></View>}
            <Text style={{ ...bold, fontSize: 13.5 }}>{inv.from}</Text>
            {inv.fromAddr.trim() ? <Text>{inv.fromAddr}</Text> : null}
            {inv.fromTax.trim() ? <Text>{taxLine(inv.fromTax)}</Text> : null}
          </View>
          <Text style={{ fontWeight: 800, fontSize: 48, lineHeight: 1, letterSpacing: -1.6, color: k.wordFg }}>Invoice</Text>
        </View>
        <View style={{ padding: '26 38 0' }}>
          <View style={{ flexDirection: 'row', marginBottom: 24 }}>
            <View style={{ width: '53%', paddingRight: 20 }}><Text style={soft}>Bill to</Text><Text style={bold}>{inv.to}</Text>{inv.toAddr.trim() ? <Text>{inv.toAddr}</Text> : null}{inv.toEmail ? <Text>{inv.toEmail}</Text> : null}{inv.toTax.trim() ? <Text>{taxLine(inv.toTax)}</Text> : null}</View>
            <View style={{ width: '47%' }}>{fact('Invoice no.', inv.no)}{inv.po.trim() ? fact('PO number', inv.po.trim()) : null}{fact('Issued', longDate(inv.issued))}{fact('Due', longDate(inv.due), bold)}</View>
          </View>
          {/* The header repeats only on pages that still have lines. */}
          <View>
          <View fixed style={{ flexDirection: 'row', paddingBottom: 7, ...bold, ...line('Bottom', 1.5, '#1a1a1a') }}>
            {['Description', 'Quantity', 'Price', 'Amount'].map((h, i) => <Text key={h} style={cell(i)}>{h}</Text>)}
          </View>
          {inv.items.filter((i) => i.desc.trim() || lineAmount(i)).map((it) => (
            <View key={it.id} wrap={false} style={{ flexDirection: 'row', paddingVertical: 8, ...line('Bottom', 0.75, '#dddddd') }}>
              <Text style={cell(0, bold)}>{it.desc}</Text><Text style={cell(1)}>{quantity(it)}</Text><Text style={cell(2)}>{cash(num(it.rate))}</Text><Text style={cell(3, bold)}>{cash(lineAmount(it))}</Text>
            </View>))}
          </View>
          <View wrap={false} style={{ alignSelf: 'flex-end', width: '56%', marginTop: 16 }}>
            {sum('Subtotal', cash(t.subtotal))}
            {t.discount ? sum(`Discount (${num(inv.discount)}%)`, '-' + cash(t.discount)) : null}
            {t.tax ? sum(`Tax (${num(inv.tax)}%)`, cash(t.tax)) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingTop: 8, ...line('Top', 2.5, k.text) }}><Text style={bold}>Total due</Text><Text style={{ fontWeight: 800, fontSize: 20, lineHeight: 1.25, letterSpacing: -0.4, color: k.text }}>{cash(t.total)}</Text></View>
          </View>
          {/* Side by side when they fit; long notes go underneath so they can run onto another page. */}
          {pay.length || notes ? <View wrap={long} style={{ flexDirection: long ? 'column' : 'row', gap: 20, marginTop: 24, paddingTop: 16, ...line('Top', 0.75, '#dddddd') }}>
            {pay.length ? <View wrap={false} style={long ? {} : { width: notes ? '51%' : '100%' }}><Text style={{ ...bold, marginBottom: 3 }}>Payment information</Text>
              {pay.map(([label, value]) => (label ? fact(label, value) : <Text key="other">{value}</Text>))}
            </View> : null}
            {notes ? <View style={long ? {} : { flex: 1 }}><Text style={{ ...bold, marginBottom: 3 }}>Notes</Text><Text>{notes}</Text></View> : null}
          </View> : null}
        </View>
        <View fixed style={{ position: 'absolute', top: 802, left: 38, right: 38 }} render={({ pageNumber, totalPages }) => (totalPages > 1 ? <Text style={{ textAlign: 'right', fontSize: 9, ...soft }}>{`${inv.no}, page ${pageNumber} of ${totalPages}`}</Text> : null)} />
      </Page>
    </Document>
  );
}

async function shapeOf(src) {
  const img = new window.Image();
  img.src = src;
  await img.decode();
  return [img.naturalWidth, img.naturalHeight];
}

export const makePdf = async (inv) => pdf(<InvoicePdf inv={inv} shape={inv.logo ? await shapeOf(inv.logo) : null} />).toBlob();
