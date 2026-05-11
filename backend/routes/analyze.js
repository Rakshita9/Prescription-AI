const express = require("express");
const fs = require("fs");
const multer = require("multer");
const path = require("path");
const { extractPrescriptionText } = require("../services/ocr");
const { analyzePrescription } = require("../services/llm");

const router = express.Router();

const uploadDir = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (_, __, callback) => callback(null, uploadDir),
    filename: (_, file, callback) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        callback(null, `${uniqueSuffix}-${file.originalname}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
});

router.post("/analyze", upload.single("file"), async (req, res) => {
    const filePath = req.file?.path;

    if (!filePath) {
        return res.status(400).json({ message: "Prescription image is required." });
    }

    const language = (req.body.language || "auto").toLowerCase();

    try {
        const ocrResult = await extractPrescriptionText(filePath, language);
        const analysis = await analyzePrescription({
            text: ocrResult.text,
            ocrConfidence: ocrResult.confidence,
            language,
            reportLanguage: req.body.reportLanguage || "en",
        });

        return res.json({
            success: true,
            ocr: ocrResult,
            analysis,
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to analyze the prescription.",
            error: error.message,
        });
    } finally {
        if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
});

module.exports = router;
