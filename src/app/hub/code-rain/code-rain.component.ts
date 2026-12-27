import { Component, AfterViewInit, ViewChild, ElementRef, OnDestroy, Input } from '@angular/core';

@Component({
  selector: 'app-code-rain',
  template: '<canvas #canvas></canvas>',
  styles: [`
    :host {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      z-index: 0;
      pointer-events: none;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `]
})
export class CodeRainComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  @Input() opacity: number = 0.4;

  private animationId: number = 0;
  private columns: number[] = [];
  private resizeHandler = () => this.onResize();

  ngAfterViewInit(): void {
    this.initCanvas();
    window.addEventListener('resize', this.resizeHandler);
  }

  private initCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    const ctx = canvas.getContext('2d')!;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const fontSize = 14;
    const columnCount = Math.floor(canvas.width / fontSize);
    this.columns = Array(columnCount).fill(1);

    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモ0123456789ABCDEF{}[]<>/\\|=+-*&^%$#@!';

    const draw = () => {
      ctx.fillStyle = `rgba(30, 30, 46, 0.05)`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < this.columns.length; i++) {
        const char = chars[Math.floor(Math.random() * chars.length)];
        const x = i * fontSize;
        const y = this.columns[i] * fontSize;

        // Leading character is brighter
        ctx.fillStyle = `rgba(166, 227, 161, ${this.opacity + 0.2})`;
        ctx.font = `${fontSize}px monospace`;
        ctx.fillText(char, x, y);

        // Trail characters are dimmer
        if (this.columns[i] > 1) {
          const prevChar = chars[Math.floor(Math.random() * chars.length)];
          ctx.fillStyle = `rgba(166, 227, 161, ${this.opacity * 0.2})`;
          ctx.fillText(prevChar, x, y - fontSize);
        }

        if (this.columns[i] * fontSize > canvas.height && Math.random() > 0.975) {
          this.columns[i] = 0;
        }
        this.columns[i]++;
      }
      this.animationId = requestAnimationFrame(draw);
    };

    draw();
  }

  private onResize(): void {
    cancelAnimationFrame(this.animationId);
    this.initCanvas();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', this.resizeHandler);
  }
}
