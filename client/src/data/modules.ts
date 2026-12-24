import type { Field } from '../components/ui';
import type { Lang } from '../lib/i18n';

export type Module = {
  slug: string; icon: string; group: string; name: [string, string, string]; blurb: string;
  tips?: string[];
  /** Personal records stored in the database */
  log?: { title: string; date?: string; done?: boolean; fields: Field[] };
  tools?: string[]; services?: string; ai?: string; page?: string; scheme?: string[];
  links?: [string, string][];
};

const f = (name: string, label: string, type?: string, options?: string[]): Field => ({ name, label, type, options });
const n = (name: string, label: string) => f(name, label, 'number');

export const GROUPS = ['Plan', 'Grow', 'Protect', 'Resources', 'Harvest', 'Sell', 'Finance', 'Support', 'Allied'];

// Order matches the 40 modules of the specification.
export const MODULES: Module[] = [
  { slug: 'land', icon: '🚜', group: 'Plan', name: ['Land Preparation', 'நிலம் தயாரித்தல்', 'भूमि तैयारी'], blurb: 'Map your field, plan ploughing and soil testing.',
    tips: ['Get a soil test before the season; sample 8–10 spots at 15 cm depth and mix them.', 'Plough when soil is moist enough to crumble, not sticky.', 'Level the field to save irrigation water.', 'Add well-rotted farmyard manure 2–3 weeks before sowing.'],
    tools: ['landmap'], log: { title: 'Field work', date: 'Planned date', done: true, fields: [f('activity', 'Activity', undefined, ['Summer ploughing', 'Primary tillage', 'Harrowing', 'Levelling', 'Manure application', 'Soil sampling']), n('acres', 'Area (acres)'), f('notes', 'Notes')] }, links: [['Book a tractor', '/m/machinery']] },
  { slug: 'seeds', icon: '🌱', group: 'Plan', name: ['Seed Selection', 'விதைத் தேர்வு', 'बीज चयन'], blurb: 'Record varieties, find suppliers, work out seed quantity.',
    tips: ['Buy certified seed with a label showing lot number, germination % and validity date.', 'Keep the bill and a label until harvest.', 'Do a germination test: 100 seeds on wet cloth, count sprouts after a week.', 'Choose varieties recommended by your state agricultural university for your district.'],
    tools: ['seedrate'], services: 'seed_supplier', log: { title: 'Seed lot', fields: [f('crop', 'Crop'), f('variety', 'Variety'), f('supplier', 'Supplier'), n('germination', 'Germination %'), n('kg', 'Quantity (kg)')] } },
  { slug: 'planning', icon: '🗓️', group: 'Plan', name: ['Crop Planning', 'பயிர் திட்டமிடல்', 'फ़सल योजना'], blurb: 'Seasonal plan, rotation and planting calendar.',
    tips: ['Kharif: sown June–July. Rabi: October–December. Zaid/summer: February–April. Tamil Nadu also follows Kuruvai, Samba and Navarai paddy seasons.', 'Rotate cereals with pulses to restore nitrogen and break pest cycles.', 'Do not grow the same family (e.g. tomato, brinjal, chilli) back to back.', 'Check water availability and market demand before choosing.'],
    ai: 'planner', log: { title: 'Planting plan', date: 'Sowing date', done: true, fields: [f('season', 'Season', undefined, ['Kharif', 'Rabi', 'Zaid', 'Kuruvai', 'Samba', 'Navarai']), f('crop', 'Crop'), f('previous', 'Previous crop'), n('acres', 'Area (acres)')] } },
  { slug: 'soil', icon: '🪨', group: 'Plan', name: ['Soil Management', 'மண் மேலாண்மை', 'मिट्टी प्रबंधन'], blurb: 'Keep soil health reports and get recommendations.',
    tips: ['Most crops prefer pH 6.0–7.5.', 'Acidic soil (below 6): lime, as advised by the soil test.', 'Alkaline or sodic soil (above 8.5): gypsum, as advised by the soil test.', 'Organic carbon below 0.5% is low: add compost and green manure.'],
    tools: ['ph'], ai: 'soil', scheme: ['soil-health-card'], log: { title: 'Soil report', date: 'Test date', fields: [n('ph', 'pH'), n('ec', 'EC (dS/m)'), n('oc', 'Organic carbon %'), n('n', 'Nitrogen (kg/ha)'), n('p', 'Phosphorus (kg/ha)'), n('k', 'Potassium (kg/ha)')] } },
  { slug: 'cultivation', icon: '🌾', group: 'Grow', name: ['Crop Cultivation', 'பயிர் சாகுபடி', 'फ़सल खेती'], blurb: 'Register crops and log every field activity.',
    tools: ['crops'], log: { title: 'Activity', date: 'Date', done: true, fields: [f('activity', 'Activity', undefined, ['Sowing', 'Transplanting', 'Weeding', 'Fertiliser', 'Irrigation', 'Spraying', 'Harvest', 'Other']), f('notes', 'Notes')] } },
  { slug: 'fertilizer', icon: '🧪', group: 'Grow', name: ['Fertilizer Management', 'உர மேலாண்மை', 'उर्वरक प्रबंधन'], blurb: 'Organic and chemical fertiliser information and bag calculator.',
    tips: ['Organic: farmyard manure, vermicompost, green manure, neem cake, biofertilisers (Rhizobium, Azospirillum, PSB).', 'Chemical: Urea (46% N), DAP (18% N, 46% P₂O₅), MOP (60% K₂O).', 'Split nitrogen into 2–3 doses; do not broadcast urea before heavy rain.', 'Follow your Soil Health Card dose.'],
    tools: ['fertilizer'], ai: 'fertilizer', log: { title: 'Application', date: 'Date', fields: [f('product', 'Product'), n('kg', 'Quantity (kg)'), f('notes', 'Notes')] } },
  { slug: 'irrigation', icon: '💧', group: 'Grow', name: ['Irrigation Management', 'நீர்ப்பாசன மேலாண்மை', 'सिंचाई प्रबंधन'], blurb: 'Schedule irrigation and track water use.',
    tips: ['Irrigate in early morning or evening.', 'Drip suits wide-spaced and horticultural crops; sprinklers suit close-spaced field crops.', 'Flowering and grain filling are the most water-sensitive stages.', 'For paddy, alternate wetting and drying can save water.'],
    tools: ['drip'], ai: 'irrigation', scheme: ['pdmc'], log: { title: 'Irrigation', date: 'Irrigate on', done: true, fields: [f('method', 'Method', undefined, ['Drip', 'Sprinkler', 'Flood', 'Furrow']), n('hours', 'Hours'), n('litres', 'Water (litres)')] } },
  { slug: 'weather', icon: '⛅', group: 'Grow', name: ['Weather Monitoring', 'வானிலை கண்காணிப்பு', 'मौसम निगरानी'], blurb: '7-day forecast, rainfall and weather warnings.', page: 'weather', ai: 'weather' },
  { slug: 'pests', icon: '🐛', group: 'Protect', name: ['Pest Management', 'பூச்சி மேலாண்மை', 'कीट प्रबंधन'], blurb: 'Identify pests from a photo and prevent outbreaks.',
    tips: ['Scout the field weekly; check the underside of leaves.', 'Use yellow and blue sticky traps and pheromone traps.', 'Protect natural enemies: ladybird beetles, spiders, lacewings.', 'Spray only when damage crosses the economic threshold, and follow the label and waiting period.'],
    ai: 'pest', log: { title: 'Pest sighting', date: 'Seen on', done: true, fields: [f('crop', 'Crop'), f('severity', 'Severity', undefined, ['Low', 'Medium', 'High']), f('action', 'Action taken')] } },
  { slug: 'disease', icon: '🔬', group: 'Protect', name: ['Crop Disease Detection', 'பயிர் நோய் கண்டறிதல்', 'फ़सल रोग पहचान'], blurb: 'AI analysis of a crop photo.',
    tips: ['Photograph the affected leaf close up in daylight, and one photo of the whole plant.', 'Remove and destroy badly infected plants.', 'Confirm serious cases with your Krishi Vigyan Kendra before spraying.'], ai: 'disease' },
  { slug: 'weeds', icon: '🌿', group: 'Protect', name: ['Weed Management', 'களை மேலாண்மை', 'खरपतवार प्रबंधन'], blurb: 'Identify weeds and plan control.',
    tips: ['The first 30–45 days after sowing matter most.', 'Mulch and use a mechanical weeder before reaching for herbicides.', 'Never spray a herbicide not labelled for your crop.'],
    ai: 'weed', log: { title: 'Weeding', date: 'Date', done: true, fields: [f('weed', 'Weed'), f('method', 'Method', undefined, ['Hand', 'Mechanical', 'Mulch', 'Herbicide'])] } },
  { slug: 'protection', icon: '🛡️', group: 'Protect', name: ['Crop Protection', 'பயிர் பாதுகாப்பு', 'फ़सल सुरक्षा'], blurb: 'Report crop damage and prevent losses.',
    tips: ['Insured crop damaged? Report within 72 hours (see Crop Insurance).', 'Take dated, location-tagged photos before clearing anything.', 'Keep drains open ahead of heavy rain; stake tall crops ahead of strong wind.'],
    log: { title: 'Damage report', date: 'Damage date', done: true, fields: [f('cause', 'Cause', undefined, ['Flood', 'Drought', 'Hail', 'Wind', 'Wild animals', 'Pest', 'Disease', 'Fire']), f('crop', 'Crop'), n('acres', 'Area affected (acres)'), f('notes', 'Details')] }, links: [['Insurance claim steps', '/m/insurance']] },
  { slug: 'machinery', icon: '🛠️', group: 'Resources', name: ['Machinery Rental', 'இயந்திர வாடகை', 'मशीन किराया'], blurb: 'Book tractors, harvesters and sprayers, or rent out your own.', services: 'machinery', scheme: ['smam'] },
  { slug: 'labour', icon: '👷', group: 'Resources', name: ['Labour Connect', 'தொழிலாளர் இணைப்பு', 'मज़दूर संपर्क'], blurb: 'Post farm jobs or offer your work.', services: 'labour_job' },
  { slug: 'drones', icon: '🛸', group: 'Resources', name: ['Drone Services', 'ட்ரோன் சேவைகள்', 'ड्रोन सेवाएँ'], blurb: 'Find agricultural drone spraying and survey services.', services: 'drone', tips: ['Ask the operator for their drone registration and pilot certificate.'] },
  { slug: 'growth', icon: '📈', group: 'Grow', name: ['Crop Growth Monitoring', 'பயிர் வளர்ச்சி கண்காணிப்பு', 'फ़सल वृद्धि निगरानी'], blurb: 'Track stage, height and health of each crop.',
    tools: ['crops'], log: { title: 'Observation', date: 'Observed on', fields: [n('height', 'Plant height (cm)'), f('health', 'Condition', undefined, ['Good', 'Average', 'Poor']), f('notes', 'Notes')] } },
  { slug: 'harvest', icon: '🧺', group: 'Harvest', name: ['Harvest Planning', 'அறுவடை திட்டமிடல்', 'कटाई योजना'], blurb: 'Estimate harvest date and plan the work.',
    tips: ['Check maturity signs, not only the calendar.', 'Book harvester and transport early.', 'Dry grain to safe moisture before storage (paddy about 14%, wheat about 12%).'],
    tools: ['harvestdate'], ai: 'harvest', log: { title: 'Harvest task', date: 'Date', done: true, fields: [f('task', 'Task'), f('notes', 'Notes')] } },
  { slug: 'yield', icon: '⚖️', group: 'Harvest', name: ['Yield Prediction', 'மகசூல் கணிப்பு', 'उपज अनुमान'], blurb: 'Estimate production from sample cuts or AI.', tools: ['yield'], ai: 'yield' },
  { slug: 'grading', icon: '🏅', group: 'Harvest', name: ['Quality Grading', 'தர வகைப்படுத்தல்', 'गुणवत्ता श्रेणी'], blurb: 'Record the quality of each harvested lot.',
    log: { title: 'Lot', date: 'Graded on', fields: [f('grade', 'Grade', undefined, ['A', 'B', 'C']), n('moisture', 'Moisture %'), n('foreign', 'Foreign matter %'), n('damaged', 'Damaged %'), n('kg', 'Lot size (kg)')] } },
  { slug: 'storage', icon: '🏬', group: 'Harvest', name: ['Storage Management', 'சேமிப்பு மேலாண்மை', 'भंडारण प्रबंधन'], blurb: 'Find warehouses and cold storage, track your stock.', services: 'storage', scheme: ['aif'],
    log: { title: 'Stored lot', date: 'Stored on', fields: [f('place', 'Warehouse'), n('kg', 'Quantity (kg)'), n('rent', 'Rent per month (₹)')] } },
  { slug: 'packaging', icon: '📦', group: 'Harvest', name: ['Packaging Services', 'பொதியிடல் சேவைகள்', 'पैकेजिंग सेवाएँ'], blurb: 'Find agricultural packaging providers.', services: 'packaging' },
  { slug: 'transport', icon: '🚚', group: 'Sell', name: ['Transportation', 'போக்குவரத்து', 'परिवहन'], blurb: 'Book vehicles for your produce.', services: 'transport' },
  { slug: 'market', icon: '🛒', group: 'Sell', name: ['Direct Marketplace', 'நேரடி சந்தை', 'सीधा बाज़ार'], blurb: 'Sell directly to buyers.', page: 'link:/market' },
  { slug: 'auction', icon: '🔨', group: 'Sell', name: ['Online Crop Auction', 'பயிர் ஏலம்', 'फ़सल नीलामी'], blurb: 'Buyers bid on your lot.', page: 'auction' },
  { slug: 'prices', icon: '💹', group: 'Sell', name: ['Live Market Prices', 'சந்தை விலை நிலவரம்', 'ताज़ा मंडी भाव'], blurb: 'Compare mandi prices.', page: 'prices', scheme: ['enam'] },
  { slug: 'orders', icon: '🧾', group: 'Sell', name: ['Order Management', 'ஆர்டர் மேலாண்மை', 'ऑर्डर प्रबंधन'], blurb: 'Track buyer orders and deliveries.', page: 'link:/orders' },
  { slug: 'payments', icon: '💳', group: 'Finance', name: ['Payment Management', 'பணம் செலுத்துதல் மேலாண்மை', 'भुगतान प्रबंधन'], blurb: 'Track payments and print invoices.', page: 'link:/orders' },
  { slug: 'expenses', icon: '📒', group: 'Finance', name: ['Farm Expense Tracker', 'பண்ணை செலவு கணக்கு', 'खेती खर्च खाता'], blurb: 'Record every expense and income.', page: 'money' },
  { slug: 'profit', icon: '💰', group: 'Finance', name: ['Profit Calculator', 'லாபக் கணிப்பான்', 'मुनाफ़ा कैलकुलेटर'], blurb: 'Work out revenue and profit.', page: 'money', tools: ['profit'], ai: 'profit' },
  { slug: 'loans', icon: '🏦', group: 'Finance', name: ['Loan Assistance', 'கடன் உதவி', 'ऋण सहायता'], blurb: 'Agricultural loan information and EMI.', scheme: ['kcc', 'aif'], tools: ['emi'],
    tips: ['Borrow from a bank or cooperative before any private lender.', 'Repaying a KCC crop loan on time earns a lower interest rate.', 'Never share an OTP or pay an “agent fee” to get a government loan.'] },
  { slug: 'insurance', icon: '☂️', group: 'Finance', name: ['Crop Insurance', 'பயிர் காப்பீடு', 'फ़सल बीमा'], blurb: 'PMFBY information and claim tracking.', scheme: ['pmfby'], tools: ['premium'],
    tips: ['1. Report the loss within 72 hours: PMFBY portal or app, your insurer, bank or agriculture office.', '2. Give policy number, survey number, crop, date and cause.', '3. Note the docket number.', '4. Be present for the field survey.'],
    log: { title: 'Claim', date: 'Loss date', done: true, fields: [f('policy', 'Application number'), f('docket', 'Docket number'), f('crop', 'Crop'), f('status', 'Status', undefined, ['Reported', 'Surveyed', 'Approved', 'Paid', 'Rejected'])] } },
  { slug: 'schemes', icon: '🏛️', group: 'Support', name: ['Government Schemes', 'அரசுத் திட்டங்கள்', 'सरकारी योजनाएँ'], blurb: 'Discover schemes and track applications.', page: 'schemes',
    log: { title: 'My application', date: 'Applied on', done: true, fields: [f('number', 'Application number'), f('office', 'Submitted at'), f('status', 'Status', undefined, ['Submitted', 'Under review', 'Approved', 'Rejected'])] } },
  { slug: 'subsidy', icon: '🎁', group: 'Support', name: ['Subsidy Information', 'மானிய விவரங்கள்', 'सब्सिडी जानकारी'], blurb: 'Agricultural subsidy details.', scheme: ['pdmc', 'smam', 'pm-kusum'], tools: ['dripsubsidy'] },
  { slug: 'livestock', icon: '🐄', group: 'Allied', name: ['Livestock Management', 'கால்நடை மேலாண்மை', 'पशुधन प्रबंधन'], blurb: 'Register animals and keep health records.',
    log: { title: 'Animal / tag number', date: 'Next vaccination', done: true, fields: [f('species', 'Species', undefined, ['Cow', 'Buffalo', 'Goat', 'Sheep', 'Poultry', 'Other']), f('breed', 'Breed'), n('age', 'Age (years)'), f('health', 'Health notes')] } },
  { slug: 'dairy', icon: '🥛', group: 'Allied', name: ['Dairy Management', 'பால் பண்ணை மேலாண்மை', 'डेयरी प्रबंधन'], blurb: 'Track milk production and income.',
    log: { title: 'Animal or herd', date: 'Date', fields: [n('litres', 'Milk (litres)'), n('rate', 'Rate per litre (₹)'), n('fat', 'Fat %')] } },
  { slug: 'vet', icon: '🩺', group: 'Allied', name: ['Veterinary Services', 'கால்நடை மருத்துவம்', 'पशु चिकित्सा'], blurb: 'Find veterinary help in your district.', services: 'veterinary',
    tips: ['Government veterinary hospitals and dispensaries serve every block.', 'Call 1962 for mobile veterinary units where your state runs them.'] },
  { slug: 'organic', icon: '🍃', group: 'Allied', name: ['Organic Farming', 'இயற்கை விவசாயம்', 'जैविक खेती'], blurb: 'Natural farming guidance and input log.',
    tips: ['Panchagavya, jeevamrutham and beejamrutham are common on-farm preparations.', 'Use neem-based sprays and trap crops for pests.', 'Certification routes in India: NPOP (third party) and PGS-India (group).', 'Keep records of every input; certification needs them.'],
    log: { title: 'Input prepared or applied', date: 'Date', fields: [n('quantity', 'Quantity (litres or kg)'), f('notes', 'Notes')] } },
  { slug: 'waste', icon: '♻️', group: 'Allied', name: ['Waste Management', 'கழிவு மேலாண்மை', 'अपशिष्ट प्रबंधन'], blurb: 'Compost and recycle farm waste.',
    tips: ['Do not burn crop residue; incorporate it, mulch with it or compost it.', 'Vermicompost needs shade, moisture and about 45–60 days.', 'Return empty pesticide containers safely; never reuse them.'],
    tools: ['compost'], log: { title: 'Compost batch', date: 'Ready by', done: true, fields: [f('material', 'Material'), n('kg', 'Quantity (kg)')] } },
  { slug: 'rainwater', icon: '🌧️', group: 'Allied', name: ['Rainwater Harvesting', 'மழைநீர் சேகரிப்பு', 'वर्षा जल संचयन'], blurb: 'Plan farm ponds and water conservation.',
    tips: ['Farm ponds at the lowest corner catch runoff.', 'Contour bunds and trenches slow water and recharge wells.', 'Desilt before the monsoon.'],
    tools: ['rain'], log: { title: 'Structure', date: 'Maintenance date', done: true, fields: [f('type', 'Type', undefined, ['Farm pond', 'Recharge pit', 'Check dam', 'Contour bund', 'Tank']), n('capacity', 'Capacity (litres)')] } },
  { slug: 'solar', icon: '☀️', group: 'Allied', name: ['Solar Farming', 'சூரிய சக்தி விவசாயம்', 'सौर खेती'], blurb: 'Solar pumps and renewable energy.', scheme: ['pm-kusum'], tools: ['solar'],
    tips: ['Pair solar pumps with drip irrigation.', 'Clean panels regularly and keep them shade-free.', 'Apply only through your state’s official PM-KUSUM agency; fake websites exist.'] },
];

export const moduleName = (m: Module, lang: Lang) => m.name[lang === 'ta' ? 1 : lang === 'hi' ? 2 : 0];
