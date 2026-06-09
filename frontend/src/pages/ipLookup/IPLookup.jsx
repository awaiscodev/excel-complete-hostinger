import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaGlobe,
  FaMapMarkerAlt,
  FaNetworkWired,
  FaSearchLocation,
} from "react-icons/fa";
import "./IPLookup.css";

function IPLookup() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "admin";

  const [ipAddress, setIpAddress] = useState("");
  const [lookupResult, setLookupResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const lastSearchedIp = useRef("");
  const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

  const getToken = () => {
    return localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  };

  const isCompleteIp = (value) => {
    const ipRegex =
      /^(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/;

    return ipRegex.test(value.trim());
  };

  const handleIpChange = (event) => {
    const value = event.target.value;

    setIpAddress(value);
    setMessage("");
    setLookupResult(null);

    if (!value.trim()) {
      lastSearchedIp.current = "";
    }
  };

  useEffect(() => {
    const cleanIp = ipAddress.trim();

    if (!cleanIp || !isCompleteIp(cleanIp)) return;
    if (lastSearchedIp.current === cleanIp) return;

    const autoSearchTimer = setTimeout(async () => {
      try {
        lastSearchedIp.current = cleanIp;
        setLoading(true);
        setMessage("");

        const response = await fetch(`${API_BASE_URL}/api/ip/lookup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
          },
          body: JSON.stringify({
            ip: cleanIp,
            ipAddress: cleanIp,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "IP lookup failed.");
        }

        setLookupResult(data.data || data.lookup || data.result || data);
        setMessage("IP lookup successful.");
      } catch (error) {
        setLookupResult(null);
        setMessage(error.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }, 700);

    return () => clearTimeout(autoSearchTimer);
  }, [ipAddress, API_BASE_URL]);

  const getValue = (keys) => {
    if (!lookupResult) return "N/A";

    for (const key of keys) {
      if (
        lookupResult[key] !== undefined &&
        lookupResult[key] !== null &&
        lookupResult[key] !== ""
      ) {
        return lookupResult[key];
      }
    }

    return "N/A";
  };

  const resultCards = [
    { label: "IP Address", value: getValue(["ip", "query", "ipAddress"]), icon: <FaGlobe /> },
    { label: "Country", value: getValue(["country", "country_name", "countryName"]), icon: <FaMapMarkerAlt /> },
    { label: "State", value: getValue(["state", "region", "regionName"]), icon: <FaMapMarkerAlt /> },
    { label: "City", value: getValue(["city"]), icon: <FaMapMarkerAlt /> },
    { label: "ZIP", value: getValue(["zip", "postal", "postalCode"]), icon: <FaMapMarkerAlt /> },
    { label: "Latitude", value: getValue(["lat", "latitude"]), icon: <FaMapMarkerAlt /> },
    { label: "Longitude", value: getValue(["lon", "lng", "longitude"]), icon: <FaMapMarkerAlt /> },
    { label: "Time Zone", value: getValue(["timezone", "timeZone"]), icon: <FaGlobe /> },
    { label: "ISP", value: getValue(["isp", "org", "organization"]), icon: <FaNetworkWired /> },
    { label: "ASN", value: getValue(["as", "asn"]), icon: <FaNetworkWired /> },
  ];

  return (
    <div className="ip-lookup-page">
      <aside className="ip-lookup-sidebar">
        <div>
          <div className="ip-lookup-logo">Sheet Vault</div>

          <nav className="ip-lookup-nav">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/dashboard/sheets">Sheets</Link>

            {isAdmin && <Link to="/dashboard/upload">Upload Sheet</Link>}
            {isAdmin && <Link to="/dashboard/access">Access Control</Link>}

            <Link to="/dashboard/ip-lookup" className="active">
              IP Lookup
            </Link>
          </nav>
        </div>

        <Link to="/dashboard" className="ip-lookup-back">
          <FaArrowLeft />
          Back
        </Link>
      </aside>

      <main className="ip-lookup-main">
        <header className="ip-lookup-header">
          <div>
            <span className="ip-lookup-badge">
              <FaSearchLocation />
              Manual IP Lookup
            </span>
            <h1>IP Lookup</h1>
            <p>Enter any IP address and view location, ISP, ASN and timezone details.</p>
          </div>
        </header>

        <section className="ip-lookup-card">
          <form className="ip-lookup-form">
            <div className="ip-lookup-field">
              <label htmlFor="ipAddress">IP Address</label>
              <input
                id="ipAddress"
                type="text"
                placeholder="Example: 8.8.8.8"
                value={ipAddress}
                onChange={handleIpChange}
              />
            </div>

            <button type="button" disabled={loading}>
              {loading ? "Searching..." : "Auto Lookup"}
            </button>
          </form>

          {message && (
            <div className={lookupResult ? "ip-message success" : "ip-message error"}>
              {message}
            </div>
          )}
        </section>

        <section className="ip-result-section">
          {lookupResult ? (
            <div className="ip-result-grid">
              {resultCards.map((item) => (
                <div className="ip-result-card" key={item.label}>
                  <div className="ip-result-icon">{item.icon}</div>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="ip-empty-state">
              <div className="ip-empty-icon">
                <FaSearchLocation />
              </div>
              <h3>No lookup result yet</h3>
              <p>Complete IP address enter karein. Search automatic ho jayegi.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default IPLookup;