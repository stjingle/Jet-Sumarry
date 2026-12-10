import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = process.env.REACT_APP_API_URL || "";

function App() {
  const [summary, setSummary] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [model, setModel] = useState("text");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSummarize = async () => {
    setError("");

    if (model === "text" && !text.trim()) {
      setError("Please enter some text to summarize.");
      return;
    }

    if (model === "pdf" && !file) {
      setError("Please select a PDF file to summarize.");
      return;
    }

    if (model === "youtube" && !youtubeUrl.trim()) {
      setError("Please enter a YouTube URL to summarize.");
      return;
    }

    setLoading(true);
    setSummary("");

    try {
      let response;

      if (model === "text") {
        response = await axios.post(`${API_URL}/api/summarize/text`, { text });
      } else if (model === "pdf") {
        const formData = new FormData();
        formData.append("file", file);
        response = await axios.post(`${API_URL}/api/summarize/pdf`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        response = await axios.post(`${API_URL}/api/summarize/youtube`, {
          url: youtubeUrl,
        });
      }

      setSummary(response.data.summary);
    } catch (requestError) {
      console.error("Error summarizing content:", requestError);
      const backendMessage = requestError.response?.data?.error;
      setError(backendMessage
        ? `${backendMessage}`
        : "We couldn't connect to the backend. Make sure the Node.js server is running on port 5000.");
    } finally {
      setLoading(false);
    }
  };

  const clearInput = () => {
    setText("");
    setFile(null);
    setYoutubeUrl("");
    setSummary("");
    setError("");
  };

  return (
    <main className="app-shell">
      <section className="summary-card" aria-label="Document summarizer">
        <header className="app-header">
          <img
            className="brand-mark"
            src="/jet-summary-logo.png"
            alt="Jet Summary logo"
          />
          <div className="header-copy">
            <p className="eyebrow">AI Workspace</p>
            <h1>Summary in Speed...</h1>
          </div>
        </header>

        <div className="mode-switcher" role="tablist" aria-label="Content source">
          <button
            type="button"
            role="tab"
            aria-selected={model === "text"}
            className={model === "text" ? "mode-button active" : "mode-button"}
            onClick={() => setModel("text")}
          >
            <span className="mode-icon">Aa</span>
            <span>Text</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={model === "pdf"}
            className={model === "pdf" ? "mode-button active" : "mode-button"}
            onClick={() => setModel("pdf")}
          >
            <span className="mode-icon">PDF</span>
            <span>Document</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={model === "youtube"}
            className={model === "youtube" ? "mode-button active" : "mode-button"}
            onClick={() => setModel("youtube")}
          >
            <span className="mode-icon">▶</span>
            <span>YouTube</span>
          </button>
        </div>

        <div className="input-panel">
          {model === "text" && (
            <div className="field-group">
              <div className="field-heading">
                <label htmlFor="text-input">Paste your text</label>
                <span>{text.length.toLocaleString()} characters</span>
              </div>
              <textarea
                id="text-input"
                placeholder="Paste an article, report, notes, or any text you want to condense..."
                rows="10"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </div>
          )}

          {model === "pdf" && (
            <div className="field-group">
              <label className="pdf-dropzone" htmlFor="pdf-input">
                <span className="upload-icon" aria-hidden="true">↑</span>
                <strong>{file ? file.name : "Choose a PDF document"}</strong>
                <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "PDF files up to 20 MB"}</span>
              </label>
              <input
                id="pdf-input"
                className="visually-hidden"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) => setFile(event.target.files[0] || null)}
              />
            </div>
          )}

          {model === "youtube" && (
            <div className="field-group">
              <label htmlFor="youtube-input">YouTube video URL</label>
              <div className="url-field">
                <span aria-hidden="true">▶</span>
                <input
                  id="youtube-input"
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={youtubeUrl}
                  onChange={(event) => setYoutubeUrl(event.target.value)}
                />
              </div>
            </div>
          )}

          {error && <p className="status-message error" role="alert">{error}</p>}

          <div className="action-row">
            <button type="button" className="secondary-button" onClick={clearInput} disabled={loading}>
              Clear
            </button>
            <button type="button" className="primary-button" onClick={handleSummarize} disabled={loading}>
              {loading ? <><span className="spinner" /> Generating summary</> : <><span aria-hidden="true">✦</span> Generate summary</>}
            </button>
          </div>
        </div>

        {summary && (
          <section className="summary-output">
            <div className="summary-heading">
              <div>
                <p className="eyebrow">Result</p>
                <h2>Summary</h2>
              </div>
              <button
                type="button"
                className="copy-button"
                onClick={() => navigator.clipboard?.writeText(summary)}
              >
                Copy
              </button>
            </div>
            <p>{summary}</p>
          </section>
        )}
      </section>
      <footer className="app-footer">Designed by Jingle Tech.</footer>
    </main>
  );
}

export default App;
