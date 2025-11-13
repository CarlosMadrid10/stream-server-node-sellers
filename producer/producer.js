// producer.js
const puppeteer = require("puppeteer");
const axios = require("axios");

const SITES = [
  "https://youtube.com",
  "https://www.google.com"
  // coloque mais se quiser
];

// Configurações principais
const FPS = Number(process.env.FPS || 4);              // quadros por segundo
const DWELL_SECONDS = Number(process.env.DWELL || 5);  // tempo em cada site
const WIDTH = Number(process.env.WIDTH || 1920);
const HEIGHT = Number(process.env.HEIGHT || 1080);

// Endpoint que recebe os frames
const FRAME_ENDPOINT = process.env.FRAME_ENDPOINT || "http://localhost:3000/frame";

// Auxiliar de espera
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    defaultViewport: {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1, // você pode subir para 2 se quiser mais nitidez (custa CPU)
    },
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
    ],
  });

  const page = await browser.newPage();
  console.log("Produtor iniciado. Resolução:", WIDTH, "x", HEIGHT);
  console.log("FPS:", FPS, "| Dwell (s):", DWELL_SECONDS);
  console.log("Enviando frames para:", FRAME_ENDPOINT);

  try {
    // Loop infinito de rotação dos sites
    while (true) {
      for (const url of SITES) {
        console.log("Abrindo:", url);
        await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 });

        const totalFrames = Math.floor(FPS * DWELL_SECONDS);
        const frameIntervalMs = 1000 / FPS;

        for (let i = 0; i < totalFrames; i++) {
          const started = Date.now();

          // Screenshot em JPEG (qualidade alta)
          const buffer = await page.screenshot({
            type: "jpeg",
            quality: 90, // 0-100 – aqui está a "taxa" da qualidade/bitrate
            fullPage: false,
          });

          // Envia frame para o endpoint
          try {
            await axios.post(FRAME_ENDPOINT, buffer, {
              headers: { "Content-Type": "image/jpeg" },
              maxContentLength: Infinity,
              maxBodyLength: Infinity,
            });
          } catch (err) {
            console.error("Erro ao enviar frame:", err.message);
          }

          const elapsed = Date.now() - started;
          const wait = frameIntervalMs - elapsed;
          if (wait > 0) {
            await sleep(wait);
          }
        }
      }
    }
  } catch (err) {
    console.error("Erro no produtor:", err);
  } finally {
    await browser.close();
  }
})();
