import { Component, Input, HostBinding } from '@angular/core';

@Component({
  selector: 'app-ui-tag',
  templateUrl: './ui-tag.component.html',
  styleUrls: ['./ui-tag.component.scss']
})
export class UiTagComponent {
  @Input() color: 'primary' | 'success' | 'warning' | 'danger' | 'neutral' = 'neutral';
  @HostBinding('class') get classes() {
    return `ui-tag ui-tag--${this.color}`;
  }
}
