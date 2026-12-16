
const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use((req, res, next) => {
  console.log("Incoming request:", req.method, req.path);
  console.log("Origin:", req.headers.origin);
  next();
});

app.use(cors());
app.options("*", cors());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "GiahMan API is running 🌱",
  });
});

app.post("/identify", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "Image is required",
      });
    }

    const apiKey = process.env.PLANTNET_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "API key is not configured",
      });
    }

    const form = new FormData();

    const imageBlob = new Blob([req.file.buffer], {
      type: req.file.mimetype,
    });

    form.append("images", imageBlob, "plant.jpg");
    form.append("organs", "auto");

    console.log("Sending image to PlantNet...");

    const response = await fetch(
      "https://my-api.plantnet.org/v2/identify/all?api-key=" +
        encodeURIComponent(apiKey),
      {
        method: "POST",
        body: form,
      }
    );

    const result = await response.text();

    console.log("PlantNet status:", response.status);

    res
      .status(response.status)
      .type("application/json")
      .send(result);

  } catch (error) {
    console.error("IDENTIFY SERVER ERROR:", error);

    res.status(500).json({
      error: "Plant identification failed",
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`GiahMan API running on port ${PORT}`);
});
