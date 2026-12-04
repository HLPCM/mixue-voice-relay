const http = require("http");
const WebSocket = require("ws");
const url = require("url");

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Mixue Voice Relay Server is Running!");
});

const wss = new WebSocket.Server({ server });
// Lưu kết nối theo phòng: rooms[roomId] = { phone: ws, device: ws }
const rooms = {};

wss.on("connection", (ws, req) => {
  const query = url.parse(req.url, true).query;
  const room = query.room || "mixue_westlake";
  const role = query.role; // "phone" hoặc "device"

  if (!rooms[room]) rooms[room] = { phone: null, device: null };

  if (role === "phone" || role === "device") {
    if (rooms[room][role] && rooms[room][role].readyState === WebSocket.OPEN) {
      rooms[room][role].close();
    }
    rooms[room][role] = ws;
    console.log(`[${room}] ${role} da ket noi`);

    // Báo trạng thái online của quán cho điện thoại
    if (role === "device" && rooms[room].phone?.readyState === WebSocket.OPEN) {
      rooms[room].phone.send(JSON.stringify({ type: "device_status", online: true }));
    }
    if (role === "phone") {
      const devOnline = rooms[room].device?.readyState === WebSocket.OPEN;
      ws.send(JSON.stringify({ type: "device_status", online: devOnline }));
    }
  }

  ws.on("message", (data, isBinary) => {
    const targetRole = role === "phone" ? "device" : "phone";
    const target = rooms[room]?.[targetRole];
    if (target && target.readyState === WebSocket.OPEN) {
      target.send(data, { binary: isBinary });
    }
  });

  ws.on("close", () => {
    if (rooms[room]?.[role] === ws) {
      rooms[room][role] = null;
      console.log(`[${room}] ${role} ngat ket noi`);
      if (role === "device" && rooms[room].phone?.readyState === WebSocket.OPEN) {
        rooms[room].phone.send(JSON.stringify({ type: "device_status", online: false }));
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Listening on port " + PORT));