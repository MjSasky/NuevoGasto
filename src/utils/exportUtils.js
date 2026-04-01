import ExcelJS from 'exceljs';

export const exportData = async (expenses, categories, startDate, endDate, format = 'csv') => {
    // Filter expenses by date
    const start = new Date(`${startDate}T12:00:00`);
    const end = new Date(`${endDate}T12:00:00`);

    const filtered = expenses.filter(exp => {
        const d = new Date(`${exp.date}T12:00:00`);
        return d >= start && d <= end;
    });

    if (filtered.length === 0) {
        return false;
    }

    // Prepare headers: Date, Note, Currency, Payment Type, Shared, Installment, [Category Names...]
    const baseHeaders = ["Date", "Description/Note", "Currency", "Payment Type", "Shared", "Installment"];
    const categoryNames = categories.map(cat => cat.name);
    const headers = [...baseHeaders, ...categoryNames];

    // Prepare rows
    const rows = filtered.map(exp => {
        const date = exp.date;
        const note = exp.nota || '';
        const currency = exp.moneda || 'ARS'; // Default fallback
        const type = exp.tipoPago || '';
        const shared = exp.gastoCompartido === 'Yes' ? 'Yes' : 'No';
        const installment = exp.installment ? `${exp.installment.current}/${exp.installment.total}` : "1";

        const baseRow = [date, note, currency, type, shared, installment];

        // Map category values (place amount under matching category column, empty otherwise)
        const categoryRow = categoryNames.map(catName => {
            const expCat = exp.categoria || 'Sin categoría'; // fallback if needed
            return (expCat === catName || (expCat === 'Uncategorized' && catName === 'Sin categoría')) ? exp.montoTotal : "";
        });

        return [...baseRow, ...categoryRow];
    });

    if (format === 'excel') {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet("Expenses");

        // Add headers
        worksheet.addRow(headers);

        // Add all rows
        rows.forEach(row => {
            worksheet.addRow(row);
        });

        // Auto-sizing columns roughly
        worksheet.columns.forEach((column, i) => {
            const headerLength = headers[i] ? headers[i].length : 10;
            column.width = Math.max(headerLength + 2, 12);
        });

        // Generate buffer
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

        // Trigger download
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `expenses_${startDate}_to_${endDate}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    } else { // 'csv'
        // Escape strings for CSV
        const escapeCSV = (str) => `"${String(str).replace(/"/g, '""')}"`;
        const csvRows = rows.map(r => r.map(cell => escapeCSV(cell)).join(","));

        // Add UTF-8 BOM (\uFEFF) so Excel opens it with correct encoding
        const csvContent = "\uFEFF" + [headers.map(escapeCSV).join(","), ...csvRows].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });

        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `expenses_${startDate}_to_${endDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    }
};
