/** Synthetic sample content for the mockup. Original clue text; nothing here is real show content. */

export type SampleCategory = {
  title: string;
  note?: string;
  values: number[];
  spent: boolean[];
  dd?: number;
  media?: number;
};

export const categories: SampleCategory[] = [
  { title: 'World Capitals', values: [200, 400, 600, 800, 1000], spent: [true, true, false, false, false] },
  {
    title: "Shakespeare's Second-Best Bed & Other Famous Bequests",
    note: '(Alex: Every response is something left to someone in a will.)',
    values: [200, 400, 600, 800, 1000],
    spent: [false, false, false, false, false],
  },
  { title: 'Potpourri', values: [200, 400, 600, 800, 1000], spent: [true, false, false, false, false], dd: 3 },
  { title: 'The 19th Century English Novel', values: [200, 400, 600, 800, 1000], spent: [false, true, true, false, false] },
  { title: 'State Nicknames', values: [200, 400, 600, 800, 1000], spent: [false, false, false, true, false], media: 1 },
  { title: 'Before & After', values: [200, 400, 600, 800, 1000], spent: [true, true, true, true, true] },
];

export type SamplePlayer = { name: string; score: number; connected?: boolean };

export const players: SamplePlayer[] = [
  { name: 'Priya', score: 1400 },
  { name: 'Marcus', score: -200 },
  { name: 'Josephine M', score: 800 },
];

export const clueShort = {
  category: 'World Capitals',
  value: 200,
  text: 'The Romans called this capital on the Seine Lutetia.',
  answer: 'What is Paris?',
};

export const clueLong = {
  category: "Shakespeare's Second-Best Bed & Other Famous Bequests",
  value: 1000,
  text: 'In his 1616 will, this playwright left his wife Anne his "second-best bed," a bequest scholars have argued over for four centuries: a slight, or a tender gesture?',
  answer: 'Who is William Shakespeare?',
};

export const finalRound = {
  category: '20th Century English Nobility',
  clue: "In 1922 this peer's sponsorship led Howard Carter to open Tutankhamun's tomb.",
  answer: 'Who is Lord Carnarvon?',
};

export const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
