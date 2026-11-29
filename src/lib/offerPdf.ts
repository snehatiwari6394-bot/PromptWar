export interface OfferLetterPdfData {
  companyName: string;
  companyAddress?: string;
  candidateName: string;
  candidateEmail: string;
  jobRole: string;
  department?: string;
  location?: string;
  ctc: string;
  fixedSalary: string;
  variableSalary: string;
  offerDate: string;
  joiningDate?: string;
  employmentType?: string;
  offerId: string;
}

function pdfSafe(value: string): string {
  return value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function createOfferLetterPdf(data: OfferLetterPdfData): File {
  const lines = [
    data.companyName.toUpperCase(),
    data.companyAddress || 'Official Employment Offer',
    '',
    `Date: ${data.offerDate}`,
    `Offer Reference: ${data.offerId}`,
    '',
    `To: ${data.candidateName}`,
    `Email: ${data.candidateEmail}`,
    '',
    'Subject: Letter of Offer of Employment',
    '',
    `Dear ${data.candidateName},`,
    '',
    `We are pleased to offer you the position of ${data.jobRole} at ${data.companyName}.`,
    data.department ? `Department: ${data.department}` : '',
    data.location ? `Work Location: ${data.location}` : '',
    `Annual CTC: INR ${data.ctc}`,
    `Fixed Compensation: INR ${data.fixedSalary}`,
    `Variable Compensation: INR ${data.variableSalary}`,
    `Employment Type: ${data.employmentType || 'Full-time'}`,
    `Proposed Joining Date: ${data.joiningDate || 'To be mutually confirmed'}`,
    '',
    'This offer is subject to completion of applicable joining formalities,',
    'document checks, and acceptance of the company employment policies.',
    'Please retain this letter for your records.',
    '',
    'We look forward to welcoming you to our team.',
    '',
    'Sincerely,',
    'Human Resources Department',
    data.companyName,
    '',
    'Authorized Signatory: ______________________________',
  ].filter((line) => line !== undefined);

  const content = ['BT', '/F1 10 Tf', '50 790 Td', '14 TL',
    ...lines.flatMap((line, index) => index === 0
      ? [`(${pdfSafe(line)}) Tj`]
      : ['T*', `(${pdfSafe(line)}) Tj`]),
    'ET'].join('\n');

  const stream = `${content}\n`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, index) => {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefOffset = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new File([new Blob([pdf], { type: 'application/pdf' })], `${data.offerId}-Offer-Letter.pdf`, { type: 'application/pdf' });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unable to read generated PDF.'));
    reader.onerror = () => reject(new Error('Unable to read generated PDF.'));
    reader.readAsDataURL(file);
  });
}
