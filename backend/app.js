const path = require("path");
const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const { GoogleGenAI } = require("@google/genai");
const { YoutubeTranscript } = require("youtube-transcript");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const allowedOrigins = (process.env.ALLOWED_ORIGINS ||
  "http://localhost:3000,http://127.0.0.1:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  }),
);
app.use(express.json());

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

async function getSummary(prompt) {
  const client = getGeminiClient();
  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: `Summarize clearly and concisely:\n\n${prompt}`,
  });

  if (!response.text) {
    throw new Error("Gemini returned an empty summary");
  }

  return response.text.trim();
}

function parseYouTubeVideoId(videoUrl) {
  let url;

  try {
    url = new URL(videoUrl);
  } catch {
    return null;
  }

  if (url.hostname === "youtu.be") {
    return url.pathname.split("/").filter(Boolean)[0] || null;
  }

  if (
    url.hostname === "youtube.com" ||
    url.hostname === "www.youtube.com" ||
    url.hostname === "m.youtube.com"
  ) {
    if (url.pathname === "/watch") {
      return url.searchParams.get("v");
    }

    const parts = url.pathname.split("/").filter(Boolean);
    if (["embed", "shorts"].includes(parts[0])) {
      return parts[1] || null;
    }
  }

  return null;
}

function sendError(response, error) {
  const message = error instanceof Error ? error.message : "Unexpected server error";
  response.status(500).json({ error: message });
}

async function summarizeText(request, response) {
  const text = request.body?.text;

  if (typeof text !== "string" || !text.trim()) {
    return response.status(400).json({ error: "No text provided" });
  }

  try {
    const summary = await getSummary(
      `Please summarize the following text:\n\n${text}`,
    );
    return response.json({ summary });
  } catch (error) {
    return sendError(response, error);
  }
}

async function summarizePdf(request, response) {
  if (!request.file) {
    return response.status(400).json({ error: "No file part" });
  }

  if (!request.file.originalname.toLowerCase().endsWith(".pdf")) {
    return response.status(400).json({ error: "File is not a PDF" });
  }

  try {
    const pdf = await pdfParse(request.file.buffer);
    const text = pdf.text?.trim();

    if (!text) {
      return response
        .status(400)
        .json({ error: "No readable text found in the PDF" });
    }

    const summary = await getSummary(
      `Please summarize the following PDF content:\n\n${text}`,
    );
    return response.json({ summary });
  } catch (error) {
    return sendError(response, error);
  }
}

async function summarizeYouTube(request, response) {
  const videoUrl = request.body?.url || request.body?.video_url;

  if (typeof videoUrl !== "string" || !videoUrl.trim()) {
    return response.status(400).json({ error: "No video URL provided" });
  }

  const videoId = parseYouTubeVideoId(videoUrl);
  if (!videoId) {
    return response.status(400).json({ error: "Invalid YouTube URL" });
  }

  try {
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);
    const transcriptText = transcript.map((entry) => entry.text).join(" ").trim();

    if (!transcriptText) {
      return response
        .status(400)
        .json({ error: "No transcript text found for this video" });
    }

    const summary = await getSummary(
      `Please summarize the following YouTube transcript:\n\n${transcriptText}`,
    );
    return response.json({ summary });
  } catch (error) {
    return sendError(response, error);
  }
}

const registerRoutes = (router) => {
  router.post("/api/summarize/text", summarizeText);
  router.post("/summarize/text", summarizeText);
  router.post("/api/summarize/pdf", upload.single("file"), summarizePdf);
  router.post("/summarize/pdf", upload.single("file"), summarizePdf);
  router.post("/api/summarize/youtube", summarizeYouTube);
  router.post("/summarize/youtube", summarizeYouTube);
};

registerRoutes(app);

app.use((error, request, response, next) => {
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "File exceeds the 20 MB limit"
        : error.message;
    return response.status(400).json({ error: message });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return response.status(400).json({ error: "Invalid JSON payload" });
  }

  return next(error);
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => {
    console.log(`Jet Summary backend listening on port ${port}`);
  });
}

module.exports = app;
module.exports.parseYouTubeVideoId = parseYouTubeVideoId;
