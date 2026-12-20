const http = require('http');
const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
const ratelimit = require('express-rate-limit');
dotenv.config();


// custom modules
const index = require('./routes/index');

const {AI} = require('./service/ai')
// config the ai
const ai = new AI({
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    temperature: 0.7,
    maxOutputTokens: 1024,
    systemInstruction: require('./service/instruction/phishing')
});

console.log('AI initialized with model:', ai.model);

const app = express();


// Middleware
//app.use(cors({ origin: process.env.CLIENT_URL, }));
//app.use(helmet());
app.use(express.json());

// Serve static files from the React app
app.use(express.static(path.join(__dirname, 'public/static')));

app.use((req, res, next) =>{
  console.log(req.method, req.url, req.body)
  next()
})

app.use(ratelimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // limit each IP to 15 requests per windowMs,
  handler: (req, res) =>{
    return res.status(429).sendFile(path.resolve('public', '429.html'))
  }
}))

// API routes
app.get('/', index);

const limiter = ratelimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15 // limit each IP to 15 requests per windowMs
});
app.use(ai.middleware());

app.post('/api/analyze', limiter, require('./service/validate-body'), async (req, res, next) =>{
    try {
      
        const result = await req.ai.analyzePhishing(
            req.validated.content,
            req.validated.type
        );
        
        // to see the response
        console.log(result) 

        res.json({
          success: true,
          data: result
        });
    } catch (error) {
      console.log(error)
      next(error)
    }
});


app.use((req, res, next) => {
  try {
    if (req.method.toLowerCase() === 'get') {
      // Handle GET requests
      return res.status(404).sendFile(path.resolve('public', '404.html'));
    } else {
      return res.status(404).json({
        success: false,
        error: "Invalid request method.",
        field: "method"
      });
    }
  } catch (error) {
    next(error);
  }
})


app.use((err, req, res, next) => {
  try {
    if (req.method.toLowerCase() === 'get') {
      // Handle GET requests
      return res.status(404).sendFile(path.resolve('public', '500.html'));
    } else {
      return res.status(500).json({
        success: false,
        error: "Internal server error.",
        field: "server"
      });
    }
  } catch (error) {
    next(error);
  }
})

// Start the server
module.exports  = app

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}