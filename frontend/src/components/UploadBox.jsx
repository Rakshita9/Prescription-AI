function UploadBox({
  file,
  language,
  loading,
  onFileChange,
  onLanguageChange,
  onAnalyze,
}) {
  return (
    <div className="upload-box">
      <label className="file-dropzone">
        <input
          type="file"
          accept="image/*"
          onChange={(event) => onFileChange(event.target.files?.[0] || null)}
        />
        <span className="dropzone-title">
          Drop a prescription image or click to upload
        </span>
        <span className="dropzone-subtitle">PNG, JPG, or WEBP up to 10 MB</span>
        {file ? <span className="selected-file">{file.name}</span> : null}
      </label>

      <div className="field-row">
        <label>
          <span>OCR language</span>
          <select
            value={language}
            onChange={(event) => onLanguageChange(event.target.value)}
          >
            <option value="auto">Auto detect</option>
            <option value="english">English</option>
            <option value="hindi">Hindi</option>
            <option value="bilingual">Hindi + English</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        className="primary-button"
        onClick={onAnalyze}
        disabled={loading}
      >
        {loading ? "Analyzing prescription..." : "Summarize prescription"}
      </button>
    </div>
  );
}

export default UploadBox;
