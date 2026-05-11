const Tesseract = require("tesseract.js");

const languageMap = {
    auto: "eng+hin",
    english: "eng",
    eng: "eng",
    hindi: "hin+eng",
    hin: "hin+eng",
    bilingual: "eng+hin",
};

const extractPrescriptionText = async (filePath, language = "auto") => {
    const ocrLanguage = languageMap[language] || languageMap.auto;
    const result = await Tesseract.recognize(filePath, ocrLanguage);
    const text = result?.data?.text?.trim() || "";
    const confidence = Math.max(
        0,
        Math.min(100, Math.round(result?.data?.confidence || 0))
    );

    return {
        text,
        confidence,
        language: ocrLanguage,
    };
};

module.exports = {
    extractPrescriptionText,
};
