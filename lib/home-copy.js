import {groups,reportTypes} from './catalogue.js';

const copy={
  en:{
    calculator:'Explore your birth-date digits', meet:'Meet your consultant', intro:'Shshir B Gangurde offers personal, home and business consultations from Nashik Road.', about:'About the practice',
    consultations:'Consultations', guidance:'Guidance for life and business', allConsultations:'View all consultations',
    grid:'The Lo Shu Grid', nine:'Nine numbers, one grid.', gridInfo:'See where each birth-date digit falls across the thought, will and action columns. Repeated digits are shown in their corresponding cells.', tryGrid:'Try the Lo Shu grid',
    chaldean:'Chaldean numerology', name:'Name correction', nameInfo:'Explore the letter values in your name or request a consultant-led review.', nameLink:'Explore name correction',
    bracelets:'Cosmic bracelets', braceletTitle:'Personalised bracelet guidance', braceletInfo:'Share what you’re looking for with the consultant. Indicative pricing starts at ₹299.', braceletLink:'Explore cosmic bracelets',
    reports:'Numerology reports', reportTitle:'Explore report options', reportList:'Full report catalogue', reportLink:'View report details',
    together:'Working together', bookTitle:'Start with a consultation.', bookInfo:'Choose a service, send a request and discuss availability directly with the practice.', bookLink:'Request a consultation',
    business:'For businesses', businessTitle:'Consultancy for your brand and workspace', businessInfo:'Discuss brand names, visiting cards, brand colours and workplace Vaastu.', businessLink:'Explore business consultancy',
    consultant:'Principal consultant', consultantName:'Shshir B Gangurde', founder:'Founder of Mahadevv Consultant, serving individuals and businesses from Nashik Road.', consultantLink:'Meet the consultant',
    knowledge:'Knowledge centre', beforeVisit:'Before your first visit', guides:'Read consultation guides', faq:'Frequently asked questions',
    visit:'Visit us in Nashik', address:'Shop No. 12, Hari Nakshatra, Datta Mandir, Nashik Road, Nashik, Maharashtra.', contact:'Contact the office', whatsapp:'Contact on WhatsApp', menu:'Main menu'
  },
  mr:{
    calculator:'जन्मतारखेतील अंक पाहा', meet:'आपल्या सल्लागारांची ओळख', intro:'शिशिर बी. गांगुर्डे नाशिक रोड येथे वैयक्तिक, घरगुती आणि व्यावसायिक सल्ला देतात.', about:'आमच्या कार्याबद्दल',
    consultations:'सल्लामसलत', guidance:'जीवन आणि व्यवसायासाठी मार्गदर्शन', allConsultations:'सर्व सल्ला सेवा पाहा',
    grid:'लो शू अंकचौकट', nine:'नऊ अंक, एक चौकट', gridInfo:'जन्मतारखेतील प्रत्येक अंक विचार, इच्छाशक्ती आणि कृती या स्तंभांपैकी कुठे येतो ते पाहा. पुन्हा आलेले अंक त्यांच्या संबंधित घरांत दिसतात.', tryGrid:'लो शू अंकचौकट वापरून पाहा',
    chaldean:'कॅल्डियन अंकशास्त्र', name:'नाव दुरुस्ती', nameInfo:'आपल्या नावातील अक्षरांची अंकमूल्ये पाहा किंवा सल्लागारांकडून परीक्षणाची विनंती करा.', nameLink:'नाव दुरुस्तीबद्दल जाणून घ्या',
    bracelets:'कॉस्मिक ब्रेसलेट', braceletTitle:'ब्रेसलेट निवडीसाठी वैयक्तिक मार्गदर्शन', braceletInfo:'आपल्याला काय हवे आहे ते सल्लागारांना सांगा. अंदाजित किंमत ₹२९९ पासून सुरू होते.', braceletLink:'कॉस्मिक ब्रेसलेट पाहा',
    reports:'अंकशास्त्रीय अहवाल', reportTitle:'अहवालांचे पर्याय पाहा', reportList:'सर्व अहवाल पाहा', reportLink:'अहवालाचा तपशील पाहा',
    together:'सल्लामसलतीची प्रक्रिया', bookTitle:'सल्लामसलतीने सुरुवात करा', bookInfo:'सेवा निवडा, विनंती पाठवा आणि उपलब्ध वेळेबद्दल थेट कार्यालयाशी चर्चा करा.', bookLink:'सल्लामसलतीची विनंती करा',
    business:'व्यवसायांसाठी', businessTitle:'ब्रँड आणि कार्यस्थळासाठी सल्ला', businessInfo:'ब्रँडचे नाव, व्हिजिटिंग कार्ड, ब्रँडचे रंग आणि कार्यस्थळाचे वास्तुशास्त्र यांवर चर्चा करा.', businessLink:'व्यावसायिक सल्ला सेवा पाहा',
    consultant:'प्रमुख सल्लागार', consultantName:'शिशिर बी. गांगुर्डे', founder:'महादेव कन्सल्टंटचे संस्थापक. नाशिक रोड येथे व्यक्ती आणि व्यवसायांना सल्ला देतात.', consultantLink:'सल्लागारांची ओळख',
    knowledge:'ज्ञान केंद्र', beforeVisit:'पहिल्या भेटीपूर्वी', guides:'सल्लामसलतीसाठी मार्गदर्शक वाचा', faq:'वारंवार विचारले जाणारे प्रश्न',
    visit:'नाशिकमध्ये आम्हाला भेटा', address:'दुकान क्रमांक १२, हरि नक्षत्र, दत्त मंदिर, नाशिक रोड, नाशिक, महाराष्ट्र.', contact:'कार्यालयाशी संपर्क करा', whatsapp:'व्हॉट्सअॅपवर संपर्क करा', menu:'मुख्य मेनू'
  },
  hi:{
    calculator:'जन्मतिथि के अंक देखें', meet:'अपने सलाहकार से मिलें', intro:'शिशिर बी. गांगुर्डे नाशिक रोड से व्यक्तिगत, घरेलू और व्यावसायिक परामर्श देते हैं।', about:'हमारे काम के बारे में',
    consultations:'परामर्श', guidance:'जीवन और व्यवसाय के लिए मार्गदर्शन', allConsultations:'सभी परामर्श सेवाएँ देखें',
    grid:'लो शू अंक ग्रिड', nine:'नौ अंक, एक ग्रिड', gridInfo:'देखें कि जन्मतिथि का हर अंक विचार, इच्छाशक्ति और कार्रवाई के किस स्तंभ में आता है। दोहराए गए अंक अपनी जगह पर दिखाई देते हैं।', tryGrid:'लो शू अंक ग्रिड आज़माएँ',
    chaldean:'कैल्डियन अंकशास्त्र', name:'नाम सुधार', nameInfo:'अपने नाम के अक्षरों के अंक-मूल्य देखें या सलाहकार से समीक्षा का अनुरोध करें।', nameLink:'नाम सुधार के बारे में जानें',
    bracelets:'कॉस्मिक ब्रेसलेट', braceletTitle:'ब्रेसलेट चुनने के लिए व्यक्तिगत मार्गदर्शन', braceletInfo:'अपनी ज़रूरत सलाहकार को बताएँ। अनुमानित शुरुआती कीमत ₹२९९ है।', braceletLink:'कॉस्मिक ब्रेसलेट देखें',
    reports:'अंकशास्त्र रिपोर्ट', reportTitle:'रिपोर्ट के विकल्प देखें', reportList:'सभी रिपोर्ट देखें', reportLink:'रिपोर्ट का विवरण देखें',
    together:'परामर्श की प्रक्रिया', bookTitle:'परामर्श से शुरुआत करें', bookInfo:'सेवा चुनें, अनुरोध भेजें और उपलब्ध समय के बारे में सीधे कार्यालय से बात करें।', bookLink:'परामर्श का अनुरोध करें',
    business:'व्यवसायों के लिए', businessTitle:'ब्रांड और कार्यस्थल के लिए परामर्श', businessInfo:'ब्रांड के नाम, विज़िटिंग कार्ड, ब्रांड के रंग और कार्यस्थल के वास्तु पर चर्चा करें।', businessLink:'व्यावसायिक परामर्श देखें',
    consultant:'प्रमुख सलाहकार', consultantName:'शिशिर बी. गांगुर्डे', founder:'महादेव कंसल्टेंट के संस्थापक। नाशिक रोड से व्यक्तियों और व्यवसायों को परामर्श देते हैं।', consultantLink:'सलाहकार से मिलें',
    knowledge:'ज्ञान केंद्र', beforeVisit:'पहली मुलाकात से पहले', guides:'परामर्श की मार्गदर्शिकाएँ पढ़ें', faq:'अक्सर पूछे जाने वाले प्रश्न',
    visit:'नाशिक में हमसे मिलें', address:'दुकान नंबर १२, हरि नक्षत्र, दत्त मंदिर, नाशिक रोड, नाशिक, महाराष्ट्र।', contact:'कार्यालय से संपर्क करें', whatsapp:'व्हाट्सऐप पर संपर्क करें', menu:'मुख्य मेनू'
  }
};
const services={
  mr:[
    ['अंकशास्त्र','जन्मतारीख, नाव आणि वैयक्तिक अंक यांचा अभ्यास करा.'],
    ['वास्तुशास्त्र','घर, कार्यस्थळ आणि भूखंडांसाठी सल्ला.'],
    ['ज्योतिष','वैयक्तिक आणि व्यावसायिक प्रश्नांसाठी प्रत्यक्ष सल्लामसलत.'],
    ['रत्न सल्ला','रत्नांची निवड आणि आपल्या गरजांबद्दल चर्चा करा.'],
    ['व्यावसायिक सल्ला','व्यवसाय, ब्रँड आणि त्याच्या दृश्य ओळखीसाठी मार्गदर्शन.'],
    ['संयुक्त सल्ला पॅकेज','आपल्या गरजेनुसार एकापेक्षा अधिक सल्ला सेवा निवडा.']
  ],
  hi:[
    ['अंकशास्त्र','जन्मतिथि, नाम और व्यक्तिगत अंकों को समझें।'],
    ['वास्तु शास्त्र','घर, कार्यस्थल और भूखंडों के लिए परामर्श।'],
    ['ज्योतिष','व्यक्तिगत और व्यावसायिक प्रश्नों के लिए व्यक्तिगत परामर्श।'],
    ['रत्न परामर्श','रत्नों के चयन और अपनी ज़रूरतों पर चर्चा करें।'],
    ['व्यावसायिक परामर्श','व्यवसाय, ब्रांड और उसकी दृश्य पहचान के लिए मार्गदर्शन।'],
    ['संयुक्त परामर्श पैकेज','अपनी ज़रूरत के अनुसार एक से अधिक परामर्श सेवाएँ चुनें।']
  ]
};
const featuredReports={
  mr:['जन्मतारीख विश्लेषण अहवाल','विशेष अंकशास्त्रीय अहवाल','नाव दुरुस्ती अहवाल'],
  hi:['जन्मतिथि विश्लेषण रिपोर्ट','विशेष अंकशास्त्र रिपोर्ट','नाम सुधार रिपोर्ट']
};
export const homeCopy=locale=>copy[locale]??copy.en;
export const homeServices=locale=>groups.map(([slug,title,description],index)=>[slug,...(services[locale]?.[index]??[title,description])]);
export const homeReports=locale=>featuredReports[locale]??reportTypes.slice(0,3);
