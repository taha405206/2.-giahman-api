const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use((req, res, next) => {
  console.log("REQ_START:", req.method, req.url);
  console.log("REQ_ORIGIN:", req.headers.origin);

  req.on("aborted", () => {
    console.log("REQ_ABORTED:", req.method, req.url);
  });

  res.on("finish", () => {
    console.log("RES_FINISH:", req.method, req.url,
      "status:", res.statusCode);
  });

  res.on("close", () => {
    console.log("RES_CLOSE:", req.method, req.url,
      "finished:", res.writableFinished);
  });

  next();
});
app.use((req, res, next) => {
  console.log("INCOMING:", req.method, req.url);
  next();
});
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});
app.post("/debug-upload", (req, res) => {
  let totalBytes = 0;

  req.on("data", (chunk) => {
    totalBytes += chunk.length;
  });

  req.on("end", () => {
    console.log("DEBUG_UPLOAD_COMPLETE:", totalBytes);

    res.status(200).json({
      success: true,
      receivedBytes: totalBytes
    });
  });

  req.on("aborted", () => {
    console.log("DEBUG_UPLOAD_ABORTED:", totalBytes);
  });

  req.on("error", (err) => {
    console.error("DEBUG_UPLOAD_ERROR:", err.message);
  });
});
app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "GiahMan API is running 🌱",
  });
});
app.post("/identify-gemini-url", async (req, res) => {
  try {
    const imageUrl = req.body.imageUrl;

    if (!imageUrl) {
      return res.status(400).json({ error: "Image URL is required" });
    }

    const parsedUrl = new URL(imageUrl);

    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname !== "res.cloudinary.com" ||
      !parsedUrl.pathname.startsWith("/y0phtclh/image/upload/")
    ) {
      return res.status(400).json({ error: "Invalid image URL" });
    }

    console.log("Downloading image from Cloudinary...");

    const imageResponse = await fetch(imageUrl);

    if (!imageResponse.ok) {
      return res.status(400).json({ error: "Could not download image" });
    }

    const mimeType = imageResponse.headers.get("content-type");

    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      return res.status(400).json({ error: "Unsupported image format" });
    }

    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());

    if (imageBuffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ error: "Image is too large" });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Gemini API key is missing" });
    }

    const image = imageBuffer.toString("base64");

    console.log("Image received from Cloudinary:", imageBuffer.length);

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=" +
        encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      body: JSON.stringify({
  generationConfig: {
    responseMimeType: "application/json"
  },
  contents: [{
    parts: [
      {
        text: `تصویر را بررسی کن و فقط یک JSON معتبر به زبان فارسی برگردان:
{
  "persianName": "نام فارسی",
  "englishName": "نام انگلیسی",
  "scientificName": "نام علمی",
  "watering": "روش آبیاری",
  "light": "نیاز نوری",
  "temperature": "دمای مناسب",
  "location": "مکان مناسب نگهداری",
  "description": "معرفی کامل و نکات نگهداری"
}
اگر مطمئن نیستی، در نام فارسی از عبارت «احتمالاً» استفاده کن.`
      },
      {
        inline_data: {
          mime_type: mimeType,
          data: image
        }
      }
    ]
  }]
})
    const result = await response.json();

    console.log("Gemini HTTP status:", response.status);

    return res.status(response.status).json(result);

  } catch (error) {
    console.error("Cloudinary identification error:", error);
    return res.status(500).json({
      error: "Plant identification failed"
    });
  }
});
app.post("/identify-gemini", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Image is required" });
    }

    const image = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype || "image/jpeg";

    console.log("IMAGE RECEIVED:", true, "SIZE:", req.file.size);

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Gemini API key is missing" });
    }

    console.log("Sending request to Gemini...");

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=" +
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
                text:`شما متخصص شناسایی و نگهداری گیاهان هستید. تصویر را بررسی کن و فقط یک JSON معتبر، بدون Markdown و بدون توضیح اضافه، به زبان فارسی برگردان با این ساختار:
{
  "persianName": "نام رایج فارسی گیاه",
  "englishName": "نام انگلیسی گیاه",
  "scientificName": "نام علمی گیاه",
  "watering": "روش و زمان آبیاری",
  "light": "نیاز نوری",
  "temperature": "دمای مناسب",
  "location": "مکان مناسب نگهداری مثل اتاق، پذیرایی یا فضای باز",
  "description": "معرفی کامل گیاه و نکات مهم نگهداری"
}
اگر از شناسایی مطمئن نیستی، در نام فارسی بنویس «احتمالاً» و میزان اطمینان را در توضیحات مشخص کن.`
              },
              {
                inline_data: {
                  mime_type: mimeType,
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
