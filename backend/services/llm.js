const axios = require("axios");
const { buildPrescriptionPrompt } = require("../utils/prompt");

const medicationKeywords = [
    "tab",
    "tablet",
    "cap",
    "capsule",
    "syrup",
    "drops",
    "injection",
    "ointment",
    "cream",
    "gel",
    "suspension",
    "mg",
    "ml",
    "mcg",
    "iu",
    "od",
    "bd",
    "tid",
    "qid",
    "hs",
    "prn",
];

const clean = (value) => value.replace(/\s+/g, " ").trim();

const parseLine = (line) => {
    const normalized = clean(line);
    if (!normalized) {
        return null;
    }

    const hasMedicationSignal = medicationKeywords.some((keyword) =>
        normalized.toLowerCase().includes(keyword)
    );

    if (!hasMedicationSignal && !/[0-9]/.test(normalized)) {
        return null;
    }

    const dosageMatch = normalized.match(/\b(\d+(?:\.\d+)?)\s?(mg|mcg|g|ml|iu)\b/i);
    const frequencyMatch = normalized.match(/\b(od|bd|tid|qid|hs|sos|prn|once daily|twice daily|thrice daily)\b/i);
    const durationMatch = normalized.match(/\b(\d+\s?(?:days?|weeks?|months?))\b/i);

    const parts = normalized.split(/\s{2,}|,|\/|-/).map(clean).filter(Boolean);
    const name = parts[0] || normalized.split(" ").slice(0, 2).join(" ");

    return {
        name,
        strength: dosageMatch ? dosageMatch[0] : null,
        dosage: dosageMatch ? dosageMatch[0] : null,
        frequency: frequencyMatch ? frequencyMatch[0] : null,
        duration: durationMatch ? durationMatch[0] : null,
        timing: null,
        notes: null,
        confidence: hasMedicationSignal ? 68 : 42,
        uncertain: !hasMedicationSignal,
    };
};

const heuristicAnalysis = ({ text, ocrConfidence, language }) => {
    const lines = text
        .split(/\r?\n/)
        .map(clean)
        .filter(Boolean);

    const medicines = lines
        .map(parseLine)
        .filter(Boolean)
        .slice(0, 8);

    const overallConfidence = medicines.length
        ? Math.max(30, Math.min(92, Math.round((ocrConfidence + 55) / 2)))
        : Math.max(10, Math.min(65, Math.round(ocrConfidence * 0.75)));

    const uncertain = medicines.length === 0 || overallConfidence < 60;

    return {
        summary: medicines.length
            ? "Medicines detected from the prescription text. Review low-confidence items before using the report."
            : "I could not confidently identify medicines from the OCR text.",
        language,
        overall_confidence: overallConfidence,
        uncertain,
        uncertainty_reason: medicines.length
            ? "Some entries were extracted heuristically and should be verified against the original prescription."
            : "The OCR text was too unclear to safely identify medicines.",
        medicines: medicines.length
            ? medicines.map((medicine) => ({
                ...medicine,
                confidence: Math.max(20, Math.min(95, medicine.confidence + Math.round(ocrConfidence / 8))),
                uncertain: medicine.confidence < 70,
            }))
            : [
                {
                    name: null,
                    strength: null,
                    dosage: null,
                    frequency: null,
                    duration: null,
                    timing: null,
                    notes: "Unable to confidently detect a medicine name.",
                    confidence: Math.max(15, Math.round(ocrConfidence / 2)),
                    uncertain: true,
                },
            ],
        warnings:
            medicines.length === 0
                ? ["No medicine could be confirmed with enough confidence."]
                : medicines.filter((medicine) => medicine.confidence < 70).length
                    ? ["One or more medicines have low confidence and should be verified."]
                    : [],
        follow_up_questions: medicines.length === 0 ? ["Please upload a clearer image or try selecting Hindi/English OCR."] : [],
    };
};

const normalizeAssistantJson = (content) => {
    const trimmed = content.trim();
    const fenced = trimmed.match(/```json\s*([\s\S]*?)```/i);
    const payload = fenced ? fenced[1] : trimmed;
    return JSON.parse(payload);
};

const callRemoteModel = async ({ text, ocrConfidence, language, reportLanguage }) => {
    const openrouterKey = process.env.OPENROUTER_API_KEY;
    const apiKey = openrouterKey || process.env.LLM_API_KEY || process.env.OPENAI_API_KEY;

    const apiUrl = openrouterKey
        ? process.env.OPENROUTER_API_URL || "https://api.openrouter.ai/v1/chat/completions"
        : process.env.LLM_API_URL || process.env.OPENAI_API_BASE || "https://api.openai.com/v1/chat/completions";

    const model =
        process.env.LLM_MODEL ||
        (openrouterKey ? "openai/gpt-4o-mini" : "gpt-4o-mini");

    if (!apiKey) {
        return null;
    }

    const prompt = buildPrescriptionPrompt({
        text,
        ocrConfidence,
        language,
        reportLanguage,
    });

    const response = await axios.post(
        apiUrl,
        {
            model,
            messages: [
                {
                    role: "system",
                    content:
                        "You are a careful clinical extraction assistant. Output JSON only and never invent missing details.",
                },
                { role: "user", content: prompt },
            ],
            temperature: 0.1,
        },
        {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
        }
    );

    const content = response.data?.choices?.[0]?.message?.content;
    if (!content) {
        return null;
    }

    return normalizeAssistantJson(content);
};

const analyzePrescription = async ({ text, ocrConfidence, language, reportLanguage }) => {
    try {
        const remoteResult = await callRemoteModel({ text, ocrConfidence, language, reportLanguage });
        if (remoteResult) {
            return remoteResult;
        }
    } catch (error) {
        // Fall back to the deterministic parser when no remote model is configured.
    }

    return heuristicAnalysis({ text, ocrConfidence, language });
};

module.exports = {
    analyzePrescription,
};
