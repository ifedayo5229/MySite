import { Component, Input } from '@angular/core';

export type ProductName = 'iplan' | 'workhubhq' | 'shoptk' | 'zeebee';

/**
 * Product screens. WorkHubHQ is a screenshot of the app with its demo company; iPlan and ShopTK are
 * drawn from their real layouts and colours, with made-up names and figures. Zeebee is its live website.
 */
@Component({
  selector: 'app-product-mock',
  templateUrl: './product-mock.component.html',
  styleUrls: ['./product-mock.component.scss']
})
export class ProductMockComponent {
  @Input() product: ProductName = 'iplan';

  readonly labels: Record<ProductName, string> = {
    iplan: 'iPlan change request: the project hierarchy on the left, and an activity with its changed dates and cost on the right',
    workhubhq: 'WorkHubHQ dashboard: requests waiting for a decision, hiring stages, headcount and employees by type',
    shoptk: 'ShopTK dashboard: products that need restocking, today\'s sales figures, a sales trend and payment methods',
    zeebee: 'Zeebee Foundation home page: a smiling child in a yellow shirt, with the words Reigniting Hope, One Life at a Time'
  };

  // iPlan
  readonly tree = [
    { level: 1, name: 'Site upgrade programme', badge: 'Roll-up', kind: 'rollup' },
    { level: 2, name: 'Pump station', badge: 'Roll-up', kind: 'rollup' },
    { level: 3, name: 'Detailed design' },
    { level: 3, name: 'Procurement', badge: '3', kind: 'changed', on: true },
    { level: 3, name: 'Factory testing', badge: 'New', kind: 'new' },
    { level: 2, name: 'Pipeline renewal' },
    { level: 3, name: 'Route survey' },
    { level: 3, name: 'Installation' }
  ];
  readonly fields = [
    { label: 'Start date', value: '02 Feb 2027' },
    { label: 'End date', value: '21 May 2027', was: '30 Apr 2027' },
    { label: 'Planned cost', value: '₦48,500,000', was: '₦45,000,000' },
    { label: 'Status', value: 'In progress', was: 'Not started' }
  ];
  readonly route = [
    { step: 'Drafted', state: 'done' },
    { step: 'Reviewed', state: 'done' },
    { step: 'Final approval', state: 'current' },
    { step: 'New baseline', state: '' }
  ];

  // ShopTK
  readonly lowStock = [
    { name: 'Powdered milk 400g', left: '3 left · reorder at 10' },
    { name: 'Noodles carton', left: '0 left · reorder at 15' },
    { name: 'Vegetable oil 5L', left: '5 left · reorder at 12' }
  ];
  readonly today = [
    { label: 'Today\'s gross', value: '₦186,400' }, { label: 'Orders', value: '47' },
    { label: 'Net profit', value: '₦52,900' }, { label: 'Tax collected', value: '₦13,120' }
  ];
  readonly trend = [42, 58, 36, 74, 52, 90, 64];
  readonly payments = [
    { name: 'Cash', share: '52%' }, { name: 'Transfer', share: '31%' },
    { name: 'POS terminal', share: '12%' }, { name: 'Card', share: '5%' }
  ];
}
