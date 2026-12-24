// Photographs from Wikimedia Commons, used under their Creative Commons licences.
const commons = (file: string, width = 1600) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
const photo = (file: string, alt: string, author: string, width?: number) => ({ src: commons(file, width), page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}`, alt, author });

export const PHOTOS = {
  hero: photo('Rice Paddy Fields in Tamil Nadu.jpg', 'Rice paddy fields in Tamil Nadu', 'KARTY JazZ'),
  harvest: photo('Farmer manually harvesting rice in Raichur, Karnataka.jpg', 'A farmer harvesting rice in Raichur, Karnataka', 'Vraj37', 960),
  planting: photo('Paddy cultivation in Nagaon.jpg', 'Women planting paddy seedlings in Nagaon, Assam', 'Diganta Talukdar', 960),
  field: photo('Paddy field in Punjab.jpg', 'A paddy field in Punjab', 'Sarbjit Bahga', 960),
  plough: photo('Ploughing paddy field with oxen, Umaria district, MP, India.jpg', 'Ploughing a paddy field with oxen in Madhya Pradesh', 'Yann', 960),
};
export type PhotoKey = keyof typeof PHOTOS;
