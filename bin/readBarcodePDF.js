import fs from 'fs';
import { createRequire } from 'module';
import { logger } from './loggers.js';
import { addDac } from "./addDAC.js";
import { sendSMS } from './sendSMS.js';
import { getDownloadPath } from './runtimePaths.js';

// Diretório gravável localmente e na Vercel.
const downloadPath = getDownloadPath();

const configs = {
  scale: {
    once: true,
    value: 3,
    start: 3,
    step: 0.6,
    stop: 4.8,
  },
  resultOpts: {
    singleCodeInPage: true,
    multiCodesInPage: false,
    maxCodesInPage: 1,
  },
  patches: ["x-small", "small", "medium"],
  improve: true,
  noisify: true,
  quagga: {
    inputStream: {},
    locator: {
      halfSample: false,
    },
    decoder: {
      readers: ["i2of5_reader"],
      multiple: false,
    },
    locate: true,
  },
};

const require = createRequire(import.meta.url);

function normalizeBarcodeCandidate(candidate) {
  const digits = candidate.replace(/\D/g, '');
  if (digits.length === 48) return digits;
  if (digits.length === 44) return addDac(digits);
  return null;
}

function extractBarcodeFromText(text) {
  const compactText = text.replace(/[^\d]/g, '');
  const compactMatch = compactText.match(/\d{48}/);
  if (compactMatch) return compactMatch[0];

  const formattedMatch = text.match(/(?:\d[\s.-]*){44,48}/);
  if (!formattedMatch) return null;

  return normalizeBarcodeCandidate(formattedMatch[0]);
}

async function extractPdfText(filePath) {
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(filePath));
  const loadingTask = pdfjs.getDocument({ data, disableWorker: true });
  const pdf = await loadingTask.promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map(item => item.str).join(' '));
  }

  return pages.join('\n');
}

async function decodeBarcodeWithPdfBarcode(filePath) {
  const module = await import('pdf-barcode');
  const PDFBarcodeJs = module.PDFBarcodeJs ?? module.default?.PDFBarcodeJs ?? module.default;

  return new Promise((resolve, reject) => {
    PDFBarcodeJs.decodeSinglePage(filePath, 1, configs, (response) => {
      const barcode = response?.codes?.[0];
      if (!barcode) {
        reject(new Error("Codigo de barras nao encontrado no PDF."));
        return;
      }

      resolve(addDac(barcode));
    });
  });
}

// Reads the barcode from a PDF file.
function readBarcodePDF(header) {
  return new Promise(async (resolve, reject) => {
    const contentDisposition = header["content-disposition"];
    if (typeof contentDisposition !== "string" || !contentDisposition.includes("filename")) {
      reject(new Error("Nome do arquivo PDF nao encontrado no header."));
      return;
    }

    const filename = contentDisposition.replace(
      "attachment; filename=",
      ""
    ).replace(/"/g, '');
    const filePath = `${downloadPath}/${filename}`;

    try {
      const text = await extractPdfText(filePath);
      const barcodeWithDAC = extractBarcodeFromText(text) ?? await decodeBarcodeWithPdfBarcode(filePath);
      sendSMS(barcodeWithDAC);
      logger.info(`Barcode: ${barcodeWithDAC}`);
      resolve(barcodeWithDAC);
    } catch (err) {
      reject(err);
    }
  });
}

export { extractBarcodeFromText, readBarcodePDF };
