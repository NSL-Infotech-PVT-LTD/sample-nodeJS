const express = require('express');
const cors = require("cors");
require("dotenv").config();
const http = require('http');

const app = express();

app.use(cors());

// Raw body middleware for webhook routes
app.use('/user/stripe/webhook', express.raw({ type: 'application/json' }));
app.use('/sumsub/webhook', express.raw({ type: 'application/json' }));

// JSON parsing middleware for all other routes
app.use(express.json());

var usersRouter = require('./routes/users');
app.use(usersRouter);

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
const { initSocket } = require('./config/services/socket');
initSocket(server);


const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
