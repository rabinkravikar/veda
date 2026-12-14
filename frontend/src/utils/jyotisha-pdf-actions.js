export const openJyotishaPdfForPrinting = async (requestPdf, browserWindow = window) => {
  if (typeof requestPdf !== 'function') throw new TypeError('A PDF request function is required.');
  const printWindow = browserWindow.open('about:blank', '_blank');
  if (!printWindow) throw new Error('Allow pop-ups to open the printable PDF.');
  printWindow.opener = null;

  try {
    const response = await requestPdf();
    const blob = response instanceof Blob ? response : new Blob([response], { type: 'application/pdf' });
    const objectUrl = browserWindow.URL.createObjectURL(blob);
    if (printWindow.closed) {
      browserWindow.URL.revokeObjectURL(objectUrl);
      return false;
    }
    printWindow.location.replace(objectUrl);
    browserWindow.setTimeout(() => browserWindow.URL.revokeObjectURL(objectUrl), 10 * 60 * 1000);
    return true;
  } catch (error) {
    if (!printWindow.closed) printWindow.close();
    throw error;
  }
};
