require('dotenv').config();

console.log('🔍 Environment Configuration Check\n');

// Check Google Maps API key
const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY;
if (googleMapsKey) {
  console.log('✅ GOOGLE_MAPS_API_KEY: Configured');
  console.log(`   Key: ${googleMapsKey.substring(0, 10)}...${googleMapsKey.substring(googleMapsKey.length - 4)}`);
} else {
  console.log('❌ GOOGLE_MAPS_API_KEY: Not configured');
}

// Check other important environment variables
const envVars = [
  'NODE_ENV',
  'PORT',
  'DB_HOST',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME'
];

console.log('\n📋 Other Environment Variables:');
envVars.forEach(varName => {
  const value = process.env[varName];
  if (value) {
    console.log(`   ✅ ${varName}: ${varName.includes('PASSWORD') ? '***' : value}`);
  } else {
    console.log(`   ❌ ${varName}: Not configured`);
  }
});

console.log('\n💡 If GOOGLE_MAPS_API_KEY is missing, add it to your .env file:');
console.log('   GOOGLE_MAPS_API_KEY=your_api_key_here');
console.log('\n💡 Make sure your .env file is in the root directory of your project');
