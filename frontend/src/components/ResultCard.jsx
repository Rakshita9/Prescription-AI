const confidenceClass = (confidence) => {
  if (confidence < 50) {
    return "card-bad";
  }

  if (confidence < 75) {
    return "card-warn";
  }

  return "card-good";
};

function ResultCard({ medicine, index, rawLine }) {
  const confidence = medicine.confidence ?? 0;
  const displayName = medicine.name || rawLine || "Unknown medicine";
  const displayStrength = medicine.strength || "-";
  const displayDosage = medicine.dosage || "-";
  const displayFrequency = medicine.frequency || "-";
  const displayDuration = medicine.duration || "-";
  const displayTiming = medicine.timing || "-";

  return (
    <article className={`medicine-card ${confidenceClass(confidence)}`}>
      <div className="medicine-card-head">
        <span className="card-index">{String(index + 1).padStart(2, "0")}</span>
        <span className="confidence-pill">{confidence}%</span>
      </div>

      <h3>{displayName}</h3>
      <p className="medicine-note">
        {medicine.uncertain
          ? "Low confidence — verify against the original prescription."
          : "Detected with acceptable confidence."}
      </p>

      <dl>
        <div>
          <dt>Strength</dt>
          <dd>{displayStrength}</dd>
        </div>
        <div>
          <dt>Dosage</dt>
          <dd>{displayDosage}</dd>
        </div>
        <div>
          <dt>Frequency</dt>
          <dd>{displayFrequency}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{displayDuration}</dd>
        </div>
        <div>
          <dt>Timing</dt>
          <dd>{displayTiming}</dd>
        </div>
      </dl>

      {medicine.notes ? (
        <p className="card-footnote">{medicine.notes}</p>
      ) : null}
    </article>
  );
}

export default ResultCard;
