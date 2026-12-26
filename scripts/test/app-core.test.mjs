// `pnpm app:*` (docs/process/run-the-app.md): what the command line asks for, the fixed ports and who
// holds them, where a picture is taken, and what an earlier run left: removed by its own ids only.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  addressOf,
  busyMessage,
  busyPorts,
  otherCheckout,
  PORTS,
  parseArgs,
  parseRecord,
  portsWith,
  removeLeftovers,
  shotName,
  summary,
  UsageError,
} from '../lib/app.mjs';
import { ask, channelPath, serve, stateFolder } from '../lib/app-channel.mjs';
import { pictureFolder } from '../lib/picture-folder.mjs';

const refused = (args, said) =>
  assert.throws(
    () => parseArgs(args),
    (err) => err instanceof UsageError && said.test(err.message),
    args.join(' '),
  );

describe('the arguments of pnpm app:*', () => {
  it('reads each command', () => {
    assert.deepEqual(parseArgs(['up']), { do: 'up', shift: 0 });
    assert.deepEqual(parseArgs(['up', '--shift', '100']), { do: 'up', shift: 100 });
    assert.deepEqual(parseArgs(['down']), { do: 'down', other: false });
    assert.deepEqual(parseArgs(['down', '--other']), { do: 'down', other: true });
    assert.deepEqual(parseArgs(['code', 'owner']), { do: 'code', role: 'owner' });
    assert.deepEqual(parseArgs(['whatsapp', '+963930005627', 'two', 'words']), {
      do: 'whatsapp',
      phone: '+963930005627',
      words: 'two words',
    });
  });

  it('reads a picture: its account, theme, size and folder in any order', () => {
    const shot = { do: 'shot', dark: false, phone: false, out: null };
    assert.deepEqual(parseArgs(['shot', 'clinic', '/queue', '--as', 'reception', '--dark']), {
      ...shot,
      app: 'clinic',
      path: '/queue',
      role: 'reception',
      dark: true,
    });
    assert.deepEqual(parseArgs(['shot', '--phone', 'booking', '/', '--out', 'D:/shots']), {
      ...shot,
      app: 'booking',
      path: '/',
      role: null,
      phone: true,
      out: 'D:/shots',
    });
    // The slash may be left out, which Git Bash needs, and the whole path for the home page.
    assert.equal(parseArgs(['shot', 'clinic', 'queue/mine']).path, '/queue/mine');
    assert.equal(parseArgs(['shot', 'clinic', '--dark']).path, '/');
    assert.equal(parseArgs(['shot', 'clinic', '/']).role, 'owner');
    assert.equal(parseArgs(['shot', 'admin', '/']).role, 'admin');
  });

  it('refuses what it cannot do, and says why', () => {
    refused([], /nothing asked/);
    refused(['restart'], /unknown command restart/);
    refused(['up', '--shift', 'x'], /--shift needs a number/);
    refused(['up', '--shift'], /--shift needs a value/);
    refused(['down', 'all'], /unknown argument all/);
    refused(['code', 'nurse'], /no role "nurse"/);
    refused(['shot', 'patient', '/'], /no app "patient"/);
    refused(['shot', 'clinic', 'queue', 'billing'], /give one path/);
    refused(['shot', 'clinic', '/', '--light'], /unknown option --light/);
    refused(['shot', 'clinic', '/', '--as', '--dark'], /--as needs a value/);
    refused(['shot', 'admin', '/', '--as', 'owner'], /"owner" has no account on admin/);
    refused(['shot', 'clinic', '/', '--as', 'admin'], /"admin" has no account on clinic/);
    refused(['shot', 'booking', '/', '--as', 'owner'], /has no accounts/);
    refused(['shot', 'clinic', 'C:/Program Files/Git/queue'], /Git Bash rewrote the path/);
    refused(['whatsapp', '0930', 'hello'], /give the phone/);
  });
});

describe('the ports', () => {
  it('are fixed, or all moved by the same number', () => {
    assert.deepEqual(portsWith(0), { api: 3000, clinic: 5173, admin: 5174, site: 5175 });
    assert.deepEqual(portsWith(100), { api: 3100, clinic: 5273, admin: 5274, site: 5275 });
  });

  it('names each one another program holds', async () => {
    const busy = await busyPorts(PORTS, async (port) => port === 5173 || port === 3000);
    assert.deepEqual(busy, [
      { name: 'api', port: 3000 },
      { name: 'clinic', port: 5173 },
    ]);
    const said = busyMessage(busy).join('\n');
    assert.match(said, /port 3000 \(the API\)/);
    assert.match(said, /port 5173 \(clinic web\)/);
    assert.match(said, /nothing was stopped/);
    assert.deepEqual(await busyPorts(PORTS, async () => false), []);
  });
});

const ready = {
  run: {
    clinic: 'http://localhost:5173',
    admin: 'http://127.0.0.1:5174',
    api: 'http://127.0.0.1:3000',
    site: 'http://localhost:5175',
  },
  address: 'clinic-demo',
  password: 'a-password',
  patientPhone: '+963930005627',
  accounts: [
    { role: 'admin', clinic: null, name: 'A', phone: '1' },
    { role: 'owner', clinic: 'C', name: 'B', phone: '2' },
  ],
};

describe('addresses and names', () => {
  it('puts a page on its own app, the clinic’s address before the site’s host', () => {
    assert.equal(addressOf(ready, 'clinic', '/queue?x=1'), 'http://localhost:5173/queue?x=1');
    assert.equal(addressOf(ready, 'admin', '/'), 'http://127.0.0.1:5174/');
    assert.equal(addressOf(ready, 'booking', '/'), 'http://clinic-demo.localhost:5175/');
  });

  it('names a picture by what it shows, never by a query', () => {
    const shot = { app: 'clinic', path: '/', role: 'owner', dark: false, phone: false };
    assert.equal(shotName(shot), 'clinic-home-owner-desktop-light');
    assert.equal(
      shotName({ ...shot, path: '/patients/a_b/reads?q=1', dark: true, phone: true }),
      'clinic-patients-a-b-reads-owner-phone-dark',
    );
    assert.equal(shotName({ ...shot, app: 'booking', role: null }), 'booking-home-desktop-light');
  });

  it('prints every address and account', () => {
    const said = summary(ready).join('\n');
    for (const part of ['http://clinic-demo.localhost:5175/', 'admin web', 'a-password', '· C']) {
      assert.ok(said.includes(part), part);
    }
  });
});

const ID = 'a'.repeat(64);
const NET = 'b'.repeat(64);

describe('what an earlier run left', () => {
  it('is read from its record; anything that is not an id is dropped', () => {
    assert.equal(parseRecord(undefined), null);
    assert.equal(parseRecord('{"pid":'), null);
    const text = JSON.stringify({ pid: 7, root: 'R', containers: [ID, '--all'], networks: [NET] });
    assert.deepEqual(parseRecord(text), { pid: 7, root: 'R', containers: [ID], networks: [NET] });
    assert.deepEqual(parseRecord('[]'), { pid: null, root: null, containers: [], networks: [] });
  });

  it('is removed by those ids and nothing else; gone already is no error', async () => {
    const calls = [];
    const io = {
      run: async (cmd, args) => {
        calls.push([cmd, ...args].join(' '));
        return { code: 1, stdout: '', stderr: 'Error: No such container' };
      },
    };
    const left = await removeLeftovers({ containers: [ID], networks: [NET] }, io);
    assert.deepEqual(left, { removed: 0, remain: 0 });
    assert.deepEqual(calls, [`docker rm --force --volumes ${ID}`, `docker network rm ${NET}`]);
  });

  it('counts what had stayed and what could not be removed', async () => {
    const answers = [
      { code: 0, stdout: ID, stderr: '' },
      // Docker's own answer to `rm --force` of an id that is gone.
      { code: 0, stdout: '', stderr: 'Error response from daemon: No such container' },
      { code: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon' },
    ];
    const io = { run: async () => answers.shift() };
    assert.deepEqual(await removeLeftovers({ containers: [ID, ID], networks: [NET] }, io), {
      removed: 1,
      remain: 1,
    });
  });
});

describe('whose stack is running', () => {
  it('names the other checkout, and no one for its own or for none', () => {
    const at = (root, mine, platform) => otherCheckout({ root }, mine, platform);
    assert.equal(at('D:\\shifa\\', 'd:/Shifa', 'win32'), null);
    assert.equal(at('/src/shifa/', '/src/shifa', 'linux'), null);
    assert.equal(at('/src/Shifa/', '/src/shifa', 'linux'), '/src/Shifa/');
    const other = 'D:\\shifa\\.claude\\worktrees\\x\\';
    assert.equal(at(other, 'D:\\shifa', 'win32'), other);
    assert.equal(otherCheckout(null, 'D:\\shifa'), null);
  });
});

describe('the folder of the pictures', () => {
  const base = mkdtempSync(join(tmpdir(), 'shifa-shots-'));
  after(() => rmSync(base, { recursive: true, force: true }));

  it('is refused inside any checkout: a main one, a worktree, and this one in any spelling', () => {
    mkdirSync(join(base, 'main', '.git'), { recursive: true });
    mkdirSync(join(base, 'tree'));
    writeFileSync(join(base, 'tree', '.git'), 'gitdir: elsewhere');
    const here = join(import.meta.dirname, '..', '..');
    const inside = [join(base, 'main'), join(base, 'main', 'a', 'b'), join(base, 'tree', 'a')];
    if (process.platform === 'win32') inside.push(join(here, 'x').toLowerCase());
    for (const folder of [...inside, here, join(here, 'docs', 'x')]) {
      assert.throws(() => pictureFolder(folder), /outside the repository/, folder);
    }
  });

  it('is any other folder, there already or not', () => {
    assert.equal(pictureFolder(join(base, 'shots', 'today')), join(base, 'shots', 'today'));
    assert.equal(pictureFolder(base), base);
  });
});

describe('the channel to the running stack', () => {
  const state = mkdtempSync(join(tmpdir(), 'shifa-app-'));
  after(() => rmSync(state, { recursive: true, force: true }));

  it('is one per state folder', () => {
    assert.equal(stateFolder({ SHIFA_APP_STATE: state }), state);
    assert.match(channelPath(state, 'win32'), /^\\\\\.\\pipe\\shifa-app-[0-9a-f]{16}$/);
    assert.notEqual(channelPath(state, 'win32'), channelPath(`${state}2`, 'win32'));
    assert.equal(channelPath(state, 'linux'), join(state, 'app.sock'));
  });

  it('answers while it is open, refuses a second holder, and is null after', async () => {
    const path = channelPath(state);
    assert.equal(await ask(path, { do: 'state' }), null);
    const open = await serve(path, async (request) => {
      if (request.do === 'fail') throw new Error('no such account');
      return { heard: request.do };
    });
    assert.deepEqual(await ask(path, { do: 'state' }), { heard: 'state' });
    await assert.rejects(ask(path, { do: 'fail' }), /no such account/);
    await assert.rejects(
      serve(path, async () => ({})),
      { code: 'EADDRINUSE' },
    );
    await open.close();
    assert.equal(await ask(path, { do: 'state' }), null);
  });
});
