export const PRODUCTS = {
  milk: {
    id: 'milk',
    eyebrow: 'SAMBASIVA DAIRY · DAWN COLLECTION',
    name: 'Pure Farm Milk',
    shortName: 'Fresh Milk',
    tagline: 'Single-herd buffalo milk, raw, unhomogenized & sealed in fresh packets.',
    description:
      'Collected at 4:30 AM, double-strained, chilled immediately, and sealed into tamper-proof food-grade milk packets. Naturally rich cream with zero powders or preservatives.',
    accentColor: '#F5EFE4',
    variants: [
      { id: 'milk-500', label: '500 ML', price: 45, unit: 'Milk Packet' },
      { id: 'milk-750', label: '750 ML', price: 68, unit: 'Milk Packet' },
      { id: 'milk-1000', label: '1 LITRE', price: 90, unit: 'Milk Packet' },
      { id: 'milk-1250', label: '1.25 LITRES', price: 113, unit: 'Milk Packet' },
      { id: 'milk-1500', label: '1.5 LITRES', price: 135, unit: 'Milk Packet' },
      { id: 'milk-2000', label: '2 LITRES', price: 180, unit: 'Twin Packets' },
    ],
  },
  ghee: {
    id: 'ghee',
    eyebrow: 'SAMBASIVA DAIRY · SMALL BATCH BILONA',
    name: 'Bilona Ghee',
    shortName: 'Bilona Ghee',
    tagline: 'Cultured curd, hand-churned makhan, slow-simmered golden danedar.',
    description:
      'Whole farm milk is set into earthen curd overnight, hand-churned with a wooden madhani at dawn, and gently clarified in heavy brass vessels before sealing into aroma-lock ghee packets.',
    accentColor: '#F2B830',
    variants: [
      { id: 'ghee-250', label: '250 ML', price: 250, unit: 'Ghee Packet' },
      { id: 'ghee-500', label: '500 ML', price: 500, unit: 'Ghee Packet' },
      { id: 'ghee-750', label: '750 ML', price: 750, unit: 'Ghee Packet' },
      { id: 'ghee-1000', label: '1000 ML', price: 1000, unit: 'Ghee Packet' },
    ],
  },
};

export const PROCESS_STEPS = [
  {
    id: 'milked',
    step: '01',
    title: 'Milked at dawn',
    subtitle: 'Pure unhomogenized buffalo milk',
    copy: 'Drawn fresh before sunrise, chilled within minutes, and kept completely untouched by cream separators.',
  },
  {
    id: 'churned',
    step: '02',
    title: 'Cultured & churned',
    subtitle: 'Wooden madhani bilona method',
    copy: 'Whole milk is cultured into thick curd overnight, then gently churned bi-directionally to lift snowy makhan.',
  },
  {
    id: 'simmered',
    step: '03',
    title: 'Slow-simmered gold',
    subtitle: 'Clarified in heavy brass vessels',
    copy: 'Pure white butter melts over low flame until golden droplets settle into nutty, fragrant danedar ghee.',
  },
  {
    id: 'packed',
    step: '04',
    title: 'Packed fresh',
    subtitle: 'Two essentials. Zero compromises.',
    copy: 'Only two offerings leave Sambasiva Dairy each morning: chilled milk packets and small-batch bilona ghee packets.',
  },
];
