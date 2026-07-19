import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

let supabaseUrl = '';
let supabaseAnonKey = '';

try {
  const envContent = fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8');
  const lines = envContent.split('\n');
  for (const line of lines) {
    const parts = line.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const value = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
      if (key === 'EXPO_PUBLIC_SUPABASE_URL' || key === 'VITE_SUPABASE_URL') {
        supabaseUrl = value;
      }
      if (key === 'EXPO_PUBLIC_SUPABASE_ANON_KEY' || key === 'VITE_SUPABASE_ANON_KEY') {
        supabaseAnonKey = value;
      }
    }
  }
} catch (e) {
  console.log('No manual .env load', e);
}

if (!supabaseUrl) supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
if (!supabaseAnonKey) supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

console.log('Using URL:', supabaseUrl);
console.log('Using Key Prefix:', supabaseAnonKey.substring(0, 10));

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function run() {
  try {
    const { data: cols, error: colError } = await supabase.from('profiles').select('*').limit(1);
    if (colError) {
      console.error('Error fetching profiles:', colError);
    } else {
      console.log('Successfully fetched profile keys:', cols ? Object.keys(cols[0] || {}) : []);
    }
  } catch (err) {
    console.error('Execute error:', err);
  }
}

run();
