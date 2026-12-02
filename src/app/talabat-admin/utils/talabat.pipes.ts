import { Pipe, PipeTransform } from '@angular/core';
import { DateStyle, formatAmount, formatDate, formatInt, formatMoney } from './talabat-format';

@Pipe({ name: 'tDate', standalone: true })
export class TalabatDatePipe implements PipeTransform {
  transform(value: string | null | undefined, style: DateStyle = 'datetime'): string {
    return formatDate(value, style);
  }
}

@Pipe({ name: 'egp', standalone: true })
export class EgpPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatMoney(value);
  }
}

@Pipe({ name: 'int', standalone: true })
export class IntPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatInt(value);
  }
}

/** رقم مالي بدون العملة (للأرقام الكبيرة اللي العملة بتتعرض جنبها بخط أصغر) */
@Pipe({ name: 'amount', standalone: true })
export class AmountPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatAmount(value);
  }
}
