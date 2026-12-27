import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { TerminalCommand, TerminalLine, TerminalState } from '../../models/terminal.model';

@Injectable({ providedIn: 'root' })
export class TerminalService {
  private stateSubject = new BehaviorSubject<TerminalState>({
    lines: [],
    isBooting: true,
    bootComplete: false,
    commandHistory: [],
    historyIndex: -1
  });

  state$ = this.stateSubject.asObservable();

  private commands: TerminalCommand[] = [
    {
      name: 'portfolio',
      description: 'View Developer Portfolio',
      route: '/portfolio',
      aliases: ['about', 'me', 'resume', 'cv'],
      icon: 'user'
    },
    {
      name: 'workspace',
      description: 'Enter HBM Nigeria IT Workspace (login required)',
      route: '/login',
      aliases: ['work', 'hbm', 'lafarge', 'app', 'login'],
      icon: 'briefcase'
    },
    {
      name: 'news',
      description: 'View Tech News Feed',
      route: '/tech-news',
      aliases: ['technews', 'tech'],
      icon: 'newspaper'
    },
    {
      name: 'help',
      description: 'Show available commands',
      aliases: ['?', 'commands', 'man'],
      icon: 'question-circle'
    },
    {
      name: 'clear',
      description: 'Clear terminal screen',
      aliases: ['cls', 'reset'],
      icon: 'eraser'
    }
  ];

  getCommands(): TerminalCommand[] {
    return this.commands;
  }

  getCommandNames(): string[] {
    const names: string[] = [];
    this.commands.forEach(cmd => {
      names.push(cmd.name);
      if (cmd.aliases) {
        names.push(...cmd.aliases);
      }
    });
    return names;
  }

  executeCommand(input: string, router: Router): void {
    const trimmed = input.trim().toLowerCase();
    const state = { ...this.stateSubject.value };
    state.lines = [...state.lines];

    state.lines.push({ text: `visitor@ifedayo:~$ ${input}`, type: 'input' });
    state.commandHistory = [...state.commandHistory, input];
    state.historyIndex = state.commandHistory.length;

    if (!trimmed) {
      this.stateSubject.next(state);
      return;
    }

    const cmd = this.commands.find(
      c => c.name === trimmed || (c.aliases && c.aliases.includes(trimmed))
    );

    if (!cmd) {
      state.lines.push({
        text: `bash: ${input}: command not found. Type "help" for available commands.`,
        type: 'error'
      });
    } else if (cmd.name === 'help') {
      state.lines.push({ text: '', type: 'output' });
      state.lines.push({ text: '  Available Commands:', type: 'system' });
      state.lines.push({ text: '  -------------------', type: 'system' });
      this.commands
        .filter(c => c.name !== 'help' && c.name !== 'clear')
        .forEach(c => {
          state.lines.push({
            text: `  ${c.name.padEnd(14)} ${c.description}`,
            type: 'output'
          });
        });
      state.lines.push({ text: '', type: 'output' });
      state.lines.push({
        text: '  Type any command or click a section card to navigate.',
        type: 'system'
      });
    } else if (cmd.name === 'clear') {
      state.lines = [];
    } else if (cmd.route) {
      state.lines.push({
        text: `> Launching ${cmd.name}...`,
        type: 'system'
      });
      this.stateSubject.next(state);
      setTimeout(() => router.navigate([cmd.route!]), 400);
      return;
    }

    this.stateSubject.next(state);
  }

  addSystemLine(text: string): void {
    const state = { ...this.stateSubject.value };
    state.lines = [...state.lines, { text, type: 'system' }];
    this.stateSubject.next(state);
  }

  clearLines(): void {
    const state = { ...this.stateSubject.value };
    state.lines = [];
    this.stateSubject.next(state);
  }

  markBootComplete(): void {
    const state = { ...this.stateSubject.value };
    state.isBooting = false;
    state.bootComplete = true;
    this.stateSubject.next(state);
  }

  isBootComplete(): boolean {
    return this.stateSubject.value.bootComplete;
  }

  autocomplete(partial: string): string | null {
    const lower = partial.toLowerCase();
    const allNames = this.getCommandNames();
    const matches = allNames.filter(n => n.startsWith(lower));
    if (matches.length === 1) {
      return matches[0];
    }
    return null;
  }

  getPreviousCommand(): string | null {
    const state = this.stateSubject.value;
    if (state.commandHistory.length === 0) return null;
    const newIndex = Math.max(0, state.historyIndex - 1);
    const updated = { ...state, historyIndex: newIndex };
    this.stateSubject.next(updated);
    return state.commandHistory[newIndex] || null;
  }

  getNextCommand(): string | null {
    const state = this.stateSubject.value;
    if (state.commandHistory.length === 0) return null;
    const newIndex = Math.min(state.commandHistory.length, state.historyIndex + 1);
    const updated = { ...state, historyIndex: newIndex };
    this.stateSubject.next(updated);
    return state.commandHistory[newIndex] || '';
  }
}
