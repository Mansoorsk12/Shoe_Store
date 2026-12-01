import PDFDocument from 'pdfkit';

/**
 * Generates an executive SNKS Inventory, Customer, and Sales PDF report
 * and pipes it directly into the Express HTTP response stream.
 */
export function streamAdminReportPdf(res, reportData) {
  const {
    startDate,
    endDate,
    products,
    orders,
    customers,
    summary,
  } = reportData;

  const doc = new PDFDocument({ margin: 45, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="snks-report-${new Date().toISOString().slice(0, 10)}.pdf"`
  );

  doc.pipe(res);

  // Header
  doc.fillColor('#09090b').fontSize(22).font('Helvetica-Bold').text('SNKS — STORE & INVENTORY REPORT');
  doc.moveDown(0.3);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#52525b')
    .text(
      `Generated: ${new Date().toLocaleString()}   |   Date Filter: ${startDate || 'All Time'} to ${endDate || 'Present'}`
    );

  doc.moveDown(1);
  doc.moveTo(45, doc.y).lineTo(550, doc.y).strokeColor('#e4e4e7').stroke();
  doc.moveDown(1);

  // Sales & Revenue Summary
  doc.fillColor('#09090b').fontSize(13).font('Helvetica-Bold').text('1. Sales & Revenue Summary');
  doc.moveDown(0.4);
  doc.fontSize(10).font('Helvetica').fillColor('#27272a');
  doc.text(`Total Revenue (Paid / Active Orders): EUR ${summary.totalRevenue.toFixed(2)}`);
  doc.text(`Total Orders in Range: ${summary.totalOrders}`);
  doc.text(`Registered Customers: ${customers.length}`);
  doc.text(`Total Catalog SKUs: ${products.length}`);
  doc.text(`Low-Stock SKUs: ${summary.lowStockCount}   |   Out-of-Stock SKUs: ${summary.outOfStockCount}`);
  doc.moveDown(1);

  // Low-Stock & Out-of-Stock Alerts
  const alertProducts = products.filter((p) => p.stock <= p.lowStockThreshold);
  doc.fillColor('#09090b').fontSize(13).font('Helvetica-Bold').text('2. Inventory Stock Alerts');
  doc.moveDown(0.4);
  if (alertProducts.length === 0) {
    doc.fontSize(10).font('Helvetica').fillColor('#52525b').text('All sneaker SKUs are above configured thresholds.');
  } else {
    alertProducts.forEach((p) => {
      const statusLabel = p.stock === 0 ? 'OUT OF STOCK' : `LOW STOCK (${p.stock} left)`;
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor(p.stock === 0 ? '#dc2626' : '#d97706')
        .text(`• [${statusLabel}] ${p.brand} — ${p.name} (Threshold: ${p.lowStockThreshold})`);
    });
  }
  doc.moveDown(1);

  // Full Product Inventory
  doc.fillColor('#09090b').fontSize(13).font('Helvetica-Bold').text('3. Product Inventory');
  doc.moveDown(0.4);
  products.forEach((p, index) => {
    if (doc.y > 730) doc.addPage();
    doc
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .fillColor('#18181b')
      .text(`${index + 1}. ${p.name} (${p.brand} / ${p.category})`);
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#52525b')
      .text(
        `   Price: EUR ${p.price} -> Sale: EUR ${p.discountedPrice} (${p.discountPercent}% off) | Stock: ${p.stock} | Sizes: ${p.sizes.join(', ')}`
      );
    doc.moveDown(0.25);
  });
  doc.moveDown(0.8);

  // Order History
  if (doc.y > 680) doc.addPage();
  doc.fillColor('#09090b').fontSize(13).font('Helvetica-Bold').text('4. Order History');
  doc.moveDown(0.4);
  if (orders.length === 0) {
    doc.fontSize(10).font('Helvetica').fillColor('#52525b').text('No orders recorded in this date range.');
  } else {
    orders.slice(0, 40).forEach((o) => {
      if (doc.y > 730) doc.addPage();
      const customerName = o.userId?.name || o.shippingAddress?.fullName || 'Customer';
      doc
        .fontSize(9.5)
        .font('Helvetica-Bold')
        .fillColor('#18181b')
        .text(
          `${o.orderCode} | ${customerName} | EUR ${o.totalAmount.toFixed(2)} | Status: ${o.orderStatus}`
        );
      doc
        .fontSize(8.5)
        .font('Helvetica')
        .fillColor('#52525b')
        .text(
          `   Date: ${new Date(o.createdAt).toLocaleDateString()} | Items: ${o.products
            .map((item) => `${item.name} (${item.size} x${item.quantity})`)
            .join(', ')}`
        );
      doc.moveDown(0.25);
    });
  }
  doc.moveDown(0.8);

  // Customer Directory Summary
  if (doc.y > 680) doc.addPage();
  doc.fillColor('#09090b').fontSize(13).font('Helvetica-Bold').text('5. Customer Summary');
  doc.moveDown(0.4);
  if (customers.length === 0) {
    doc.fontSize(10).font('Helvetica').fillColor('#52525b').text('No registered customers yet.');
  } else {
    customers.slice(0, 40).forEach((c, idx) => {
      if (doc.y > 740) doc.addPage();
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#27272a')
        .text(`${idx + 1}. ${c.name} (${c.email}) | Phone: ${c.phone || 'N/A'} | City: ${c.address?.city || 'N/A'}`);
    });
  }

  doc.end();
}
