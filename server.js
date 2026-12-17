const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();
app.use((req, res, next) => {
  console.log("REQUEST:", req.method, req.path);
  console.log("ORIGIN:", req.headers.origin);
  next();
});

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
  },
});

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "GiahMan API is running 🌱",
  });
});

app.post("/identify-gemini", async (req, res) => {
  try {
    const { image, mimeType } = req.body;
    console.log("IMAGE RECEIVED:", !!image, "SIZE:", image?.length);

    if (!image) {
      return res.status(400).json({ error: "Image is required" });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Gemini API key is missing" });
    }
    console.log("Sending request to Gemini...");
    const response = await fetch(
     "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
        encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                text: "Identify this plant. Return its likely Persian name, scientific name, and a short description in Persian. If uncertain, say so."
              },
              {
                inline_data: {
                  mime_type: mimeType || "image/jpeg",
                  data: image
                }
              }
            ]
          }]
        })
      }
    );
    
    console.log("Gemini HTTP status:", response.status);
    const result = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", result);
      return res.status(response.status).json(result);
    }

    res.json(result);

  } catch (error) {
    console.error("Gemini server error:", error);
    res.status(500).json({ error: "Gemini identification failed" });
  }
});
// شناسایی با PlantNet
app.post("/identify", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Image is required" });
    }

    const apiKey = process.env.PLANTNET_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "PlantNet API key is missing" });
    }

    const form = new FormData();
    form.append("images", new Blob([req.file.buffer], {
      type: req.file.mimetype,
    }), "plant.jpg");
    form.append("organs", "auto");

    const response = await fetch(
      "https://my-api.plantnet.org/v2/identify/all?api-key=" +
        encodeURIComponent(apiKey),
      {
        method: "POST",
        body: form,
      }
    );

    const result = await response.text();
    res.status(response.status).type("application/json").send(result);

  } catch (error) {
    console.error("PlantNet error:", error);
    res.status(500).json({ error: "PlantNet identification failed" });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`GiahMan API running on port ${PORT}`);
});
