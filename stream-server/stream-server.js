// stream-server.js
const express = require("express");
const cors = require('cors')
const path = require('path')

require('dotenv').config()

const app = express();

app.use(cors())

// Configura o EJS como engine de views
app.set("view engine", "ejs");
// Pasta onde ficarão seus arquivos .ejs
app.set("views", path.join(__dirname, "views"));

// Defina aqui o IP PÚBLICO permitido
// 1) Você pode definir direto na string abaixo
// 2) Ou usar a variável de ambiente ALLOWED_IP
const ALLOWED_IP = process.env.ALLOWED_IP || "127.0.0.1"; 

// Aceita qualquer binário bruto no /frame (até 10MB por request)
app.use("/frame", express.raw({ type: "*/*", limit: "10mb" }));

// Lista de clientes conectados no /stream
const clients = new Set();

/**
 * Endpoint que recebe um frame (imagem JPEG)
 * e empurra para todos os clientes conectados no /stream.
 */
app.post("/frame", (req, res) => {
  const frame = req.body; // Buffer

  if (!frame || !frame.length) {
    return res.sendStatus(400);
  }

  for (const client of clients) {
    client.write(`--frame\r\n`);
    client.write(`Content-Type: image/jpeg\r\n`);
    client.write(`Content-Length: ${frame.length}\r\n\r\n`);
    client.write(frame);
    client.write(`\r\n`);
  }

  res.sendStatus(200);
});

app.get("/monitor", (req, res) => {
  const title = "Monitoramento";
  const url = "http://localhost:3000";

  res.render("monitor", {
    title,
    url,
  });

})

/**
 * Endpoint de stream: navegador pode abrir com <img src="/stream?ip=XXX.XXX.XXX.XXX">
 * Só libera se o IP da query for igual ao ALLOWED_IP definido acima.
 */
app.get("/stream", (req, res) => {
  const clientIpFromQuery = req.query.ip;

  if (!clientIpFromQuery) {
    console.log("Tentativa de acesso ao /stream sem ?ip= na URL.");
    return res.status(403).send("IP não informado.");
  }

  if (clientIpFromQuery !== ALLOWED_IP) {
    console.log(
      `Tentativa de acesso ao /stream com IP não autorizado: ${clientIpFromQuery}. Permitido: ${ALLOWED_IP}`
    );
    return res.status(403).send("IP não autorizado.");
  }

  // A partir daqui, IP está autorizado
  res.writeHead(200, {
    "Content-Type": "multipart/x-mixed-replace; boundary=frame",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "Pragma": "no-cache",
  });

  clients.add(res);
  console.log("Cliente conectado no /stream. Total:", clients.size);

  req.on("close", () => {
    clients.delete(res);
    console.log("Cliente desconectado. Total:", clients.size);
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Stream server rodando em http://localhost:${PORT}`);
  console.log(`IP permitido: ${ALLOWED_IP}`);
  console.log(`Stream:   http://localhost:${PORT}/stream?ip=${ALLOWED_IP}`);
});
