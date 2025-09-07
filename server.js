const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // set to your frontend origin in prod
    methods: ["GET", "POST"],
  },
});

// { [roomId]: { code: string, users: Array<{id, username}> } }
const rooms = {};

io.on("connection", (socket) => {
  console.log("🟢 Connected:", socket.id);

  socket.on("join-room", ({ roomId, username }) => {
    socket.join(roomId);

    if (!rooms[roomId]) {
      rooms[roomId] = {
        code: `// Start coding here...\n`,
        users: [],
      };
    }

    rooms[roomId].users.push({ id: socket.id, username });

    // ✅ send current code only to the new user
    socket.emit("code-sync", rooms[roomId].code);

    // ✅ personal welcome
    socket.emit("welcome", `Welcome ${username}!`);

    // ✅ notify others in the room
    socket.broadcast.to(roomId).emit("user-joined", `${username} joined the room`);

    // ✅ update user list for everyone
    io.to(roomId).emit("user-list", rooms[roomId].users);

    console.log(`${username} joined ${roomId}`);
  });

  socket.on("code-change", ({ roomId, code }) => {
    if (!rooms[roomId]) return;
    rooms[roomId].code = code;
    socket.to(roomId).emit("code-sync", code);
  });

  socket.on("disconnect", () => {
    // remove from all rooms they were part of
    Object.keys(rooms).forEach((rid) => {
      const before = rooms[rid].users.length;
      const user = rooms[rid].users.find((u) => u.id === socket.id);

      rooms[rid].users = rooms[rid].users.filter((u) => u.id !== socket.id);
      const after = rooms[rid].users.length;

      if (before !== after) {
        if (user) {
          socket.broadcast.to(rid).emit("user-left", `${user.username} left the room`);
        }

        io.to(rid).emit("user-list", rooms[rid].users);

        if (after === 0) delete rooms[rid]; // clean up empty rooms
      }
    });

    console.log("🔴 Disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 9000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});


