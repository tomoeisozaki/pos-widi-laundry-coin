import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3000);
const app = createApp();

process.on('unhandledRejection', (err) => {
  console.error('DETAIL ERROR SUPABASE:', JSON.stringify(err, null, 2));
});

app.listen(PORT, () => {
  console.log(`Widi Laundry API berjalan di http://localhost:${PORT}/api/v1`);
});
