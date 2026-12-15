const express = require("express");
const dotenv = require("dotenv"); // This loads all variables from .env file into: process.env
const cors = require("cors");
const connectDB = require("./config/db")
const authRoutes = require("./routes/authRoutes");
const examRoutes = require("./routes/examRoutes")
const attemptRoutes = require("./routes/attemptRoutes")
const orgRoutes = require("./routes/organizationRoutes");
const { setIo } = require("./socket");
const { finishExpiredAttempts } = require("./services/attemptAnswers");

const http = require("http");
const { Server } = require("socket.io");


dotenv.config();
async function checkExpiredAttempts() {
  try {
    await finishExpiredAttempts();
  } catch (error) {
    console.error("Unable to finalize expired attempts:", error.message);
  } finally {
    setTimeout(checkExpiredAttempts, 15_000).unref();
  }
}
connectDB().then(checkExpiredAttempts);

const app = express();
const server = http.createServer({ headersTimeout: 15_000, requestTimeout: 60_000, keepAliveTimeout: 65_000 }, app);
const allowedOrigins = [
  "http://localhost:5173",
  "https://examnova-saas-platform.vercel.app",
].filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
  },
});

setIo(io);

io.on("connection", (socket) => {
  socket.on("join-teacher-room", (teacherId) => {
    const roomName = `teacher:${teacherId}`;
    socket.join(roomName);
  });
});



// Middleware
app.use(express.json({ limit: "100kb" })); //1.Allows server to read JSON data from request body 2.Used in POST/PUT requests
app.use(cors()); // Cross-Origin Resource Sharing
app.use("/api/auth", authRoutes);
app.use("/api/exams", examRoutes)
app.use("/api/student", attemptRoutes)
app.use("/api/org", orgRoutes);

// Test Route
app.get("/", (req, res) => {
  res.send("ExamNova API is running...");
});

const PORT = process.env.PORT || 5000;

// Leave room for simultaneous submissions and repeat clicks when idle sockets reconnect.
server.listen({ port: PORT, host: process.env.HOST, backlog: 1024 });
module.exports = server;
