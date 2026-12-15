#!/usr/bin/env node
import { runCli } from './commands.js';

const exitCode = await runCli({ argv: process.argv.slice(2) });
process.exit(exitCode);
