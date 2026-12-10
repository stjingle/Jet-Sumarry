from flask import Flask, request, jsonify
from flask_cors import CORS
from google import genai
from youtube_transcript_api import YouTubeTranscriptApi
import fitz
from dotenv import load_dotenv
import os

load_dotenv(dotenv_path=os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))
api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None

app = Flask(__name__)
allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
CORS(app, origins=[origin.strip() for origin in allowed_origins.split(',') if origin.strip()])


def get_summary(prompt):
    if not client:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=f"Summarize clearly and concisely:\n\n{prompt}",
    )
    return response.text.strip()


@app.route("/api/summarize/text", methods=['POST'])
@app.route("/summarize/text", methods=['POST'])
def summarize_text():
    data = request.get_json(silent=True) or {}
    text = data.get('text')
    if not text:
        return jsonify({"error": "No text provided"}), 400

    try:
        prompt = f"Please summarize the following text:\n\n{text}"
        return jsonify({"summary": get_summary(prompt)})
    except Exception as error:
        return jsonify({"error": str(error)}), 500


@app.route("/api/summarize/pdf", methods=['POST'])
@app.route("/summarize/pdf", methods=['POST'])
def summarize_pdf():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    if not file.filename.endswith('.pdf'):
        return jsonify({"error": "File is not a PDF"}), 400

    pdf_document = fitz.open(stream=file.read(), filetype="pdf")
    text = ""
    for page in pdf_document:
        text += page.get_text()

    if not text.strip():
        return jsonify({"error": "No readable text found in the PDF"}), 400

    try:
        prompt = f"Please summarize the following PDF content:\n\n{text}"
        return jsonify({"summary": get_summary(prompt)})
    except Exception as error:
        return jsonify({"error": str(error)}), 500


@app.route("/api/summarize/youtube", methods=['POST'])
@app.route("/summarize/youtube", methods=['POST'])
def summarize_youtube():
    data = request.get_json(silent=True) or {}
    video_url = data.get("url") or data.get("video_url")
    if not video_url:
        return jsonify({"error": "No video URL provided"}), 400

    try:
        if "v=" in video_url:
            video_id = video_url.split("v=", 1)[1].split("&", 1)[0]
        elif "youtu.be/" in video_url:
            video_id = video_url.split("youtu.be/", 1)[1].split("?", 1)[0]
        else:
            return jsonify({"error": "Invalid YouTube URL"}), 400

        transcript_list = YouTubeTranscriptApi().fetch(video_id)
        transcript_text = " ".join(entry.text for entry in transcript_list)
        prompt = f"Please summarize the following YouTube transcript:\n\n{transcript_text}"
        return jsonify({"summary": get_summary(prompt)})
    except Exception as error:
        return jsonify({"error": str(error)}), 500


if __name__ == "__main__":
    app.run(debug=True)