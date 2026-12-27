import { Component, Input, HostBinding } from '@angular/core';

@Component({
  selector: 'app-ui-card',
  templateUrl: './ui-card.component.html',
  styleUrls: ['./ui-card.component.scss']
})
export class UiCardComponent {
  @Input() clickable = false;
  @HostBinding('class') get classes() {
    return `ui-card${this.clickable ? ' ui-card--clickable' : ''}`;
  }
}
