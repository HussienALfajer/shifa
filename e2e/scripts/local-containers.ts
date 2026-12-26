// The containers of `pnpm app:up` (docs/process/run-the-app.md). A test's containers publish their
// ports on every address of the computer for a few minutes; these stay for hours on a person's
// desk, so each port is bound to 127.0.0.1 alone. Testcontainers has no option for that and says
// nothing of what it made while a start fails, so this process changes its two start methods:
// call it before the first container. The journeys and the tests never do.
import { GenericContainer, Network, type StartedNetwork } from 'testcontainers';

/** What is used of a container that is not started yet (testcontainers 12). */
interface Unstarted {
  hostConfig: { PortBindings?: Record<string, { HostPort?: string; HostIp?: string }[]> };
  isReaper(): boolean;
  containerCreated?(id: string): Promise<void>;
  startContainer: (this: Unstarted, client: unknown) => Promise<unknown>;
}

export interface Seen {
  container(id: string): void;
  network(id: string): void;
}

/**
 * Binds every container this process starts to the loopback and tells `seen` its id before it
 * runs. Not the reaper's: it may serve other test runs of this computer, and leaves by itself.
 */
export function keepContainersLocal(seen: Seen): void {
  const container = GenericContainer.prototype as unknown as Unstarted;
  if (typeof container.startContainer !== 'function') {
    throw new Error('testcontainers changed: see e2e/scripts/local-containers.ts');
  }
  const start = container.startContainer;
  container.startContainer = function (this: Unstarted, client) {
    for (const bindings of Object.values(this.hostConfig.PortBindings ?? {})) {
      for (const binding of bindings) binding.HostIp = '127.0.0.1';
    }
    const created = this.containerCreated?.bind(this);
    this.containerCreated = async (id) => {
      if (!this.isReaper()) seen.container(id);
      await created?.(id);
    };
    return start.call(this, client);
  };

  const network = Network.prototype;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own `this` below
  const startNetwork = network.start;
  network.start = async function (this: Network): Promise<StartedNetwork> {
    const started = await startNetwork.call(this);
    seen.network(started.getId());
    return started;
  };
}
