import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export async function exportPdf(products, list) {
  const doc = new jsPDF()
  doc.text('REGASCO San Carlos City Branch: Inventory Report', 14, 15)
  autoTable(doc, { startY: 22, head: [['Product', 'Full / in stock', 'Empty']],
    body: products.map(p => [p.name, `${p.quantity} ${p.unit}`, p.empty_quantity]) })
  autoTable(doc, { head: [['Date', 'Product', 'Type', 'Qty', 'Empties', 'By', 'Note']],
    body: list.map(t => [new Date(t.created_at).toLocaleString(), t.products?.name, t.type, t.quantity, t.empties, t.profiles?.full_name, t.note || '']) })
  const name = `regasco-report-${Date.now()}.pdf`
  if (!Capacitor.isNativePlatform()) return doc.save(name)
  const data = doc.output('datauristring').split(',')[1]
  const file = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache })
  await Share.share({ title: 'Inventory report', files: [file.uri] })
}