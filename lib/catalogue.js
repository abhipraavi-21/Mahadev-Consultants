export const groups = [
  ['numerology', 'Numerology', 'Explore your birth date, name and personal numbers.', [
    ['Birth Date Analysis'], ['Name Correction',7399], ['Mobile Number Guidance',4199],
    ['Career Guidance',5999], ['Health Problem Guidance',7399], ['Financial Problem Guidance',7799],
    ['Business Growth Numerology',10999], ['Lucky Colour Guidance',3799],
    ['Monthly Lucky Dates',1999], ['Yearly Lucky Dates',3799], ['Personal Year and Personal Month Analysis']
  ]],
  ['vaastu', 'Vaastu Shastra', 'Consultations for homes, workspaces and plots.', [
    ['Residential Vaastu'], ['Commercial Vaastu'], ['Flat Consultancy',37999,18,'1 BHK up to 560 sq ft ₹37,999 · 2 BHK up to 1,000 sq ft ₹46,999 · 3 BHK up to 1,200 sq ft ₹55,999 · Larger flats by quotation.'],
    ['Bungalow Consultancy',91999,18], ['Villa Consultancy',163999,18], ['Plot Consultancy'],
    ['Office Consultancy',79999,18,'₹79,999–₹1,77,999 for 300–1,500 sq ft.'], ['Shop Consultancy',51999,18,'₹51,999–₹1,27,999 for 250–700 sq ft.']
  ]],
  ['astrology', 'Astrology', 'One-to-one consultations for personal and professional questions.', [
    ['Business Construction and Setup',59999,18], ['Finance Consultation',55999,18],
    ['Career Consultation',41999,18], ['Kundali Matching'], ['Holistic Life Readings']
  ]],
  ['gemstones', 'Gemstone Consultation', 'Discuss gemstone selection and your individual requirements.', [
    ['Lifetime Gemstone Report',23999,18], ['Present Solution Astrology Gemstone',14999,18],
    ['Mahadasha Analysis'], ['Antardasha Analysis'], ['Pratyantar Dasha Analysis']
  ]],
  ['business', 'Business Consultancy', 'Explore consultancy for your business, brand and visual identity.', [
    ['Complete Business Consultancy',91999,18], ['Brand Name Numerology',41999,18],
    ['Visiting Card Design',14999,18], ['Brand Colour Consultation',3200]
  ]],
  ['packages', 'Holistic Combo Packages', 'Combine consultations based on your requirements.', [['Holistic Combo Packages']]]
];

export const reportTypes = ['Birth Date Analysis Report','Exclusive Numerology Report','Name Correction Report','Business Growth Report','Customised Numerology Report','Personalised Recommendation Report'];
export const money = amount => new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:0}).format(amount);
export const pipeline = ['New Lead','Contacted','Interested','Follow-up Required','Payment Pending','Converted','Service In Progress','Service Completed','Lost Lead'];
export const serviceSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
