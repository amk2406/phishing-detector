const http = require('http');
const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config();


// custom modules
const index = require('./routes/index');

const app = express();

// Middleware
//app.use(cors({ origin: process.env.CLIENT_URL, }));
//app.use(helmet());
app.use(express.json());

// Serve static files from the React app
app.use(express.static(path.join(__dirname, 'public/static')));

// API routes
app.get('/', index);

app.use((req, res, next) =>{
  console.log(req.method, req.url, req.body)
})

// Start the server
module.exports  = app

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}