const fs = require('fs');
const path = require('path');
const solc = require('solc');

function findImports(importPath) {
  if (importPath.startsWith('@openzeppelin/')) {
    const fullPath = path.resolve(__dirname, '../node_modules', importPath);
    if (fs.existsSync(fullPath)) {
      return { contents: fs.readFileSync(fullPath, 'utf8') };
    }
  }

  const localPath = path.resolve(__dirname, 'src', importPath);
  if (fs.existsSync(localPath)) {
    return { contents: fs.readFileSync(localPath, 'utf8') };
  }

  return { error: `File not found: ${importPath}` };
}

async function compile() {
  console.log('⚡ Compiling Solidity smart contracts with solc', solc.version(), '...');

  const contractFiles = [
    'TournamentPrizeEscrow.sol',
    'LeagueManager.sol',
    'SquadNFT.sol',
    'BaseSquadPayment.sol'
  ];

  const sources = {};
  for (const file of contractFiles) {
    const filePath = path.resolve(__dirname, 'src', file);
    if (fs.existsSync(filePath)) {
      sources[file] = { content: fs.readFileSync(filePath, 'utf8') };
    }
  }

  const input = {
    language: 'Solidity',
    sources,
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode', 'evm.deployedBytecode'],
        },
      },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));

  if (output.errors) {
    const hasErrors = output.errors.some((e) => e.severity === 'error');
    output.errors.forEach((err) => {
      if (err.severity === 'error') {
        console.error('❌', err.formattedMessage);
      } else {
        console.warn('⚠️', err.formattedMessage);
      }
    });

    if (hasErrors) {
      process.exit(1);
    }
  }

  const outDir = path.resolve(__dirname, '../artifacts/contracts/src');
  fs.mkdirSync(outDir, { recursive: true });

  for (const [sourceName, contracts] of Object.entries(output.contracts)) {
    for (const [contractName, contractData] of Object.entries(contracts)) {
      const artifact = {
        contractName,
        sourceName,
        abi: contractData.abi,
        bytecode: contractData.evm.bytecode.object,
        deployedBytecode: contractData.evm.deployedBytecode.object,
      };

      const outPath = path.resolve(outDir, `${contractName}.json`);
      fs.writeFileSync(outPath, JSON.stringify(artifact, null, 2));
      console.log(`✅ Compiled ${contractName} ➔ ${path.relative(process.cwd(), outPath)}`);
    }
  }

  console.log('🎉 All smart contracts compiled successfully!');
}

compile().catch((err) => {
  console.error('Compilation failed:', err);
  process.exit(1);
});
