require('../server/node_modules/ts-node').register({
  transpileOnly: true,
  compilerOptions: {
    module: 'CommonJS',
    moduleResolution: 'node',
    ignoreDeprecations: '6.0'
  }
});

const { seedRogueScanner } = require('./seed-rogue-scanner.ts');

seedRogueScanner()
  .then(res => {
    console.log('ROGUE_SCANNER Seed Complete:', res);
    process.exit(0);
  })
  .catch(err => {
    console.error('Seed Error:', err);
    process.exit(1);
  });

