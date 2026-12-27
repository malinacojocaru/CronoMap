export interface TraseuTematic {
  id: string;
  titlu: string;
  descriereScurta: string;
  tema: string;
  durataEstimata: string;
  monumentIds: number[];
  anulSugerat?: number;
}

export const TRASEE_TEMATICE: TraseuTematic[] = [
  {
    id: 'belle-epoque',
    titlu: 'București Belle Époque',
    descriereScurta: 'Palate și repere culturale din zona Calea Victoriei.',
    tema: 'Micul Paris',
    durataEstimata: '90 min',
    monumentIds: [620, 241, 652, 253, 627],
    anulSugerat: 1911,
  },
  {
    id: 'centrul-vechi',
    titlu: 'Centrul Vechi și biserici',
    descriereScurta: 'Curtea Veche, Stavropoleos și monumente istorice din centrul orașului.',
    tema: 'Centrul istoric',
    durataEstimata: '75 min',
    monumentIds: [247, 70, 168, 234, 134, 2],
    anulSugerat: 1911,
  },
  {
    id: 'bucuresti-interbelic',
    titlu: 'Bucureștiul Interbelic',
    descriereScurta: 'Palate, instituții și repere culturale ale perioadei interbelice.',
    tema: 'Arhitectură interbelică',
    durataEstimata: '80 min',
    monumentIds: [652, 651, 626, 84, 54, 50],
    anulSugerat: 1934,
  },
  {
    id: 'repere-culturale',
    titlu: 'Repere culturale bucureștene',
    descriereScurta: 'Muzee, teatre și instituții culturale din mai multe zone ale orașului.',
    tema: 'Cultură și patrimoniu',
    durataEstimata: '100 min',
    monumentIds: [250, 623, 136, 44, 43, 73],
  },
];
