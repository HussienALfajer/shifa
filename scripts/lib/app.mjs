// Pure core of `pnpm app:*` (scripts/app.mjs, docs/process/run-the-app.md): the arguments, the fixed
// ports and addresses, what is said, and what of an earlier run is left to remove. Every effect
// goes through `io`, so the tests run it with a fake one. The stack itself is
// e2e/scripts/dev-stack.ts.

/** Fixed, so a bookmark, a preview and the patient app find the same place each time. */
export const PORTS = { api: 3000, clinic: 5173, admin: 5174, site: 5175 };
const PORT_NAMES = {
  api: 'the API',
  clinic: 'clinic web',
  admin: 'admin web',
  site: 'the booking site',
};
export const APPS = ['clinic', 'admin', 'booking'];
export const ROLES = [
  'admin',
  'owner',
  'doctor',
  'reception',
  'accountant',
  'owner-2',
  'dentist',
  'assistant',
  'dental-owner',
  'dental-reception',
];
/** The iPhone 14 of the drawings' phone frame, and a desktop. */
export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1440, height: 900 };

export const USAGE = [
  'pnpm app:up [--shift <n>]     start the whole product with demo data (ports + n)',
  'pnpm app:down [--other]       stop what app:up started, and nothing else',
  `pnpm app:code <role>          the authenticator's code now (${ROLES.join(', ')})`,
  `pnpm app:shot <${APPS.join('|')}> [<path>] [--as <role>] [--dark] [--phone] [--out <folder>]`,
  'pnpm app:whatsapp <phone> <words>   write to the platform on WhatsApp as a patient',
];

export class UsageError extends Error {
  name = 'UsageError';
}

const refuse = (what) => {
  throw new UsageError(`${what}\n${USAGE.map((line) => `  ${line}`).join('\n')}`);
};

/** `{flags, rest}`: `known` maps a flag to whether it takes a value. */
function split(argv, known) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      rest.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (!Object.hasOwn(known, name)) refuse(`unknown option ${arg}`);
    if (!known[name]) flags[name] = true;
    else {
      i += 1;
      if (argv[i] === undefined || argv[i].startsWith('--')) refuse(`${arg} needs a value`);
      flags[name] = argv[i];
    }
  }
  return { flags, rest };
}

const roleOf = (role) =>
  ROLES.includes(role) ? role : refuse(`no role "${role ?? ''}"; one of ${ROLES.join(', ')}`);

function shotOf(argv) {
  const { flags, rest } = split(argv, { as: true, out: true, dark: false, phone: false });
  const [app, path = '/', ...more] = rest;
  if (!APPS.includes(app)) refuse(`no app "${app ?? ''}"; one of ${APPS.join(', ')}`);
  if (more.length > 0) refuse('give one path, for example /queue');
  // Git Bash turns an argument "/queue" into a Windows path before any program sees it.
  if (/^[A-Za-z]:[\\/]/.test(path)) {
    refuse('Git Bash rewrote the path: write queue for /queue, and nothing for the home page');
  }
  const role = flags.as ?? (app === 'admin' ? 'admin' : app === 'clinic' ? 'owner' : null);
  if (app === 'booking' && role !== null)
    refuse('the booking site has no accounts: leave out --as');
  if (role !== null) roleOf(role);
  if (app !== 'booking' && (role === 'admin') !== (app === 'admin')) {
    refuse(`"${role}" has no account on ${app}`);
  }
  return {
    do: 'shot',
    app,
    path: path.startsWith('/') ? path : `/${path}`,
    role,
    dark: flags.dark === true,
    phone: flags.phone === true,
    out: flags.out ?? null,
  };
}

function downOf(argv) {
  const { flags, rest } = split(argv, { other: false });
  if (rest.length > 0) refuse(`unknown argument ${rest[0]}`);
  return { do: 'down', other: flags.other === true };
}

/** What the command line asks for, or a UsageError that says what is wrong. */
export function parseArgs([command, ...argv]) {
  switch (command) {
    case 'up': {
      const { flags, rest } = split(argv, { shift: true });
      if (rest.length > 0) refuse(`unknown argument ${rest[0]}`);
      const shift = Number(flags.shift ?? 0);
      if (!Number.isInteger(shift) || shift < 0 || shift > 50_000) refuse('--shift needs a number');
      return { do: 'up', shift };
    }
    case 'down':
      return downOf(argv);
    case 'code':
      return { do: 'code', role: roleOf(argv[0]) };
    case 'shot':
      return shotOf(argv);
    case 'whatsapp': {
      const [phone, ...words] = argv;
      if (!/^\+\d{8,15}$/.test(phone ?? '')) refuse('give the phone as +963…');
      if (words.length === 0) refuse('give the words to send');
      return { do: 'whatsapp', phone, words: words.join(' ') };
    }
    default:
      return refuse(command === undefined ? 'nothing asked' : `unknown command ${command}`);
  }
}

/** The checkout the running stack belongs to when it is not `root`; null when it is. */
export function otherCheckout(now, root, platform = process.platform) {
  const same = (path) => {
    const plain = path.replaceAll('\\', '/').replace(/\/+$/, '');
    return platform === 'win32' ? plain.toLowerCase() : plain;
  };
  return !now?.root || same(now.root) === same(root) ? null : now.root;
}

export const portsWith = (shift) =>
  Object.fromEntries(Object.entries(PORTS).map(([name, port]) => [name, port + shift]));

/** The ports someone else holds, as `{name, port}`. */
export async function busyPorts(ports, isBusy) {
  const found = await Promise.all(
    Object.entries(ports).map(async ([name, port]) =>
      (await isBusy(port)) ? { name, port } : null,
    ),
  );
  return found.filter((one) => one !== null);
}

export const busyMessage = (busy) => [
  ...busy.map(({ name, port }) => `port ${port} (${PORT_NAMES[name]}) is used by another program`),
  'nothing was started and nothing was stopped. Close that program, or take other ports with',
  'pnpm app:up --shift 100',
];

/** Where an account signs in and what a picture is taken of. */
export function addressOf({ run, address }, app, path) {
  if (app !== 'booking') return `${run[app]}${path}`;
  const site = new URL(run.site);
  site.hostname = `${address}.${site.hostname}`;
  return `${site.origin}${path}`;
}

/** The picture's name without its ending: what it shows, as whom and how. */
export function shotName({ app, path, role, dark, phone }) {
  const page = path
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean)
    .join('-')
    .replace(/[^\p{L}\p{N}-]+/gu, '-');
  const parts = [app, page || 'home', role, phone ? 'phone' : 'desktop', dark ? 'dark' : 'light'];
  return parts.filter(Boolean).join('-');
}

/** What is printed when everything answers. */
export function summary(ready) {
  const { run, accounts, password, address, patientPhone } = ready;
  const width = Math.max(...accounts.map((one) => one.role.length));
  return [
    `clinic web     ${run.clinic}`,
    `admin web      ${run.admin}`,
    `booking site   ${addressOf({ run, address }, 'booking', '/')}`,
    `API            ${run.api}`,
    '',
    `password of every account: ${password}`,
    ...accounts.map((one) => {
      const where = one.clinic ?? 'admin web';
      return `  ${one.role.padEnd(width)}  ${one.phone}  ${one.name} · ${where}`;
    }),
    'the second step asks for a code: pnpm app:code <role>',
    `a patient for the patient app: ${patientPhone}`,
    '',
    'synthetic data, on this computer alone; pnpm app:down removes all of it',
  ];
}

const ID = /^[0-9a-f]{12,64}$/;

/** The record an `up` leaves: whose it is, and the containers to remove if it dies. */
export function parseRecord(text) {
  if (text === undefined) return null;
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const ids = (list) => (Array.isArray(list) ? list.filter((id) => ID.test(id)) : []);
  return {
    pid: Number.isInteger(value?.pid) ? value.pid : null,
    root: typeof value?.root === 'string' ? value.root : null,
    containers: ids(value?.containers),
    networks: ids(value?.networks),
  };
}

/**
 * Removes the containers and networks a stack that has ended did not stop itself, by the ids it
 * recorded: those gone already are no error, and nothing else is looked for. How many were there
 * still, and how many are there even now.
 */
export async function removeLeftovers(record, io) {
  const removals = [
    ...record.containers.map((id) => ['rm', '--force', '--volumes', id]),
    ...record.networks.map((id) => ['network', 'rm', id]),
  ];
  let removed = 0;
  let remain = 0;
  for (const args of removals) {
    const { code, stderr } = await io.run('docker', args, { capture: true, captureErr: true });
    // `rm --force` succeeds for an id that is gone and says so.
    if (/no such|not found/i.test(stderr ?? '')) continue;
    if (code === 0) removed += 1;
    else remain += 1;
  }
  return { removed, remain };
}
