import fs from 'fs';
import path from 'path';
import { config } from './config';

function logWarning(message: string): void {
  const logFile = path.join(config.appRoot, 'utils', 'smltown.log');
  try {
    fs.appendFileSync(logFile, `warn: ${message}\n`, 'utf8');
  } catch {
    // Ignore log write failure in read-only setups
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function updateLangFile(kind: string | undefined, langCode: string, text: string | undefined): void {
  if (!/^[a-z]{2}(-[a-z]{2})?$/i.test(langCode)) {
    return;
  }
  if (!text || text.includes('\n') || text.includes("'") || text.includes('"')) {
    return;
  }

  const folder =
    kind === 'help'
      ? path.join(config.appRoot, 'games', 'mafia-werewolf', 'lang')
      : path.join(config.appRoot, 'lang');
  const enFile = path.join(folder, 'en.js');
  const targetFile = path.join(folder, `${langCode}.js`);

  if (!fs.existsSync(enFile)) {
    return;
  }

  const enContent = fs.readFileSync(enFile, 'utf8');
  if (!enContent.includes(` ${text}:`) && !new RegExp(`['"]?${escapeRegExp(text)}['"]?\\s*:`).test(enContent)) {
    logWarning(`Key '${text}' hasn't translation on english lang file (${enFile}).`);
  }

  if (targetFile === enFile || !fs.existsSync(targetFile)) {
    return;
  }
}
