// App
import { UberRefused, UberUnreachable, type UberAccess, type UberDeliveryRequest, type UberDeliveryState, type UberKeys } from '../../src/modules/integrations/uber-direct/uber-direct.client.js';

/** Uber Direct as the suites need it: a price, one courier at a time, and what it is told to refuse. */
export class FakeUber {
  feeCents = 1290;
  /** What the next answer to anything but the token is: a refusal's code, or no answer. */
  fails: { status: number; code: string } | 'unreachable' | null = null;
  badSecret = 'wrong-secret-wrong-secret';
  state: UberDeliveryState | null = null;
  created: UberDeliveryRequest[] = [];
  cancelled: string[] = [];
  read = 0;
  quoted = 0;
  tokens = 0;

  reset() {
    Object.assign(this, { feeCents: 1290, fails: null, state: null, created: [], cancelled: [], read: 0, quoted: 0, tokens: 0 });
  }

  private answer() {
    if (this.fails === 'unreachable') throw new UberUnreachable('timeout');
    if (this.fails) throw new UberRefused(this.fails.status, this.fails.code);
  }

  async token(keys: UberKeys) {
    this.tokens += 1;
    if (keys.clientSecret === this.badSecret) throw new UberRefused(401, 'invalid_client');
    return { accessToken: `token-${this.tokens}`, expiresInSeconds: 30 * 24 * 60 * 60 };
  }
  async check() {
    this.answer();
  }
  async quote() {
    this.quoted += 1;
    this.answer();
    return { id: `dqt_${this.quoted}`, feeCents: this.feeCents, minutes: 30, expiresAt: new Date(Date.now() + 15 * 60_000) };
  }
  async create(_access: UberAccess, request: UberDeliveryRequest) {
    this.answer();
    this.created.push(request);
    this.state = { id: `del_${this.created.length}`, status: 'PENDING', feeCents: this.feeCents, trackingUrl: `https://delivery.uber.com/orders/${this.created.length}`, courier: null, pickupEta: null, dropoffEta: null };
    return this.state;
  }
  async delivery() {
    this.read += 1;
    this.answer();
    return this.state!;
  }
  async cancel(_access: UberAccess, id: string) {
    this.answer();
    this.cancelled.push(id);
    this.state = { ...this.state!, status: 'CANCELLED' };
  }
}
