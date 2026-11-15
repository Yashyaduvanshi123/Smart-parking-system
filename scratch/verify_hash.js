const bcrypt = require('bcryptjs');

// This is the hash currently in schema.sql
const schemaHash = '$2a$10$wE47xH5oQzM8PzF8xY1yE.1p5y4q8k2r4t6u8v0w2x4y6z8a0b2c4';

console.log('=== Bcrypt Hash Validation ===');
console.log('Hash from schema.sql:', schemaHash);
console.log('Hash length:', schemaHash.length);
console.log('Expected length: 60');

// A valid bcrypt hash is exactly 60 characters: $2a$CC$SSSSSSSSSSSSSSSSSSSSSSHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH
// where CC = 2-digit cost, S = 22 chars of salt, H = 31 chars of hash
const parts = schemaHash.split('$');
console.log('\nParts breakdown:');
console.log('  Prefix:', parts[1]);   // "2a"
console.log('  Cost:', parts[2]);     // "10"
console.log('  Salt+Hash:', parts[3]);
console.log('  Salt+Hash length:', parts[3] ? parts[3].length : 'N/A');
console.log('  Expected Salt+Hash length: 53 (22 salt + 31 hash)');

// Test if "admin123" matches this hash
bcrypt.compare('admin123', schemaHash).then(result => {
  console.log('\n=== Password Test ===');
  console.log('"admin123" matches schema hash:', result);

  if (!result) {
    console.log('\n⚠️  WARNING: The hash in schema.sql does NOT match "admin123"!');
    console.log('   This means the seeded admin cannot log in with "admin123".');
    console.log('   Generating a REAL bcrypt hash for "admin123"...');
    
    bcrypt.hash('admin123', 10).then(realHash => {
      console.log('\n✅ Real bcrypt hash for "admin123":', realHash);
      console.log('   Use this hash in schema.sql instead.');
    });
  } else {
    console.log('✅ Hash is valid. Admin can log in with "admin123".');
  }
});
