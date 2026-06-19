from fastapi import FastAPI, File, UploadFile
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
import easyocr
import numpy as np

app = FastAPI()
model = SentenceTransformer('all-MiniLM-L6-v2')
reader = easyocr.Reader(['en'], gpu=False)

class EmbedRequest(BaseModel):
    texts: list[str]

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/embed")
def embed(request: EmbedRequest):
    vectors = model.encode(request.texts).tolist()
    return {"vectors": vectors}

@app.post("/ocr")
async def ocr(image: UploadFile = File(...)):
    # Read image bytes
    image_bytes = await image.read()

    # Run EasyOCR
    results = reader.readtext(image_bytes)

    # Extract text with layout info - convert numpy to native Python types
    extracted = []
    for (bbox, text, confidence) in results:
        # Convert bbox numpy arrays to lists of native Python ints
        bbox_list = [[int(coord) for coord in point] for point in bbox]
        extracted.append({
            "text": text,
            "confidence": float(confidence),
            "bbox": bbox_list
        })

    # Also return plain text
    plain_text = "\n".join([item["text"] for item in extracted])

    return {
        "plain_text": plain_text,
        "detailed": extracted
    }