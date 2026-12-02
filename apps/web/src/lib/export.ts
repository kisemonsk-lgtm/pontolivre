export function downloadBlob(filename: string, content: BlobPart, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const content = [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n');
  downloadBlob(filename, `\uFEFF${content}`, 'text/csv;charset=utf-8');
}

export async function exportXlsx(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): Promise<void> {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename);
}

export async function exportPdf(options: {
  filename: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  summary?: Array<[string, string]>;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(options.title, 40, 56);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  if (options.subtitle) doc.text(options.subtitle, 40, 74);
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, pageWidth - 40, 74, { align: 'right' });
  doc.setTextColor(20);

  let startY = 96;
  if (options.summary && options.summary.length > 0) {
    autoTable(doc, {
      startY,
      body: options.summary,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 3, textColor: 40 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 160 } },
    });
    const previous = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    startY = (previous?.finalY ?? 120) + 16;
  }

  autoTable(doc, {
    startY,
    head: [options.headers],
    body: options.rows.map((row) => row.map(String)),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 5, textColor: 30, lineColor: 210, lineWidth: 0.4 },
    headStyles: { fillColor: 25, textColor: 255, fontSize: 8, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: 246 },
    margin: { left: 40, right: 40 },
  });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(7);
    doc.setTextColor(120);
    doc.text('PontoLivre · documento gerado pelo RH · não substitui REP homologado', 40, doc.internal.pageSize.getHeight() - 24);
    doc.text(`${page}/${pages}`, pageWidth - 40, doc.internal.pageSize.getHeight() - 24, { align: 'right' });
  }

  doc.save(options.filename);
}
