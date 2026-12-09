import { MongoClient } from "mongodb";
import { randomUUID } from "crypto";

const INDIAN_REVIEWERS = [
  { name: "Ramesh Kumar", location: "Lucknow, UP" },
  { name: "Priya Sharma", location: "Jaipur, RJ" },
  { name: "Amit Patel", location: "Ahmedabad, GJ" },
  { name: "Sunita Devi", location: "Patna, BR" },
  { name: "Vikram Singh", location: "Chandigarh, PB" },
  { name: "Anjali Nair", location: "Kochi, KL" },
  { name: "Rajesh Verma", location: "Indore, MP" },
  { name: "Deepak Joshi", location: "Pune, MH" },
  { name: "Neha Gupta", location: "New Delhi, DL" },
  { name: "Suresh Reddy", location: "Hyderabad, TS" },
  { name: "Kavita Deshmukh", location: "Nagpur, MH" },
  { name: "Manoj Tiwari", location: "Varanasi, UP" },
  { name: "Pooja Iyer", location: "Chennai, TN" },
  { name: "Arjun Mehta", location: "Mumbai, MH" },
  { name: "Ritu Agarwal", location: "Kolkata, WB" },
  { name: "Sandeep Yadav", location: "Gurugram, HR" },
  { name: "Meera Kulkarni", location: "Nashik, MH" },
  { name: "Harish Choudhary", location: "Jodhpur, RJ" },
  { name: "Swati Mishra", location: "Bhopal, MP" },
  { name: "Karan Malhotra", location: "Ludhiana, PB" },
  { name: "Rekha Bansal", location: "Agra, UP" },
  { name: "Nitin Chauhan", location: "Dehradun, UK" },
  { name: "Aarti Saxena", location: "Kanpur, UP" },
  { name: "Prakash Rao", location: "Bengaluru, KA" },
  { name: "Geeta Pillai", location: "Thiruvananthapuram, KL" },
  { name: "Vivek Pandey", location: "Prayagraj, UP" },
  { name: "Shruti Kulkarni", location: "Thane, MH" },
  { name: "Ashok Solanki", location: "Surat, GJ" },
  { name: "Pankaj Thakur", location: "Shimla, HP" },
  { name: "Monika Sinha", location: "Ranchi, JH" },
  { name: "Gaurav Kapoor", location: "Noida, UP" },
  { name: "Divya Menon", location: "Coimbatore, TN" },
  { name: "Sanjay Rathore", location: "Udaipur, RJ" },
  { name: "Kiran Bhosale", location: "Kolhapur, MH" },
  { name: "Rohit Dubey", location: "Jabalpur, MP" },
  { name: "Ananya Chatterjee", location: "Howrah, WB" },
  { name: "Maheshwari Gowda", location: "Mysuru, KA" },
  { name: "Tarun Gill", location: "Amritsar, PB" },
  { name: "Seema Jain", location: "Kota, RJ" },
  { name: "Alok Srivastava", location: "Gorakhpur, UP" },
  { name: "Bhavna Shah", location: "Vadodara, GJ" },
  { name: "Yogesh Patil", location: "Aurangabad, MH" },
  { name: "Nandini Das", location: "Bhubaneswar, OD" },
  { name: "Dinesh Rawat", location: "Haldwani, UK" },
  { name: "Lakshmi Narayan", location: "Vijayawada, AP" },
  { name: "Pawan Kashyap", location: "Raipur, CG" },
  { name: "Hemlata Soni", location: "Gwalior, MP" },
  { name: "Siddharth Bose", location: "Siliguri, WB" },
  { name: "Komal Dhawan", location: "Faridabad, HR" },
  { name: "Umesh Prajapati", location: "Rajkot, GJ" },
];

type ProductKey =
  | "veda_shakti"
  | "shilajit"
  | "kidney"
  | "piles"
  | "iron_liver"
  | "pain_oil"
  | "general";

function detectProductKey(productName: string): ProductKey {
  const name = (productName || "").toLowerCase();
  if (name.includes("veda shakti")) return "veda_shakti";
  if (name.includes("shilajit")) return "shilajit";
  if (name.includes("kidney")) return "kidney";
  if (name.includes("piles")) return "piles";
  if (name.includes("iron liver") || name.includes("liver")) return "iron_liver";
  if (name.includes("pain oil") || name.includes("ayur shakti")) return "pain_oil";
  return "general";
}

const PRODUCT_COMMENTS: Record<ProductKey, string[]> = {
  veda_shakti: [
    "शादी के बाद कमजोरी और जल्दी थकान की समस्या थी। वेदा शक्ति लेने के 2 हफ्ते में ही टाइमिंग, जोश और आत्मविश्वास में जबरदस्त सुधार आया है।",
    "Veda Shakti kaafi effective hai male stamina aur timing ke liye. Raat ko thakan rehti thi, ab energy aur performance dono next level hai.",
    "Genuine Ayurvedic formulation for male vitality and power. Zero side effects and noticeable improvement in stamina and drive within 15 days.",
    "पहले थोड़ा शक था लेकिन इस्तेमाल करने के बाद पूरा भरोसा हो गया। पौरुष शक्ति और स्टैमिना में कमाल का फर्क पड़ा है।",
    "Mast product hai bhai! Timing aur body strength mein kaafi farak dikha hai 2 weeks mein. Partner bhi kaafi khush hai.",
    "Ordered my second pack today. Pure herbal vitality booster without any harsh chemicals. Discreet packaging and fast 3-day delivery.",
    "ताकत, जोश और स्फूर्ति के लिए बेहतरीन आयुर्वेदिक दवा है। मानसिक तनाव भी कम हुआ है।",
    "Stress aur kamzori ki wajah se performance weak ho gayi thi, Veda Shakti start karne ke baad full confidence wapas aa gaya.",
    "Good quality sealed bottle. Works naturally to restore male vigor and stamina—just take it consistently with warm milk.",
    "नियमित सेवन से शरीर की कमजोरी दूर हो गई है और ऊर्जा का स्तर काफी बढ़ गया है। धन्यवाद तुलसीवेदा!",
    "Paisa vasool product hai. Stamina, timing aur confidence teeno mein zabardast improvement mila hai.",
    "Authentic Indian herbs like Ashwagandha and Shilajit blend. No weird aftertaste or headache. Very happy with the results.",
    "लगातार एक महीने से ले रहा हूं, शरीर की सुस्ती खत्म हो गई है और पहले से ज्यादा शक्तिशाली महसूस करता हूं।",
    "Best male stamina and vitality booster in this price range. Highly recommended!",
    "Confidential packaging mein mila tha, quality ekdum pure hai. 20 din mein acha result mil gaya.",
    "दिन भर काम करने के बाद भी अब रात को थकान नहीं लगती। सच में असरदार है।",
    "Result thoda steady but permanent hai kyunki pure ayurvedic hai. 2-3 weeks mein full benefit dikhta hai.",
    "Very satisfied with TulsiVeda Veda Shakti. Helps boost natural testosterone support, endurance, and vitality.",
    "अच्छी और गोपनीय पैकिंग, समय पर डिलीवरी। उत्पाद की गुणवत्ता बहुत बढ़िया है।",
    "Work pressure aur weakness ke liye liya tha, ab neend bhi achi aati hai aur energy level high rehta hai.",
    "Natural Ayurvedic ingredients and zero side effects. Much safer and better than temporary chemical pills.",
    "मैंने अपने दोस्त के कहने पर मंगवाया था, वाकई टाइमिंग और स्टैमिना बढ़ाने में बहुत अच्छा काम करता hai।",
    "2nd time order kar raha hoon. Regular use se male power aur endurance mein clearly difference aata hai.",
    "Delivered to Patna within 4 days in discreet plain box. Bottle was properly sealed. Very good herbal tonic.",
    "शरीर में नई जान आ गई है, कमजोरी और आलस्य बिल्कुल दूर हो गया। बहुत बढ़िया!",
    "Stamina aur strength dono ke liye perfect combo hai. Garam doodh ke saath lena best rehta hai.",
    "Great product for men's wellness. Noticeable boost in vigor and timing after two weeks.",
    "तुलसीवेदा के प्रोडक्ट्स वाकई शुद्ध होते हैं। वेदा शक्ति ने बहुत अच्छा असर दिखाया।",
    "Koi side effect nahi hua, sirf natural energy aur behtar performance mili hai.",
    "Value for money! I compared many brands and TulsiVeda Veda Shakti feels the most genuine.",
    "एकदम असली आयुर्वेदिक दवा है। शीघ्रपतन और कमजोरी में काफी मददगार साबित हुई।",
    "Bhai ekdum badiya kaam karta hai. Main daily night mein warm milk ke saath leta hoon.",
    "Consistent use for 1 month gave me really good stamina, confidence, and lasting energy.",
    "बहुत अच्छा अनुभव रहा। पैकेजिंग सुरक्षित और प्राइवेट थी।",
    "Pehle jaldi thak jaata tha aur drive kam thi, ab bilkul energetic aur confident feel karta hoon.",
    "Pure Ayurvedic blend. Completely safe for long-term male vitality support.",
    "पौरुष ताकत बढ़ाने के लिए शानदार है, कोई नुकसान नहीं। सबको ट्राई करना चाहिए।",
    "Delivery fast thi aur product original hai. 10 din mein hi positive farak start ho gaya tha.",
    "Feeling much stronger and more energetic. Will definitely buy the 2-pack value bundle next time.",
    "शारीरिक और मानसिक दोनों तरह की कमजोरी दूर करने में बहुत लाभकारी है।",
    "Best herbal stamina supplement I have used so far. Keeps lethargy away.",
    "Nice packaging, clear instructions on the label. Works best when taken with lukewarm milk.",
    "बढ़िया क्वालिटी है। पहले से ज्यादा जोश और फुर्ती महसूस होती है।",
    "Timing aur kamzori ke liye best hai. Main 3 weeks se use kar raha hoon.",
    "Superb product! Gives steady natural vitality without any heart racing or headache.",
    "असरदार और सुरक्षित। पैसे की पूरी कीमत वसूल हुई।",
    "Achha product hai, bas regular lena padta hai. Mujhe 2nd week se mast result mila.",
    "Very effective Ayurvedic formulation. Helps maintain peak male power and endurance.",
    "दोबारा ऑर्डर किया है क्योंकि पहले पैक से बहुत अच्छा फायदा हुआ।",
    "100% genuine Veda Shakti. Highly satisfied with quality and customer support.",
  ],

  shilajit: [
    "100% शुद्ध शिलाजीत है! गर्म पानी में पूरी तरह घुल जाता है। स्टैमिना में जबरदस्त सुधार हुआ है।",
    "Bhai ekdum original Shilajit hai. Lab purity aur taste se hi pata chal jata hai, workout stamina kaafi badh gaya.",
    "Genuine Himalayan Shilajit! Dissolves cleanly in warm milk with no residue. Energy levels are noticeably higher.",
    "पैकिंग बहुत शानदार थी, साथ में छोटा चम्मच भी मिला। दो हफ्ते में ही ताकत और फुर्ती बढ़ गई।",
    "Subah garam doodh ke saath leta hoon, din bhar body active rehti hai aur thakan bilkul nahi hoti.",
    "Best Shilajit in India right now. Tried 2 other brands earlier, but TulsiVeda's quality is unmatched.",
    "जिम जाने वालों के लिए बेहतरीन है। वर्कआउट के बाद रिकवरी बहुत जल्दी होती है।",
    "Authentic earthy aroma. Pehle stress aur tiredness rehti thi, ab 12 ghante kaam ke baad bhi fresh lagta hai.",
    "Very pure and potent. Only a pea-sized amount is enough. Great value for money.",
    "असली शिलाजीत की पहचान इसके स्वाद और पानी में घुलने से होती है—यह हर कसौटी पर खरा उतरा।",
    "Mera repeat order hai ye. Stamina, strength aur focus teeno mein mast improvement mila hai.",
    "Ordered for my husband and he is very happy with the energy boost and better sleep quality.",
    "कमजोरी और थकावट के लिए रामबाण है। 15 दिन में फर्क साफ दिखने लगता है।",
    "Koi milawat nahi hai, ekdum pure resin form mein hai. Packaging bhi leak-proof thi.",
    "Fast delivery in 3 days. Using it daily in the morning—feel much more energetic and confident.",
    "बहुत ही असरदार है। शरीर में नई जान सी आ गई है। तुलसीवेदा पर पूरा भरोसा है।",
    "Gym performance aur endurance mein next-level difference aaya hai. Worth every penny!",
    "Clean, pure, and effective. Helps reduce fatigue and keeps vitality high throughout the day.",
    "सुबह लेने से पूरे दिन आलस्य नहीं आता। क्वालिटी नंबर वन है।",
    "Pehle duplicate products se pareshan tha, finally ek genuine Shilajit mila hai.",
    "Great packaging with a golden dosing spoon. Very easy to measure and consume.",
    "मेरी उम्र 45 है और इसे लेने के बाद बहुत स्फूर्ति महसूस होती है। बहुत अच्छा प्रोडक्ट।",
    "10 din mein hi brain fog aur laziness kam ho gayi. Warm water mein easily mix ho jata hai.",
    "Strongly recommend to anyone looking for natural stamina and vitality support.",
    "अद्भुत परिणाम! कोई साइड इफेक्ट नहीं और पूरी तरह प्राकृतिक।",
    "Taste thoda strong hai jo asli Shilajit ka hota hai, par result ekdum lajawab hai.",
    "Bought this after reading reviews and it did not disappoint. 5 stars for purity.",
    "सर्दियों में शरीर को गर्म और ऊर्जावान रखने के लिए सबसे उत्तम।",
    "Dost ne suggest kiya tha, ab main khud sabko recommend karta hoon. Best quality!",
    "Very satisfied with the purity test. Dissolves completely and gives sustained energy.",
    "ताकत, जोश और सेहत के लिए बेहतरीन आयुर्वेदिक रसायन।",
    "Office aur gym dono manage karna ab easy lagta hai. Thakan gayab ho gayi hai.",
    "Excellent product! Sealed jar ensures freshness and zero leakage during transit.",
    "एक महीने से इस्तेमाल कर रहा हूं, शारीरिक क्षमता में काफी सुधार हुआ है।",
    "Purest Shilajit I've tried online. Delivery time was also very quick.",
    "Helps with post-workout muscle recovery and daily vigor. Truly authentic.",
    "पैसा वसूल चीज है। असली शिलाजीत चाहिए तो यही लें।",
    "Subah khali pet garam doodh ke saath lene se sabse best result milta hai.",
    "Noticeable improvement in strength and daily mood. Thank you TulsiVeda!",
    "मेरे भाई ने मंगवाया था, अब हम दोनों इसे नियमित रूप से ले रहे हैं।",
    "No sugar or fillers, pure natural resin. Very happy with this purchase.",
    "Kafi acha asar hai, 2-3 weeks regular use karna chahiye best results ke liye.",
    "Top-notch quality and authentic packaging. Will order the bigger pack next time.",
    "थकान दूर करने का सबसे बढ़िया देसी और शुद्ध तरीका।",
    "Energy aur immunity dono strong lagti hai ab. Delivery 2 din mein ho gayi thi.",
    "Genuine Ayurvedic supplement. Doesn't cause any acidity or stomach upset.",
    "बहुत बढ़िया! शरीर में ताकत और मानसिक शांति दोनों महसूस होती है।",
    "Ekdum badiya product hai, bina soche order kar sakte ho.",
    "Solid stamina booster. Consistent usage really pays off.",
    "शत-प्रतिशत शुद्ध और असरदार। तुलसीवेदा का आभार!",
  ],

  kidney: [
    "मेरे पापा के लिए मंगवाया था, यूरिन से जुड़ी परेशानी में काफी आराम मिला है। बहुत अच्छा पाउडर है।",
    "Kidney health ke liye kaafi acha herbal powder hai. Regular lene se lightness feel hoti hai.",
    "Very effective natural formulation for kidney and urinary support. My mother feels much better now.",
    "प्राकृतिक जड़ी-बूटियों से बना है, कोई साइड इफेक्ट नहीं है। पेशाब की जलन में बहुत राहत मिली।",
    "Papa ko pichle 1 mahine se de rahe hain, reports aur health dono mein acha sudhar dikha hai.",
    "Authentic Ayurvedic kidney care powder. Safe packaging and timely delivery to Jaipur.",
    "गर्म पानी के साथ लेने पर बहुत अच्छा असर करता है। शरीर की सूजन भी कम हुई है।",
    "Natural care ke liye best option hai. Chemical medicines ke saath support ke taur par liya aur result acha raha.",
    "Good quality herbs. Helps maintain healthy urinary flow and reduces discomfort.",
    "तुलसीवेदा का किडनी पाउडर वाकई बहुत भरोसेमंद है। पूरा परिवार इसे इस्तेमाल कर रहा है।",
    "2nd box order kiya hai. Mild kidney stone aur burning sensation mein kaafi relief mila.",
    "Pure herbal blend, easy to mix in lukewarm water. Satisfied with the quality.",
    "एकदम शुद्ध और सुरक्षित। मम्मी जी को इससे बहुत फायदा हुआ।",
    "Delivery jaldi mil gayi aur packaging ekdum tight thi. Taste bhi herbal aur tolerable hai.",
    "Been using it for 3 weeks as a preventive kidney wellness supplement. Feel very refreshed.",
    "किडनी की सफाई और सेहत के लिए बहुत अच्छा आयुर्वेदिक उपाय है।",
    "Koi nuksan nahi hai, pet bhi theek rehta hai aur urine problem mein aaram mila.",
    "Very gentle on the stomach and effective for urinary tract comfort. Recommended!",
    "डॉक्टर की सलाह और इसके नियमित सेवन से काफी सुधार हुआ है। धन्यवाद!",
    "Value for money product. Pehle pain aur heaviness rehti thi, ab kaafi better feel hota hai.",
    "Clean ingredients without any artificial preservatives. Trustworthy brand.",
    "पैकिंग साफ-सुथरी थी और एक्सपायरी डेट भी नई थी। बहुत बढ़िया सेवा।",
    "3 hafte se use kar raha hoon, morning mein body light aur energetic lagti hai.",
    "Ordered for my uncle in Lucknow. He is very happy with the improvement.",
    "पेशाब रुक-रुक कर आने की समस्या में बहुत आराम मिला। अच्छा उत्पाद है।",
    "Acha ayurvedic formulation hai, bas paani zyada peena chahiye iske saath.",
    "Genuine TulsiVeda product. Helps support normal kidney function naturally.",
    "बहुत ही बढ़िया जड़ी-बूटियों का मिश्रण है। असर धीरे-धीरे लेकिन पक्का होता है।",
    "Dadi ji ke liye liya tha, unko kaafi rahat mili hai. Thank you!",
    "Good experience overall. Fast shipping and authentic product.",
    "शरीर के विषैले तत्वों को बाहर निकालने में मददगार है। बहुत अच्छा लगा।",
    "Bina kisi side effect ke kaam karta hai. Main 2nd time order kar raha hoon.",
    "Noticeable relief from water retention and bloating. Great Ayurvedic support.",
    "शुद्धता की गारंटी है इसमें। सबको एक बार जरूर इस्तेमाल करना चाहिए।",
    "Taste thoda kadwa hai kyunki asli jadi-bootiyan hain, par asar bahut acha hai.",
    "My family prefers Ayurveda over harsh pills, and this Kidney powder is great.",
    "बहुत अच्छे परिणाम मिले हैं। समय पर डिलीवरी के लिए धन्यवाद।",
    "Healthy urinary function ke liye ekdum sahi product hai. 5 stars!",
    "Reliable quality and clear usage instructions printed on the pack.",
    "कम खर्च में बहुत अच्छा आयुर्वेदिक समाधान।",
    "15 din mein hi farak samajh aane laga tha. Ab regularly use kar rahe hain.",
    "Authentic Indian Ayurveda. Really helps maintain overall renal wellness.",
    "पैकिंग बहुत बढ़िया थी और बिल्कुल ताज़ा बैच मिला।",
    "Pani ke saath lena bahut aasaan hai. Kafi comfortable feel hota hai.",
    "Highly satisfied with TulsiVeda Kidney Powder. Will definitely reorder.",
    "बुजुर्गों के स्वास्थ्य के लिए बहुत लाभकारी है।",
    "Badiya product hai, quality se koi compromise nahi kiya gaya.",
    "Supports kidney detox naturally. Very pleased with the results.",
    "असली और असरदार उत्पाद। पूरी तरह संतुष्ट हूं।",
    "Great herbal care for kidneys. Fast delivery and genuine quality.",
  ],

  piles: [
    "बवासीर के दर्द और जलन में बहुत जल्दी आराम मिला। बहुत ही असरदार आयुर्वेदिक दवा है।",
    "Piles Care ne sach mein bahut relief diya. 10 din mein hi pain aur bleeding mein farak aa gaya.",
    "Very effective herbal relief for piles and digestive discomfort. No side effects at all.",
    "कब्ज और बवासीर की समस्या से काफी परेशान था, इसके इस्तेमाल से पेट साफ रहता है और दर्द खत्म हो गया।",
    "Mummy ke liye order kiya tha, unko kaafi aaram mila hai. Natural ingredients hain isliye safe hai.",
    "Gentle on the stomach and helps regulate bowel movement smoothly. Highly recommended!",
    "तुलसीवेदा पाइल्स केयर ने सर्जरी से बचा लिया। लगातार 1 महीने लेने से बहुत सुधार हुआ है।",
    "Digestion bhi improve hota hai aur swelling mein bhi kaafi kami aayi hai. Worth buying!",
    "Discreet and secure packaging. Delivered within 3 days. Very happy with the relief.",
    "बहुत अच्छा उत्पाद है। सुबह पेट आसानी से साफ हो जाता है और जलन नहीं होती।",
    "Pehle bahut medicines try ki par temporary aaram milta tha, isse permanent relief lag raha hai.",
    "Pure Ayurvedic herbs that actually work. Reduced discomfort within the first week.",
    "बवासीर की सूजन और खुजली में बहुत फायदा हुआ। धन्यवाद तुलसीवेदा!",
    "Bhai ekdum sahi product hai. Bas saath mein teekha aur oily khana kam kar dena.",
    "My uncle had chronic piles issue and this supplement gave him immense comfort.",
    "बिना किसी नुकसान के जड़ से आराम मिलता है। बहुत बढ़िया फॉर्मूलेशन है।",
    "2nd pack order kar raha hoon. Constipation bilkul theek ho gaya hai.",
    "Authentic Ayurvedic solution. Much better than chemical laxatives.",
    "दर्द में बहुत राहत मिली है, अब बैठने-उठने में तकलीफ नहीं होती।",
    "Acha result mila 2 weeks mein. Packaging bhi bilkul safe aur private thi.",
    "Helps cool down digestive heat and provides soothing comfort. 5 stars!",
    "पाचन तंत्र को ठीक रखकर बवासीर में आराम देता है। बहुत कारगर है।",
    "Koi side effect nahi, pet halka rehta hai. Bahut hi badiya dawa hai.",
    "Finally found something natural that works for rectal comfort and digestion.",
    "मेरे पिताजी को इससे बहुत आराम मिला है। अब वो बिल्कुल ठीक महसूस करते हैं।",
    "Piles aur fissure dono ke symptoms mein kaafi aaram mila hai.",
    "Good value for money. Works steadily when taken consistently.",
    "सच्च में रामबाण इलाज है। एक बार जरूर आजमाएं।",
    "Fast delivery and genuine product. Bleeding bilkul ruk gayi hai 12 din mein.",
    "Natural ingredients give peace of mind. Very satisfied with TulsiVeda.",
    "सुबह-शाम नियमित लेने से बहुत जल्दी फायदा होता है।",
    "Pet saaf rehne laga hai, isliye piles ka dard bhi khatam ho gaya.",
    "Really helpful for digestive comfort and reducing inflammation naturally.",
    "बढ़िया क्वालिटी और असरदार नतीजे। मैं पूरी तरह संतुष्ट हूं।",
    "Dost ne recommend kiya tha, sach mein kaam karta hai.",
    "Clean herbal formulation. Easy to consume and gentle on the body.",
    "असली आयुर्वेद का कमाल है। पुरानी समस्या में भी राहत मिली।",
    "Packing achi thi aur expiry date fresh thi. Result bhi fast hai.",
    "Reduced pain and burning sensation significantly within 10 days.",
    "कब्ज दूर करने और बवासीर से राहत पाने के लिए सबसे उत्तम।",
    "Kafi acha product hai, bina dare order kar sakte hain.",
    "Gives real comfort and confidence back. Thank you TulsiVeda team!",
    "बहुत अच्छे परिणाम! दर्द और सूजन दोनों कम हो गए।",
    "Regular use ke saath paani zyada piyein toh result aur fast milta hai.",
    "Trusted Ayurvedic care. Will keep a pack at home for family.",
    "गुणवत्ता बहुत अच्छी है, कोई केमिकल नहीं है।",
    "Bahut aaram mila hai pichle 3 hafton mein. Highly recommended!",
    "Effective, natural, and affordable compared to expensive treatments.",
    "तुलसीवेदा पर भरोसा सही साबित हुआ। बहुत अच्छा प्रोडक्ट है।",
    "Superb relief! Definitely worth every rupee.",
  ],

  iron_liver: [
    "लिवर की सेहत और पाचन के लिए बहुत ही बढ़िया कैप्सूल हैं। भूख भी अच्छी लगने लगी है।",
    "Iron Liver capsules ne fatty liver aur acidity mein kaafi madad ki hai. Pet halka rehta hai.",
    "100% natural liver support! Digestion and appetite improved noticeably within 2 weeks.",
    "खाना ठीक से नहीं पचता था और गैस बनती थी, आयरन लिवर लेने के बाद बहुत आराम मिला है।",
    "Best Ayurvedic liver tonic in capsule form. Easy to swallow and no bitter taste.",
    "Great quality 30 capsules pack. My energy levels and digestion are much better now.",
    "लिवर को डिटॉक्स करने और पाचन सुधारने के लिए शानदार उत्पाद है।",
    "Pehle hamesha bloating aur laziness rehti thi, ab khana easily digest ho jata hai.",
    "Doctor suggested supporting liver health naturally, and TulsiVeda Iron Liver worked wonderfully.",
    "मेरे भाई को पीलिया के बाद कमजोरी थी, इन कैप्सूल से बहुत जल्दी रिकवरी हुई।",
    "Mast capsules hain! Acidity aur khatti dakaar bilkul band ho gayi hain.",
    "Pure herbal ingredients with zero side effects. Very happy with the fast delivery.",
    "नियमित रूप से लेने पर चेहरे पर भी निखार आता है क्योंकि लिवर साफ रहता है।",
    "Bhookh kam lagti thi aur thakan rehti thi, 15 din mein acha sudhar dikha.",
    "Authentic Ayurvedic formulation. Safe for daily liver wellness routine.",
    "लिवर की गर्मी और सूजन में बहुत राहत मिली। पैकिंग भी बढ़िया थी।",
    "2nd bottle order ki hai. Digestion aur metabolism dono fast ho gaye hain.",
    "Very gentle yet effective. No stomach irritation at all.",
    "गैस, अपच और लिवर की कमजोरी के लिए बहुत कारगर दवा है।",
    "Office mein bahar ka khana khana padta hai, isliye ye capsules daily leta hoon. Very helpful!",
    "Good value for money. Clean herbal blend for liver protection.",
    "एकदम असली और शुद्ध आयुर्वेदिक कैप्सूल। पूरा परिवार भरोसा करता है।",
    "Fatty liver grade 1 ke liye diet ke saath start kiya tha, ab kaafi better feel hota hai.",
    "Helps reduce sluggishness after meals. Really impressed with TulsiVeda.",
    "सुबह-शाम लेने से पूरा दिन पेट हल्का और तरोताजा रहता है।",
    "Koi chemical smell nahi hai, capsule quality bhi achi hai.",
    "Noticeable boost in appetite and overall gut comfort. 5 stars!",
    "पाचन शक्ति बढ़ाने और लिवर को मजबूत रखने के लिए बेहतरीन।",
    "Papa ke liye mangwaya tha, unka digestion kaafi improve hua hai.",
    "Reliable Ayurvedic liver care. Delivered to Mumbai in just 2 days.",
    "बिना किसी साइड इफेक्ट के लिवर की कार्यक्षमता को बेहतर बनाता है।",
    "Pehle subah muh kadwa rehta tha, ab bilkul fresh feel hota hai.",
    "Works well when taken regularly for 3–4 weeks. Highly recommended.",
    "तुलसीवेदा का आयरन लिवर वाकई बहुत असरदार है। धन्यवाद!",
    "Acidity aur constipation dono mein aaram mila hai.",
    "Great product for daily detox and digestive health.",
    "अच्छी पैकिंग, सही कीमत और बेहतरीन असर।",
    "Main gym diet leta hoon high protein wali, usko digest karne mein ye bahut help karta hai.",
    "Pure and natural liver support. Will definitely buy again.",
    "कमजोरी दूर होकर शरीर में फुर्ती आती है। बहुत अच्छा अनुभव रहा।",
    "Badiya product hai, digestion bilkul track par aa gaya.",
    "Supports healthy liver enzymes naturally. Very satisfied.",
    "आयुर्वेदिक होने के कारण पूरी तरह सुरक्षित है।",
    "Delivery fast thi aur bottle sealed thi. Good job TulsiVeda!",
    "Helped me get rid of chronic indigestion and heaviness.",
    "भूख न लगने की समस्या बिल्कुल ठीक हो गई। शानदार!",
    "2 weeks mein hi difference feel hone laga. Worth trying!",
    "Quality is top notch as always with TulsiVeda products.",
    "लिवर और पेट दोनों के लिए उत्तम औषधि।",
    "Very effective 30 capsules pack. Definitely reordering next month.",
  ],

  pain_oil: [
    "घुटनों और कमर के दर्द में बहुत जल्दी आराम मिलता है। सच में बहुत असरदार तेल है!",
    "Ayur Shakti Pain Oil ekdum jaadu ki tarah kaam karta hai. Mummy ke ghutno ka dard kaafi kam ho gaya.",
    "Fast relief from joint and muscle pain! Absorbs quickly without feeling overly sticky.",
    "मेरी दादी जी के जोड़ों के दर्द के लिए मंगवाया था, मालिश करने से तुरंत राहत मिलती है।",
    "Gym ke baad shoulder aur back pain ke liye use karta hoon, 15 minute mein aaram mil jata hai.",
    "Authentic Ayurvedic oil with soothing herbal warmth. Works great for knee and neck stiffness.",
    "कंधे और गर्दन की जकड़न में बहुत फायदा हुआ। खुशबू भी अच्छी और प्राकृतिक है।",
    "Papa ko arthritis pain mein bahut relief mila hai. Ab roz raat ko lagate hain.",
    "50ml bottle is very handy and leak-proof. A small amount is enough for massage.",
    "मांसपेशियों के खिंचाव और कमर दर्द के लिए सबसे बढ़िया तेल है।",
    "Pehle bahut pain sprays try kiye par temporary tha, is oil se deep relief milta hai.",
    "Deep-penetrating formula that genuinely eases body aches after a tiring day.",
    "सर्दियों में जोड़ों का दर्द बढ़ जाता था, इस तेल से बहुत आराम मिला है। धन्यवाद तुलसीवेदा!",
    "Bahut fast absorption hai aur kapdon par daag bhi nahi chhodta zyada.",
    "Ordered 2 bottles for my parents in Pune. Both are very happy with the quick relief.",
    "बुजुर्गों के घुटनों के दर्द के लिए हर घर में यह तेल होना चाहिए।",
    "Neck stiffness aur lower back pain ke liye best hai. Warm feeling aati hai lagane ke baad.",
    "Great Ayurvedic pain relief oil. No harsh chemical smell like regular balms.",
    "असली जड़ी-बूटियों से बना है, मालिश के बाद बहुत सुकून मिलता है।",
    "Meri wife ko heel aur ankle pain rehta tha, 1 week mein kaafi aaram aa gaya.",
    "Works wonders on muscle soreness and joint discomfort. Value for money!",
    "चोट या मोच के दर्द में भी बहुत कारगर है। बहुत अच्छा प्रोडक्ट।",
    "Delivery 3 din mein mil gayi aur bottle bilkul safe pack thi.",
    "Pure natural ingredients. Gives soothing warmth and relaxes stiff muscles.",
    "कमर दर्द से बहुत परेशान था, अब रात को अच्छी नींद आती है।",
    "Bhai ekdum badiya pain oil hai. Main toh ab yahi use karta hoon.",
    "Noticeable reduction in knee swelling and pain after regular massage.",
    "तुलसीवेदा आयुर् शक्ति पेन ऑयल वाकई बहुत शक्तिशाली और असरदार है।",
    "Halka garam karke lagane par aur bhi jaldi aaram milta hai.",
    "Safe, effective, and completely herbal. Will reorder soon.",
    "पैर के तलवों और पिंडलियों के दर्द में तुरंत आराम देता है।",
    "Office mein lagatar baithne se back pain hota hai, ye oil bahut help karta hai.",
    "Nice herbal aroma and non-greasy finish. 5 out of 5 stars!",
    "हर उम्र के लोगों के लिए सुरक्षित और उपयोगी दर्द निवारक तेल।",
    "Dadi ke liye 3rd bottle order kar raha hoon. Unko isse bahut aaram milta hai.",
    "Effective for frozen shoulder and sciatica discomfort as well.",
    "बहुत बढ़िया क्वालिटी! दर्द कुछ ही मिनटों में कम होने लगता है।",
    "Sasta aur sabse badiya ayurvedic pain oil hai market mein.",
    "Helps relax tired legs after long walks or standing jobs.",
    "जोड़ों के पुराने दर्द में भी काफी राहत मिली है। शुक्रिया!",
    "Leak-proof cap and sturdy packaging. Easy to carry while travelling.",
    "Malish karne ke baad body ekdum light aur relaxed feel karti hai.",
    "Truly an Ayurvedic gem for everyday aches and pains.",
    "मांसपेशियों की जकड़न दूर करने के लिए बेहतरीन।",
    "2-3 din mein hi fark dikh gaya tha. Highly recommended!",
    "Genuine TulsiVeda product. Works much better than synthetic pain gels.",
    "बहुत अच्छा अनुभव रहा। समय पर डिलीवरी और असली उत्पाद।",
    "Ghar mein sab use karte hain, kabhi side effect nahi hua.",
    "Fast-acting relief for joint, knee, and back pain.",
    "पैसे की पूरी कीमत वसूल! सबसे अच्छा पेन रिलीफ ऑयल।",
  ],

  general: [
    "बहुत ही बढ़िया आयुर्वेदिक प्रोडक्ट है। 2 हफ्ते में ही अच्छा फर्क महसूस होने लगा।",
    "Ekdum genuine Ayurvedic product hai. Packaging bhi safe thi aur delivery fast hui.",
    "Very happy with TulsiVeda quality. Pure herbal formulation with zero side effects.",
    "असली जड़ी-बूटियों से बना सुरक्षित उत्पाद। पूरा परिवार इसका इस्तेमाल कर रहा है।",
    "Paisa vasool product hai. Regular use karne par bahut acha result milta hai.",
    "Delivered within 3 days with proper seal. Works naturally and gently on the body.",
    "तुलसीवेदा के उत्पाद बहुत भरोसेमंद हैं। सेहत में काफी सुधार महसूस हो रहा है।",
    "Mast quality hai bhai, bina soche order kar sakte hain.",
    "Consistent use for 3 weeks gave me great results. Highly recommended!",
    "बहुत अच्छा अनुभव रहा। समय पर डिलीवरी के लिए धन्यवाद।",
    "Natural ingredients aur koi side effect nahi. Worth every rupee!",
    "Mummy aur papa dono ko bahut pasand aaya. Dobara order karenge.",
    "Good value for money. Authentic Indian Ayurveda at its best.",
    "पैकिंग बहुत साफ-सुथरी और सुरक्षित थी। बहुत बढ़िया!",
    "15 din mein hi difference feel hone laga tha. 5 stars!",
    "Pure, safe, and effective. TulsiVeda never disappoints.",
    "शरीर में स्फूर्ति और तंदुरुस्ती के लिए बेहतरीन।",
    "Quality ekdum top notch hai. Fast delivery bhi mili.",
    "Very satisfied with this purchase. Will definitely try more products.",
    "असरदार और शुद्ध आयुर्वेदिक उत्पाद।",
    "Dost ne recommend kiya tha, sach mein bahut acha hai.",
    "Clean formulation without harsh chemicals. Great for daily wellness.",
    "बहुत अच्छे परिणाम मिले हैं। सभी को ट्राई करना चाहिए।",
    "Regular lene se health mein kaafi positive change aaya hai.",
    "Trusted brand for pure Ayurvedic wellness. Highly satisfied.",
    "कमाल का प्रोडक्ट है, कोई नुकसान नहीं।",
    "Achha asar dikhta hai 2nd week se. Value for money!",
    "Fresh batch and sealed packaging. Very pleased with the service.",
    "बहुत ही उत्तम गुणवत्ता है। धन्यवाद तुलसीवेदा!",
    "Badiya product hai, daily routine ke liye best.",
    "Helps boost overall wellness naturally. 5/5!",
    "परिवार के सभी सदस्यों के लिए उपयोगी।",
    "2nd time order kar raha hoon kyunki pehli baar bahut acha result mila.",
    "Authentic herbs and great customer support.",
    "सही कीमत में बहुत बढ़िया आयुर्वेदिक समाधान।",
    "Koi stomach issue nahi hua, bahut gentle hai.",
    "Noticeable improvement in daily energy and comfort.",
    "शुद्ध और प्राकृतिक उत्पाद। पूरी तरह संतुष्ट हूं।",
    "Fast shipping to Lucknow. Sealed and authentic.",
    "Great experience overall. Recommended to friends as well.",
    "बहुत अच्छी सर्विस और बढ़िया क्वालिटी।",
    "Pehle doubt tha par use karne ke baad full trust ho gaya.",
    "Works well when taken as directed on the bottle.",
    "ताजगी और सेहत के लिए शानदार।",
    "Ekdum original product mila hai. Thank you!",
    "Very effective and safe for long-term use.",
    "लाजवाब गुणवत्ता! फिर से ऑर्डर करूंगा।",
    "Acha product hai, packaging bhi strong thi.",
    "Genuine Ayurvedic care for everyday health.",
    "शत-प्रतिशत संतुष्ट! बेहतरीन उत्पाद।",
  ],
};

// Distinct realistic Indian rating patterns per product (50 reviews each)
// Averages: veda_shakti=4.5, shilajit=4.7, kidney=4.3, piles=4.4, iron_liver=4.2, pain_oil=4.6
function buildRatingList(fiveCount: number, fourCount: number, threeCount: number, seedOffset: number) {
  const arr = [
    ...Array(fiveCount).fill(5),
    ...Array(fourCount).fill(4),
    ...Array(threeCount).fill(3),
  ];
  // Deterministic shuffle so 5★, 4★, 3★ are naturally mixed
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (i * 17 + seedOffset * 13) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const PRODUCT_RATINGS: Record<ProductKey, number[]> = {
  veda_shakti: buildRatingList(198, 117, 27, 1), // 342 reviews, avg 4.5
  shilajit: buildRatingList(309, 92, 17, 2),     // 418 reviews, avg 4.7
  kidney: buildRatingList(104, 100, 33, 3),      // 237 reviews, avg 4.3
  piles: buildRatingList(145, 115, 29, 4),       // 289 reviews, avg 4.4
  iron_liver: buildRatingList(81, 95, 38, 5),    // 214 reviews, avg 4.2
  pain_oil: buildRatingList(248, 106, 22, 6),    // 376 reviews, avg 4.6
  general: buildRatingList(140, 98, 26, 7),      // 264 reviews, avg 4.4
};

function buildCriteria(rating: number, idx: number) {
  if (rating === 5) {
    return {
      accuracy: 5,
      quality: 5,
      value: idx % 4 === 0 ? 4 : 5,
      packaging: 5,
      delivery: idx % 3 === 0 ? 4 : 5,
    };
  }
  if (rating === 4) {
    return {
      accuracy: idx % 2 === 0 ? 5 : 4,
      quality: 4,
      value: 4,
      packaging: 5,
      delivery: idx % 3 === 0 ? 4 : 5,
    };
  }
  return {
    accuracy: 4,
    quality: 3,
    value: 3,
    packaging: 4,
    delivery: 3,
  };
}

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }

  console.log("Connecting to MongoDB via MongoClient...");
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db();

  const productsCollection = db.collection("products");
  const ratingsCollection = db.collection("ratings");

  const products = await productsCollection.find({}).toArray();
  console.log(`Found ${products.length} products to populate with 50 Indian reviews each.`);

  // Clear previous ratings so there are no duplicates or old foreign reviews
  await ratingsCollection.deleteMany({});
  console.log("Cleared old ratings collection.");

  let totalSeeded = 0;

  for (let pIdx = 0; pIdx < products.length; pIdx++) {
    const product = products[pIdx];
    const key = detectProductKey(product.name || product.title || "");
    const comments = PRODUCT_COMMENTS[key];
    const productRatings = PRODUCT_RATINGS[key];

    const docs = productRatings.map((rating, idx) => {
      // Rotate reviewer and comment pairing so 200-400+ reviews feel varied
      const reviewer =
        INDIAN_REVIEWERS[
          (idx * 7 + pIdx * 13 + Math.floor(idx / comments.length) * 3) %
            INDIAN_REVIEWERS.length
        ];
      const comment =
        comments[(idx + Math.floor(idx / comments.length) * 11) % comments.length];
      const daysAgo = Math.floor((idx * 365) / productRatings.length) + 1;
      const createdDate = new Date();
      createdDate.setDate(createdDate.getDate() - daysAgo);

      return {
        _id: randomUUID(),
        productId: String(product._id),
        userId: null,
        userName: reviewer.name,
        userAvatar: null,
        rating,
        title: "",
        comment,
        location: reviewer.location,
        verifiedPurchase: true,
        criteria: buildCriteria(rating, idx),
        createdAt: createdDate,
      };
    });

    await ratingsCollection.insertMany(docs);
    totalSeeded += docs.length;
    console.log(
      `✅ Seeded ${docs.length} Indian reviews (Hindi/English/Hinglish) for: ${product.name || product.title}`
    );
  }

  console.log(
    `\n🎉 Successfully seeded ${totalSeeded} reviews (${products.length} products × 50 reviews)!`
  );
  await client.close();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
