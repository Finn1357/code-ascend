class Vault {
  private code: string;
  #attempts = 0;
  readonly owner: string;

  constructor(owner: string, code: string) {
    this.owner = owner;
    this.code = code;
  }

  open(guess: string): boolean {
    this.#attempts++;
    return guess === this.code;
  }

  get attempts(): number {
    return this.#attempts;
  }
}

const vault = new Vault('NOVA', '7741');
console.log(vault.open('0000'), vault.open('7741'), vault.attempts);
console.log(Object.keys(vault).join(','));
console.log(JSON.stringify(vault));
console.log(vault['code']);
