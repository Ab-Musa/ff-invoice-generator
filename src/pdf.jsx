import { Document, Font, Image, Page, pdf, Text, View } from '@react-pdf/renderer';
import latin4 from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import latin6 from '@fontsource/inter/files/inter-latin-600-normal.woff?url';
import ext4 from '@fontsource/inter/files/inter-latin-ext-400-normal.woff?url';
import ext6 from '@fontsource/inter/files/inter-latin-ext-600-normal.woff?url';
import cyr4 from '@fontsource/inter/files/inter-cyrillic-400-normal.woff?url';
import cyr6 from '@fontsource/inter/files/inter-cyrillic-600-normal.woff?url';
import greek4 from '@fontsource/inter/files/inter-greek-400-normal.woff?url';
import greek6 from '@fontsource/inter/files/inter-greek-600-normal.woff?url';
import { lineAmount, logoWidth, longDate, money, num, payLines, quantity, taxLine, totals } from './calc.js';

// Each file covers one script; the list below is the fallback order.
const files = { Inter: [latin4, latin6], InterExt: [ext4, ext6], InterCyrillic: [cyr4, cyr6], InterGreek: [greek4, greek6] };
for (const [family, [normal, bold]] of Object.entries(files)) Font.register({ family, fonts: [{ src: normal, fontWeight: 400 }, { src: bold, fontWeight: 600 }] });
Font.registerHyphenationCallback((word) => [word]);

const LOOKS = {
  Modern: (a) => ({ headBg: a, headFg: '#ffffff', wordFg: '#ffffff', line: 0, markBg: '#ffffff', markFg: a, thBg: '#f4f4f5', thFg: '#18181b' }),
  Classic: (a) => ({ headBg: '#ffffff', headFg: '#18181b', wordFg: a, line: 2, markBg: a, markFg: '#ffffff', thBg: a, thFg: '#ffffff' }),
  Simple: (a) => ({ headBg: '#ffffff', headFg: '#18181b', wordFg: '#18181b', line: 0, markBg: '#f4f4f5', markFg: a, thBg: '#ffffff', thFg: '#5b5b66' })
};
const bold = { fontWeight: 600 }, soft = { color: '#5b5b66' };
const W = ['42%', '18%', '19%', '21%'];

export function InvoicePdf({ inv, shape }) {
  const t = totals(inv), k = LOOKS[inv.template](inv.accent), cash = (v) => money(v, inv.currency);
  const cell = (i, extra) => ({ width: W[i], textAlign: i ? 'right' : 'left', paddingHorizontal: 6, ...extra });
  const sum = (label, value) => <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}><Text>{label}</Text><Text>{value}</Text></View>;
  const fact = (label, value) => <View style={{ flexDirection: 'row', marginBottom: 4 }}><Text style={{ width: 70, ...soft }}>{label}</Text><Text style={{ flex: 1 }}>{value}</Text></View>;
  return (
    <Document title={`Invoice ${inv.no}`} author={inv.from}>
      <Page size="A4" style={{ fontFamily: Object.keys(files), fontSize: 10, lineHeight: 1.45, color: '#18181b', paddingTop: 36, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -36, padding: '36 40 26', backgroundColor: k.headBg, color: k.headFg, borderBottomWidth: k.line, borderBottomColor: inv.accent, borderBottomStyle: 'solid' }}>
          <View style={{ width: '58%' }}>
            {inv.logo ? <Image src={inv.logo} style={{ width: Math.min(290, logoWidth(...shape, inv.logoSize) * 0.78), objectFit: 'contain', alignSelf: 'flex-start', marginBottom: 10 }} />
              : <View style={{ width: 44, height: 44, marginBottom: 10, borderRadius: 8, backgroundColor: k.markBg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ ...bold, fontSize: 20, lineHeight: 1.2, color: k.markFg }}>{inv.from.trim()[0].toUpperCase()}</Text></View>}
            <View><Text style={{ ...bold, fontSize: 13, lineHeight: 1.45, marginBottom: 2 }}>{inv.from}</Text><Text>{inv.fromAddr}</Text>{inv.fromTax.trim() ? <Text>{taxLine(inv.fromTax)}</Text> : null}</View>
          </View>
          <View style={{ width: '40%', alignItems: 'flex-end' }}><Text style={{ fontSize: 30, lineHeight: 1.2, marginTop: -5, marginBottom: 10, color: k.wordFg, ...(inv.template === 'Simple' ? { letterSpacing: 5, marginRight: -5 } : { ...bold, letterSpacing: 2, marginRight: -2 }) }}>INVOICE</Text><Text>Amount due</Text><Text style={{ ...bold, fontSize: 18, lineHeight: 1.35 }}>{cash(t.total)}</Text><Text>by {longDate(inv.due)}</Text></View>
        </View>
        <View style={{ padding: '26 40 0' }}>
          <View style={{ flexDirection: 'row', marginBottom: 26 }}>
            <View style={{ width: '55%', paddingRight: 20 }}><Text style={soft}>Bill to</Text><Text style={bold}>{inv.to}</Text>{inv.toEmail ? <Text>{inv.toEmail}</Text> : null}{inv.toAddr ? <Text>{inv.toAddr}</Text> : null}{inv.toTax.trim() ? <Text>{taxLine(inv.toTax)}</Text> : null}</View>
            <View style={{ width: '45%' }}>{fact('Invoice no.', inv.no)}{inv.po.trim() ? fact('PO number', inv.po.trim()) : null}{fact('Issued', longDate(inv.issued))}{fact('Due', longDate(inv.due))}</View>
          </View>
          {/* The header repeats only on pages that still have lines. */}
          <View>
          <View fixed style={{ flexDirection: 'row', paddingVertical: 7, backgroundColor: k.thBg, color: k.thFg, ...bold, borderBottomWidth: inv.template === 'Simple' ? 1 : 0, borderBottomColor: '#18181b', borderBottomStyle: 'solid' }}>
            {['Description', 'Quantity', 'Price', 'Amount'].map((h, i) => <Text key={h} style={cell(i)}>{h}</Text>)}
          </View>
          {inv.items.filter((i) => i.desc.trim() || lineAmount(i)).map((it) => (
            <View key={it.id} wrap={false} style={{ flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e8e8eb', borderBottomStyle: 'solid' }}>
              <Text style={cell(0)}>{it.desc}</Text><Text style={cell(1)}>{quantity(it)}</Text><Text style={cell(2)}>{cash(num(it.rate))}</Text><Text style={cell(3)}>{cash(lineAmount(it))}</Text>
            </View>))}
          </View>
          <View wrap={false} style={{ alignSelf: 'flex-end', width: '45%', marginTop: 18, paddingRight: 6 }}>
            {sum('Subtotal', cash(t.subtotal))}
            {t.discount ? sum(`Discount (${num(inv.discount)}%)`, '-' + cash(t.discount)) : null}
            {t.tax ? sum(`Tax (${num(inv.tax)}%)`, cash(t.tax)) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingTop: 9, borderTopWidth: 1.5, borderTopColor: inv.accent, borderTopStyle: 'solid' }}><Text style={bold}>Total due</Text><Text style={{ ...bold, fontSize: 15 }}>{cash(t.total)}</Text></View>
          </View>
          {payLines(inv).length ? <View wrap={false} style={{ marginTop: 26 }}><Text style={{ ...bold, marginBottom: 3 }}>Payment information</Text>
            {payLines(inv).map(([label, value]) => (label ? <View key={label} style={{ flexDirection: 'row', marginBottom: 2 }}><Text style={{ width: 80, ...soft }}>{label}</Text><Text style={{ flex: 1 }}>{value}</Text></View> : <Text key="other">{value}</Text>))}
          </View> : null}
          {inv.showNotes && inv.notes.trim() ? <View style={{ marginTop: 26 }}><Text style={bold}>Notes</Text><Text>{inv.notes}</Text></View> : null}
        </View>
        <View fixed style={{ position: 'absolute', top: 802, left: 40, right: 40 }} render={({ pageNumber, totalPages }) => (totalPages > 1 ? <Text style={{ textAlign: 'right', fontSize: 8, ...soft }}>{`${inv.no}, page ${pageNumber} of ${totalPages}`}</Text> : null)} />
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
