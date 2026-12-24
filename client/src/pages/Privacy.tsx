import { PHOTOS } from '../data/photos';
// Keep this in step with the code: what is stored (schema.sql), who can see it, and which outside services receive data.
const SECTIONS: [string, string[]][] = [
  ['What we store', [
    'Account: name, email, mobile number, role, state, district, village and language. Passwords are stored only as a one-way hash.',
    'Google sign-in: your Google name, email address and Google account ID. We never see your Google password.',
    'What you add: farm details (including field location and UPI ID if you save them), crops, records, expenses, photos, listings, auctions, bids, orders, delivery addresses, payment references, bookings, reviews, enquiries, community posts and contact messages.',
    'AGRIVERSE does not process payments and does not ask for card or bank account numbers.',
  ]],
  ['Who can see it', [
    'Everyone: your marketplace listings, auctions, reviews, service listings, community posts and uploaded product photos.',
    'Signed-in users: a farmer’s mobile number on their product pages, and the phone number on a service listing.',
    'The other side of an order, enquiry or booking: your name and mobile number, plus the delivery address (to the seller) or the farmer’s UPI ID (to the buyer).',
    'Farmers in your district: your name, village, district and mobile number, only if you choose to be listed.',
    'Administrators: account details, listings, orders, posts and contact messages, to run and moderate the site.',
  ]],
  ['Outside services', [
    'Render hosts the website and Neon hosts the database, both in Singapore.',
    'Open-Meteo receives the town or coordinates you ask the weather for.',
    'When AI tools are switched on, your question, any photo you attach, your district, state, farm details and current crops are sent to Anthropic to produce the answer.',
    'Voice commands use your browser’s speech recognition, which may send audio to the browser maker.',
    'Some photographs load from Wikimedia Commons, whose servers see your IP address. When email is switched on, a mail provider delivers password reset messages.',
    'We do not sell your data or show advertising.',
  ]],
  ['Cookies', ['One sign-in cookie keeps you logged in. Your browser also remembers preferences such as language. There are no advertising or tracking cookies.']],
  ['Your choices', ['You can edit your profile and remove many of your entries inside the app. To see, correct or delete your account and data, email krgowsalya1406@gmail.com.']],
];

export default function Privacy() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header><h1 className="font-display text-3xl font-bold text-leaf-900">Privacy Policy</h1>
        <p className="mt-1 text-sm text-stone-500">AGRIVERSE · Last updated 24 December 2026</p></header>
      {SECTIONS.map(([title, items]) => (
        <section key={title}><h2 className="text-lg font-semibold">{title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-700">{items.map((x) => <li key={x}>{x}</li>)}</ul></section>
      ))}
      <p className="text-xs text-stone-500">Photos from Wikimedia Commons (CC BY / CC BY-SA), cropped: {Object.values(PHOTOS).map((p, i) => <span key={p.page}>{i > 0 && ', '}<a className="underline" href={p.page} target="_blank" rel="noreferrer">{p.author}</a></span>)}</p>
    </article>
  );
}
