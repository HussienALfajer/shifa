// Loaded into the servers scripts/stack.ts starts (NODE_OPTIONS=--import). SHIFA_END_WITH names a
// file descriptor that is a pipe of the process that started them: it closes when that process
// stops them, and also when it is killed, on Windows too, where children otherwise live on and
// keep their ports. The name is taken out at once, so a server's own children do not read it.
import { Socket } from 'node:net';
import process from 'node:process';

const fd = Number(process.env.SHIFA_END_WITH);
delete process.env.SHIFA_END_WITH;

if (Number.isInteger(fd)) {
  const pipe = new Socket({ fd, readable: true, writable: false });
  const leave = () => process.exit(0);
  for (const event of ['end', 'close', 'error']) pipe.on(event, leave);
  pipe.resume();
  // It never keeps a server alive that has finished by itself.
  pipe.unref();
}
