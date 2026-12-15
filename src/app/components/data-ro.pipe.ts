import { Pipe, PipeTransform } from '@angular/core';

type Parte = 'zi' | 'luna' | 'ora' | 'zi-sapt' | 'complet';

const FORMATE: Record<Parte, Intl.DateTimeFormatOptions> = {
  zi: { day: 'numeric' },
  luna: { month: 'short' },
  ora: { hour: '2-digit', minute: '2-digit', hour12: false },
  'zi-sapt': { weekday: 'long' },
  complet: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
};

/** Formatează o parte dintr-o dată în română (ex. „21”, „dec.”, „10:00”). */
@Pipe({ name: 'dataRo', standalone: true })
export class DataRoPipe implements PipeTransform {
  transform(value: Date | null | undefined, parte: Parte): string {
    if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
      return '';
    }
    return value.toLocaleString('ro-RO', FORMATE[parte]);
  }
}
