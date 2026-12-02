import { jsPDF } from 'jspdf';
import { formatDate, formatPrice } from './formatters';

interface TicketItem {
  descripcion: string;
  precio: number;
  cantidad: number;
}

interface TicketOrder {
  customerName: string;
  timestamp: Date;
  items: TicketItem[];
  total: number;
  observations?: string;
}

const truncar = (t: string, max: number) => (t.length <= max ? t : t.substring(0, max - 1) + '>');

// Ticket de 80 mm para la impresora del mostrador (mismo formato que la version anterior)
export function imprimirTicket(order: TicketOrder) {
  const lineasItems = order.items.reduce((total, item) => {
    const texto = `${item.cantidad}x ${item.descripcion}`;
    return total + Math.max(1, Math.ceil(texto.length / 24));
  }, 0);
  const alto = Math.max(150, 80 + lineasItems * 8);

  const doc = new jsPDF({ unit: 'mm', format: [80, alto] });
  doc.setFont('courier', 'normal');
  doc.setFontSize(10);

  const cx = doc.internal.pageSize.width / 2;
  const sep = '*********************************';
  doc.text('AXION', cx, 10, { align: 'center' });
  doc.text(sep, cx, 15, { align: 'center' });
  doc.text(`MESA: ${truncar(order.customerName, 20)}`, cx, 20, { align: 'center' });
  doc.text(`FECHA: ${formatDate(order.timestamp)}`, cx, 25, { align: 'center' });
  doc.text(sep, cx, 30, { align: 'center' });

  let y = 40;
  doc.text('PEDIDO', cx, y, { align: 'center' });
  y += 5;

  order.items.forEach((item) => {
    const lineas: string[] = doc.splitTextToSize(`${item.cantidad}x ${item.descripcion}`, 58);
    lineas.forEach((linea, i) => {
      const yy = y + i * 5;
      if (yy > doc.internal.pageSize.height - 30) doc.internal.pageSize.height += 50;
      doc.text(linea, 2, yy);
      if (i === 0) doc.text(formatPrice(item.precio * item.cantidad), 78, yy, { align: 'right' });
    });
    y += lineas.length * 5;
  });

  if (order.observations?.trim()) {
    y += 5;
    doc.text(sep, cx, y, { align: 'center' });
    y += 5;
    doc.text('OBSERVACIONES:', cx, y, { align: 'center' });
    y += 5;
    (doc.splitTextToSize(order.observations, 70) as string[]).forEach((linea) => {
      doc.text(linea, cx, y, { align: 'center' });
      y += 5;
    });
  }

  y += 5;
  if (y + 25 > doc.internal.pageSize.height) doc.internal.pageSize.height = y + 25;
  doc.text(sep, cx, y, { align: 'center' });
  y += 5;
  doc.text(`TOTAL: ${formatPrice(order.total)}`, 75, y, { align: 'right' });
  y += 5;
  doc.text(sep, cx, y, { align: 'center' });
  y += 5;
  doc.text('¡Gracias por su compra!', cx, y, { align: 'center' });
  y += 5;
  doc.text(sep, cx, y, { align: 'center' });

  window.open(doc.output('bloburl'), '_blank');
}
