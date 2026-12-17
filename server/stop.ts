// A "no" that the player can read. Anything else that goes wrong is a bug, and only says so in general words.
export class Stop extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}
