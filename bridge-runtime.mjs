import { createHash, randomUUID } from 'node:crypto';
import { rename, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';

const version = 'v1.5.5';
const name = 'cc-connect-' + version + '-windows-amd64';
const url = 'https://github.com/chenhg5/cc-connect/releases/download/' + version + '/' + name + '.zip';
const zipHash = 'b9230936b413daff2313397d5cfd701c1608ab3519a2a57ef8ea2b899d5bbec8';
const inflate = promisify(inflateRaw);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export async function extractWindowsBridge(archive) {
  if (digest(archive) !== zipHash) throw Error('微信组件校验失败。');
  const nameLength = archive.readUInt16LE(26);
  const payloadStart = 30 + nameLength + archive.readUInt16LE(28);
  if (archive.readUInt32LE(0) !== 0x04034b50 ||
      archive.subarray(30, 30 + nameLength).toString() !== name + '.exe') {
    throw Error('微信组件包格式有误。');
  }
  return inflate(archive.subarray(payloadStart, payloadStart + archive.readUInt32LE(18)), { maxOutputLength: 64000000 });
}

export async function prepareWindowsBridge(destination, signal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]) });
  if (!response.ok) throw Error('下载微信组件失败，请检查到 GitHub 的连接后重试。');
  const binary = await extractWindowsBridge(Buffer.from(await response.arrayBuffer()));
  const temp = destination + '.' + randomUUID() + '.download';
  try {
    signal.throwIfAborted();
    await writeFile(temp, binary, { mode: 0o700 });
    signal.throwIfAborted();
    await rename(temp, destination);
  } finally {
    await rm(temp, { force: true });
  }
}
