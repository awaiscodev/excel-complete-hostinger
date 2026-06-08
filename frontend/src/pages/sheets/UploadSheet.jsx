import { useState } from "react";
import { FaArrowLeft, FaCloudUploadAlt, FaExclamationTriangle } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import "./UploadSheet.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function UploadSheet() {
  const navigate = useNavigate();

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleFileChange = (event) => {
    setSelectedFile(event.target.files[0] || null);
    setMessage(null);
  };

  const getUploadedSheetId = (data) => {
    return (
      data?.sheet?.id ||
      data?.data?.id ||
      data?.uploadedSheet?.id ||
      data?.sheetId ||
      data?.id ||
      null
    );
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      setMessage({
        type: "error",
        text: "Please select an Excel file first.",
      });
      return;
    }

    try {
      setUploading(true);
      setMessage(null);

      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(`${API_BASE_URL}/api/sheets/upload`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage({
          type: response.status === 409 ? "duplicate" : "error",
          text: data?.message || "Upload failed.",
        });
        return;
      }

      const uploadedSheetId = getUploadedSheetId(data);

      if (!uploadedSheetId) {
        setMessage({
          type: "error",
          text: "Sheet uploaded, lekin sheet ID response me nahi mili.",
        });
        return;
      }

      setSelectedFile(null);
      navigate(`/dashboard/sheets/${uploadedSheetId}`);
    } catch (error) {
      console.error("Upload error:", error);
      setMessage({
        type: "error",
        text: "Upload failed. Backend connection check karein.",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-page">
      <Link to="/dashboard" className="upload-back">
        <FaArrowLeft /> Back
      </Link>

      <main className="upload-card">
        <span className="upload-badge">Sheet Vault</span>
        <h1>Upload Sheet</h1>
        <p>Excel file upload karein. Same name ki file dobara upload nahi hogi.</p>

        {message && (
          <div className={`upload-alert upload-alert-${message.type}`}>
            <FaExclamationTriangle />
            <div>
              <strong>
                {message.type === "duplicate" ? "Duplicate File Detected" : "Upload Alert"}
              </strong>
              <span>{message.text}</span>
            </div>
          </div>
        )}

        <form className="upload-form" onSubmit={handleUpload}>
          <label className="upload-dropbox">
            <FaCloudUploadAlt />
            <strong>{selectedFile ? selectedFile.name : "Choose Excel File"}</strong>
            <span>Supported format: .xlsx, .xls, .csv</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} />
          </label>

          <button type="submit" disabled={uploading}>
            {uploading ? "Uploading..." : "Upload Sheet"}
          </button>
        </form>
      </main>
    </div>
  );
}

export default UploadSheet;