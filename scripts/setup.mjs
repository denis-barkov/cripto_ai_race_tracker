import { constants, copyFile, chmod } from 'node:fs/promises';

for (const name of ['.env', '.env.local', '.env.prod']) {
  try {
    await copyFile(name + '.example', name, constants.COPYFILE_EXCL);
    await chmod(name, 0o600);
    console.log('Created ' + name);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
