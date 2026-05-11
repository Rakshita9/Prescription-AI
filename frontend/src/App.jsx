import { useMemo, useState } from "react";
import axios from "axios";
import { jsPDF } from "jspdf";
import UploadBox from "./components/UploadBox";
import ResultCard from "./components/ResultCard";
import "./App.css";

function App() {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState(null);

  const apiBaseUrl =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

  const medicines = useMemo(
    () => analysis?.analysis?.medicines || [],
    [analysis],
  );

  const handleAnalyze = async () => {
    if (!file) {
      setError("Upload a prescription image first.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("language", language);
      formData.append("reportLanguage", language === "hindi" ? "hi" : "en");

      const response = await axios.post(`${apiBaseUrl}/api/analyze`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setAnalysis(response.data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Analysis failed. Check that the backend is running.",
      );
    } finally {
      setLoading(false);
    }
  };

  const downloadPdf = () => {
    if (!analysis) {
      return;
    }

    const doc = new jsPDF();
    const margin = 14;
    let cursorY = 16;

    const safeText = (value) => String(value || "").replace(/\r?\n/g, " ");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Prescription Summary Report", margin, cursorY);

    cursorY += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(
      `Overall confidence: ${analysis.analysis?.overall_confidence ?? 0}%`,
      margin,
      cursorY,
    );
    cursorY += 6;
    doc.text(
      `OCR confidence: ${analysis.ocr?.confidence ?? 0}%`,
      margin,
      cursorY,
    );
    cursorY += 8;

    doc.setFont("helvetica", "bold");
    doc.text("Summary", margin, cursorY);
    cursorY += 6;
    doc.setFont("helvetica", "normal");
    const summaryLines = doc.splitTextToSize(
      safeText(analysis.analysis?.summary),
      180,
    );
    doc.text(summaryLines, margin, cursorY);
    cursorY += summaryLines.length * 5 + 4;

    doc.setFont("helvetica", "bold");
    doc.text("Medicines", margin, cursorY);
    cursorY += 6;

    medicines.forEach((medicine, index) => {
      const lines = [
        `${index + 1}. ${safeText(medicine.name) || "Uncertain medicine"}`,
        `Strength: ${safeText(medicine.strength) || "Unknown"}`,
        `Dosage: ${safeText(medicine.dosage) || "Unknown"}`,
        `Frequency: ${safeText(medicine.frequency) || "Unknown"}`,
        `Duration: ${safeText(medicine.duration) || "Unknown"}`,
        `Confidence: ${medicine.confidence ?? 0}%`,
      ];

      const wrapped = doc.splitTextToSize(lines.join(" | "), 180);
      if (cursorY > 270) {
        doc.addPage();
        cursorY = 16;
      }
      doc.text(wrapped, margin, cursorY);
      cursorY += wrapped.length * 5 + 4;
    });

    doc.save("prescription-summary-report.pdf");
  };

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Prescription Assistant</p>
          <h1>Quick, clear medicine extraction with confidence indicators.</h1>
          <p className="lede">
            Upload a prescription image to receive a concise, human-friendly
            medication summary. Supports English and Hindi OCR.
          </p>
          <div className="metric-row">
            <div>
              <span>Fast extraction</span>
              <strong>Seconds to summary</strong>
            </div>
            <div>
              <span>Clear uncertainty</span>
              <strong>Flag low-confidence items</strong>
            </div>
            <div>
              <span>Portable report</span>
              <strong>Export PDF</strong>
            </div>
          </div>
        </div>

        <div className="control-panel">
          <UploadBox
            file={file}
            language={language}
            loading={loading}
            onFileChange={setFile}
            onLanguageChange={setLanguage}
            onAnalyze={handleAnalyze}
          />
          {error ? <p className="error-banner">{error}</p> : null}
        </div>
      </section>

      <section className="results-panel">
        <div className="results-header">
          <div>
            <p className="section-label">Summary output</p>
            <h2>{analysis ? analysis.analysis?.summary : "No analysis yet"}</h2>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={downloadPdf}
            disabled={!analysis}
          >
            Download PDF report
          </button>
        </div>

        {analysis ? (
          <>
            <div className="confidence-strip">
              <div
                className={
                  analysis.analysis?.overall_confidence < 60
                    ? "warning-card"
                    : "confidence-card"
                }
              >
                <span>Overall confidence</span>
                <strong>{analysis.analysis?.overall_confidence ?? 0}%</strong>
              </div>
              <div
                className={
                  analysis.ocr?.confidence < 60
                    ? "warning-card"
                    : "confidence-card"
                }
              >
                <span>OCR confidence</span>
                <strong>{analysis.ocr?.confidence ?? 0}%</strong>
              </div>
              <div
                className={
                  analysis.analysis?.uncertain
                    ? "warning-card"
                    : "confidence-card"
                }
              >
                <span>Uncertain detection</span>
                <strong>
                  {analysis.analysis?.uncertain ? "Enabled" : "Clear enough"}
                </strong>
              </div>
            </div>

            {analysis.analysis?.warnings?.length ? (
              <div className="warning-list">
                {analysis.analysis.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            ) : null}

            <div className="raw-ocr">
              <p className="section-label">Raw OCR text</p>
              <pre>{analysis.ocr?.text || "(no OCR text)"}</pre>
            </div>

            <div className="medicine-grid">
              {medicines.map((medicine, index) => {
                const ocrLines = (analysis?.ocr?.text || "")
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean);
                const rawLine = ocrLines[index] || null;
                return (
                  <ResultCard
                    key={`${medicine.name || "medicine"}-${index}`}
                    medicine={medicine}
                    index={index}
                    rawLine={rawLine}
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <p>
              Upload an image to see extracted medicines rendered as cards with
              confidence badges.
            </p>
          </div>
        )}
      </section>

      <section className="notes-panel">
        <div>
          <p className="section-label">Supported inputs</p>
          <p>
            English, Hindi, and mixed prescriptions. The model is instructed to
            say when it cannot tell.
          </p>
        </div>
        <div>
          <p className="section-label">Output style</p>
          <p>
            Medicine cards show dosage, frequency, duration, and low-confidence
            highlighting instead of raw JSON.
          </p>
        </div>
      </section>
    </main>
  );
}

export default App;
