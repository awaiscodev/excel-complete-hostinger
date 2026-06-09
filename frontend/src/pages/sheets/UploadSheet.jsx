import { useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaCloudUploadAlt, FaFileExcel } from "react-icons/fa";
import "./UploadSheet.css";

function UploadSheet() {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

  const getToken = () => {
    return localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  };

  const handleFileChange = (event) => {
    setFile(event.target.files[0]);
    setMessage("");
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!file) {
      setMessage("Please select an Excel file before uploading.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_BASE_URL}/api/sheets/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Upload failed.");
      }

      setMessage(data.message || "Sheet uploaded successfully.");
      setFile(null);
      event.target.reset();
    } catch (error) {
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="upload-page">
      <div className="upload-top-actions">
        <Link to="/dashboard" className="upload-back">
          <FaArrowLeft />
          Back
        </Link>

        <Link to="/dashboard/sheets" className="upload-sheets-btn">
          <FaFileExcel />
          Sheets
        </Link>
      </div>

      <section className="upload-card">
        <div className="upload-header">
          <span>Sheet Vault</span>
          <h1>Upload Sheet</h1>
          <p>Upload Excel files securely. Duplicate sheet names are automatically prevented.</p>
        </div>

        <form onSubmit={handleUpload}>
          <label className="upload-dropzone">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
            />

            <FaCloudUploadAlt />

            <strong>{file ? file.name : "Choose Excel File"}</strong>
            <small>Supported formats: .xlsx, .xls, .csv</small>
          </label>

          <button type="submit" className="upload-submit" disabled={loading}>
            {loading ? "Uploading..." : "Upload Sheet"}
          </button>

          {message && <p className="upload-message">{message}</p>}
        </form>
      </section>
    </div>
  );
}

export default UploadSheet;
