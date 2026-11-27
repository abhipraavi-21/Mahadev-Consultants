export const locales={en:'English',mr:'मराठी',hi:'हिन्दी'};
export const normalizeLocale = value=>Object.hasOwn(locales,value)?value:'en';
export const legalPages={
  'privacy-policy':'Privacy policy',
  'terms-and-conditions':'Terms and conditions',
  'refund-policy':'Refund policy',
  'shipping-policy':'Shipping policy',
  'cancellation-policy':'Cancellation policy'
};

export const homepage={
  en:['Numerology · Vaastu · Astrology','Clarity for life’s','important decisions.','Personalised guidance for your life, home and business, with consultations in Nashik.','Book a consultation','Explore services'],
  mr:['अंकशास्त्र · वास्तुशास्त्र · ज्योतिष','जीवनातील महत्त्वाच्या','निर्णयांसाठी मार्गदर्शन.','जीवन, घर आणि व्यवसायासाठी नाशिकमध्ये वैयक्तिक सल्ला.','सल्लामसलत ठरवा','सेवा पहा'],
  hi:['अंकशास्त्र · वास्तु शास्त्र · ज्योतिष','जीवन के महत्वपूर्ण','निर्णयों के लिए मार्गदर्शन।','जीवन, घर और व्यवसाय के लिए नाशिक में व्यक्तिगत परामर्श।','परामर्श का अनुरोध करें','सेवाएँ देखें']
};
const labels={
  en:['Consultations','Numerology tools','Bracelets','Reports','Knowledge centre','My account','Shopping cart','Book consultation','About us','FAQs','Contact','Explore','Visit or call','Email the office','Skip to content','Open menu','Close menu','Nashik Road, Maharashtra','Personal and business consultancy in Nashik.','Language'],
  mr:['सल्लामसलत','अंकशास्त्र साधने','ब्रेसलेट','अहवाल','ज्ञान केंद्र','माझे खाते','खरेदीची टोपली','सल्लामसलत ठरवा','आमच्याविषयी','सामान्य प्रश्न','संपर्क','सेवा पहा','भेट द्या किंवा फोन करा','कार्यालयाला ईमेल करा','मुख्य मजकुराकडे जा','मेनू उघडा','मेनू बंद करा','नाशिक रोड, महाराष्ट्र','नाशिकमध्ये वैयक्तिक आणि व्यावसायिक सल्ला.','भाषा'],
  hi:['परामर्श','अंकशास्त्र उपकरण','ब्रेसलेट','रिपोर्ट','ज्ञान केंद्र','मेरा खाता','खरीदारी की टोकरी','परामर्श का अनुरोध करें','हमारे बारे में','सामान्य प्रश्न','संपर्क','सेवाएँ देखें','आएँ या फ़ोन करें','कार्यालय को ईमेल करें','मुख्य सामग्री पर जाएँ','मेनू खोलें','मेनू बंद करें','नाशिक रोड, महाराष्ट्र','नाशिक में व्यक्तिगत और व्यावसायिक परामर्श।','भाषा']
};
const keys=['services','tools','bracelets','reports','knowledge','account','cart','book','about','faq','contact','explore','visit','email','skip','open','close','location','summary','language'];
export const chromeLabels=locale=>Object.fromEntries(keys.map((key,index)=>[key,labels[locale][index]]));
