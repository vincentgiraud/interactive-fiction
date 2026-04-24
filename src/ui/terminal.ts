import * as readline from "node:readline";

export class TerminalUI {
  private rl: readline.Interface;

  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
  }

  print(text: string): void {
    console.log(text);
  }

  printSeparator(): void {
    console.log("───────────────────────────────────────");
  }

  async prompt(): Promise<string> {
    return new Promise((resolve) => {
      this.rl.question("\n> ", (answer) => {
        resolve(answer.trim());
      });
    });
  }

  printHelp(): void {
    console.log(`
╔═══════════════════════════════════╗
║        COMMANDS                   ║
╠═══════════════════════════════════╣
║  Type naturally! Examples:        ║
║  • "look around"                  ║
║  • "go east"                      ║
║  • "pick up the key"              ║
║  • "talk to the servant"          ║
║  • "use mirror on the ghost"      ║
║  • "open the safe with the key"   ║
║  • "check my inventory"           ║
║  • "attack the shadow"            ║
║                                   ║
║  Special commands:                ║
║  • help  — show this message      ║
║  • quit  — exit the game          ║
╚═══════════════════════════════════╝
`);
  }

  close(): void {
    this.rl.close();
  }
}
