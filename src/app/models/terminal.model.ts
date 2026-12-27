export interface TerminalCommand {
  name: string;
  description: string;
  route?: string;
  action?: string;
  aliases?: string[];
  icon?: string;
}

export interface TerminalLine {
  text: string;
  type: 'input' | 'output' | 'error' | 'system' | 'ascii';
  timestamp?: Date;
}

export interface TerminalState {
  lines: TerminalLine[];
  isBooting: boolean;
  bootComplete: boolean;
  commandHistory: string[];
  historyIndex: number;
}
