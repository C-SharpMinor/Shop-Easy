import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import { supabase } from './config/supabase.js' 

dotenv.config()

const app = express()

app.use(express.json())
app.use(cors())

app.get('/api/health', async (_req, res) => {
  const { error } = await supabase.from('vendors').select('id').limit(1);

  if (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }

  return res.json({ ok: true, message: 'Supabase connected!' });
});

app.listen(process.env.PORT || 5000, () => {
  console.log(`Server running on port ${process.env.PORT || 5000}`);
});
