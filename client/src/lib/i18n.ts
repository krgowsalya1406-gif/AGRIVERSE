export type Lang = 'en' | 'ta' | 'hi';
export const LANGS: Record<Lang, string> = { en: 'English', ta: 'தமிழ்', hi: 'हिन्दी' };
export const SPEECH: Record<Lang, string> = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' };

const T = {
  home: ['Home', 'முகப்பு', 'होम'],
  about: ['About', 'எங்களைப் பற்றி', 'परिचय'],
  services: ['Services', 'சேவைகள்', 'सेवाएँ'],
  features: ['Features', 'அம்சங்கள்', 'विशेषताएँ'],
  marketplace: ['Marketplace', 'சந்தை', 'बाज़ार'],
  contact: ['Contact', 'தொடர்பு', 'संपर्क'],
  signin: ['Sign In', 'உள்நுழை', 'साइन इन'],
  signup: ['Get Started', 'தொடங்குங்கள்', 'शुरू करें'],
  signout: ['Sign Out', 'வெளியேறு', 'साइन आउट'],
  dashboard: ['Dashboard', 'என் பண்ணை', 'डैशबोर्ड'],
  modules: ['All Tools', 'அனைத்து கருவிகள்', 'सभी साधन'],
  ai: ['AI Tools', 'AI கருவிகள்', 'AI साधन'],
  community: ['Community', 'விவசாயி சமூகம்', 'किसान समुदाय'],
  orders: ['Orders', 'ஆர்டர்கள்', 'ऑर्डर'],
  bookings: ['Bookings', 'முன்பதிவுகள்', 'बुकिंग'],
  schemes: ['Govt Schemes', 'அரசுத் திட்டங்கள்', 'सरकारी योजनाएँ'],
  profile: ['Profile', 'சுயவிவரம்', 'प्रोफ़ाइल'],
  admin: ['Admin', 'நிர்வாகம்', 'प्रशासन'],
  notifications: ['Notifications', 'அறிவிப்புகள்', 'सूचनाएँ'],
  hero: ['Empowering Farmers. Transforming Agriculture.', 'விவசாயிகளுக்கு வலிமை. வேளாண்மையில் மாற்றம்.', 'किसानों को सशक्त बनाना। खेती को बदलना।'],
  subtitle: ['One Smart Platform for Every Farming Need.', 'ஒவ்வொரு விவசாயத் தேவைக்கும் ஒரே அறிவார்ந்த தளம்.', 'खेती की हर ज़रूरत के लिए एक स्मार्ट मंच।'],
  explore: ['Explore AGRIVERSE', 'AGRIVERSE-ஐ பாருங்கள்', 'AGRIVERSE देखें'],
  join: ['Join as a Farmer', 'விவசாயியாக சேருங்கள்', 'किसान के रूप में जुड़ें'],
  tagline: ['Every Farmer. Every Need. One Platform.', 'ஒவ்வொரு விவசாயி. ஒவ்வொரு தேவை. ஒரே தளம்.', 'हर किसान। हर ज़रूरत। एक मंच।'],
  welcome: ['Welcome', 'வணக்கம்', 'नमस्ते'],
  save: ['Save', 'சேமி', 'सहेजें'],
  add: ['Add', 'சேர்', 'जोड़ें'],
  delete: ['Delete', 'நீக்கு', 'हटाएँ'],
  search: ['Search', 'தேடு', 'खोजें'],
  crops: ['Current crops', 'தற்போதைய பயிர்கள்', 'वर्तमान फ़सलें'],
  weather: ['Weather', 'வானிலை', 'मौसम'],
  tasks: ['Upcoming activities', 'வரவிருக்கும் பணிகள்', 'आने वाले काम'],
  expenses: ['Expenses', 'செலவுகள்', 'खर्च'],
  income: ['Income received', 'பெற்ற வருமானம்', 'प्राप्त आय'],
  prices: ['Market prices', 'சந்தை விலைகள்', 'मंडी भाव'],
  records: ['My records', 'என் பதிவுகள்', 'मेरे रिकॉर्ड'],
  guidance: ['Guidance', 'வழிகாட்டுதல்', 'मार्गदर्शन'],
  lowdata: ['Low data', 'குறைந்த டேட்டா', 'कम डेटा'],
  voice: ['Voice', 'குரல்', 'आवाज़'],
  ask: ['Ask', 'கேள்', 'पूछें'],
} satisfies Record<string, [string, string, string]>;

export type Key = keyof typeof T;
export const translate = (lang: Lang, key: Key) => T[key][lang === 'ta' ? 1 : lang === 'hi' ? 2 : 0];
