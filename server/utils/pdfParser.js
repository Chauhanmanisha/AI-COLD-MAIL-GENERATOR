
const pdfParse = require("pdf-parse");

const extractPdfText = async (buffer) => {
  const data = await pdfParse(buffer);

  const extractedText = data.text.trim();

  if (!extractedText) {
    throw new Error(
      "No readable text found in resume. Please upload a text-based PDF."
    );
  }

  return extractedText;
};

module.exports = extractPdfText;
