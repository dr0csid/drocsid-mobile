console.log('Environment variables:');
for (const key of Object.keys(process.env)) {
  if (key.includes('SUPABASE') || key.includes('EXPO_') || key.includes('VITE_') || key.includes('PORT')) {
    console.log(`${key}=${process.env[key]}`);
  }
}
