import { Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { withoutLink } from '../../../services/football/for-x';
import { Shape } from '../../../services/football/match-flier';
import { ShareCardService } from '../../../services/football/share-card.service';

export const SHAPES: Shape[] = ['status', 'square'];

/** Finished fliers, each with a Share button, and the caption that goes with them. */
@Component({ selector: 'app-flier-pictures', templateUrl: './flier-pictures.component.html', styleUrls: ['./flier-pictures.component.scss'] })
export class FlierPicturesComponent implements OnChanges, OnDestroy {
  /** In the order of SHAPES, once for each kind of picture. */
  @Input() files: File[] = [];
  @Input() caption = '';
  pictures: { shape: Shape; name: string; file: File; url: string }[] = [];
  note = '';
  private readonly names = { status: 'WhatsApp Status', square: 'Groups, Instagram and Facebook' };

  constructor(private card: ShareCardService) {}

  get forX(): string { return withoutLink(this.caption); }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['files']) return;
    this.clear();
    this.pictures = this.files.map((file, i) => ({ shape: SHAPES[i % SHAPES.length], name: this.names[SHAPES[i % SHAPES.length]], file, url: URL.createObjectURL(file) }));
  }

  ngOnDestroy(): void { this.clear(); }

  async share(file: File): Promise<void> {
    // Some apps drop the words that come with a picture, so they are ready to paste as well.
    const copied = this.copyText(this.caption);
    const done = await this.card.send(file, this.caption);
    this.note = done === 'saved' ? 'The picture is in your downloads.' : '';
    if (await copied && done !== 'closed') this.note += ' The caption is copied. If it is missing from your post, paste it in.';
  }

  async copy(words: string): Promise<void> { this.note = await this.copyText(words) ? 'The caption is copied.' : 'Your browser did not allow copying. Select the caption instead.'; }

  trackShape(_: number, picture: { url: string }): string { return picture.url; }

  private copyText(words: string): Promise<boolean> {
    return navigator.clipboard ? navigator.clipboard.writeText(words).then(() => true, () => false) : Promise.resolve(false);
  }

  private clear(): void { this.pictures.forEach(p => URL.revokeObjectURL(p.url)); }
}
