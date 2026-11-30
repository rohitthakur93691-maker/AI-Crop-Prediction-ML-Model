import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5001;
const app = createApp();

app.listen(PORT, () => {
  console.log(`AI Crop Advisor server running at http://localhost:${PORT}`);
  console.log(`Swagger API Docs available at http://localhost:${PORT}/api-docs`);
});
