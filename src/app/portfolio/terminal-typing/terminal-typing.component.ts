import { Component, AfterViewInit, ViewChild, ElementRef, OnDestroy, Input } from '@angular/core';
import Typed from 'typed.js';

@Component({
  selector: 'app-terminal-typing',
  template: `
    <div class="typing-container">
      <div class="typing-header">
        <div class="dots">
          <span class="dot red"></span>
          <span class="dot yellow"></span>
          <span class="dot green"></span>
        </div>
        <span class="filename">{{ filename }}</span>
      </div>
      <div class="typing-body">
        <span #typedEl class="typed-output"></span>
      </div>
    </div>
  `,
  styleUrls: ['./terminal-typing.component.scss']
})
export class TerminalTypingComponent implements AfterViewInit, OnDestroy {
  @ViewChild('typedEl') typedEl!: ElementRef;
  @Input() filename: string = 'developer.ts';
  @Input() codeStrings: string[] = [];

  private typed: Typed | null = null;

  private defaultStrings = [
    `<span class="kw">const</span> <span class="fn">developer</span> = {\n` +
    `  <span class="key">name</span>: <span class="str">"Ifedayo Ademodi"</span>,\n` +
    `  <span class="key">role</span>: <span class="str">"Full Stack Engineer"</span>,\n` +
    `  <span class="key">stack</span>: [<span class="str">"Angular"</span>, <span class="str">"C#"</span>, <span class="str">"SQL"</span>],\n` +
    `  <span class="key">passion</span>: <span class="str">"Building elegant solutions"</span>\n` +
    `};`
  ];

  ngAfterViewInit(): void {
    const strings = this.codeStrings.length > 0
      ? this.codeStrings
      : this.defaultStrings;

    this.typed = new Typed(this.typedEl.nativeElement, {
      strings,
      typeSpeed: 30,
      backSpeed: 15,
      backDelay: 3000,
      loop: true,
      showCursor: true,
      cursorChar: '|',
      contentType: 'html'
    });
  }

  ngOnDestroy(): void {
    this.typed?.destroy();
  }
}
