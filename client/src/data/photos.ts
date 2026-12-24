// Photographs from Wikimedia Commons, used under their Creative Commons licences.
// Use standard thumbnail widths (960, 1920); the image host must also be listed in the server CSP (server/src/app.js).
const photo = (path: string, file: string, alt: string, author: string, width = 960) => ({
  src: `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/${file}/${width}px-${file}`,
  page: `https://commons.wikimedia.org/wiki/File:${file}`, alt, author,
});

export const PHOTOS = {
  hero: photo('a/a1', 'Women_at_work%2C_Gujarat_%28cropped%29.jpg', 'Women weeding rows of young crop in Gujarat', 'Bernard Gagnon', 1920),
  harvest: photo('5/50', 'Woman_harvesting_wheat%2C_Raisen_district%2C_Madhya_Pradesh%2C_India.jpg', 'A woman harvesting wheat in Madhya Pradesh', 'Yann'),
  rice: photo('4/43', 'Anegundi_-_Rice_Farmers_-_1.jpg', 'Farmers carrying rice bundles at Anegundi, Karnataka', 'Ingo Mehling'),
  market: photo('b/b2', 'APMC.JPG', 'A busy wholesale vegetable market', 'Mananshah1008'),
  tractor: photo('2/2d', 'Dried_Tobacco_transported_in_tractor_from_field_in_Nellore_district_Andhra_Pradesh_PIC_0041.jpg', 'A tractor carrying a harvested crop in Nellore district', 'PJeganathan'),
  plough: photo('1/1f', 'Ploughing_paddy_field_with_oxen%2C_Umaria_district%2C_MP%2C_India.jpg', 'Ploughing a paddy field with oxen in Madhya Pradesh', 'Yann'),
};
export type PhotoKey = keyof typeof PHOTOS;
