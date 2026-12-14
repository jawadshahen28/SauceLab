import { productSchema } from './contracts.js';
import { productLabelData } from './productData.js';

// Product identity/content is preserved; label data is attached with field-level provenance.
const approvedProducts = productSchema.array().parse([
  {
    "id": "mexicano",
    "slug": "mexicano",
    "brand": "Progress",
    "catalogOrder": 0,
    "isActive": true,
    "names": {
      "en": "Mexicano Flavor",
      "ar": "صلصة مكسيكانو",
      "tr": "Meksika Usulü Sos"
    },
    "descriptions": {
      "en": "A Mexican-inspired sauce style for exploring your own signature combinations.",
      "ar": "أسلوب مستوحى من الصلصات المكسيكية لاستكشاف تركيباتك الخاصة.",
      "tr": "Kendi imza birleşimlerinizi keşfetmek için Meksika esintili bir sos stili."
    },
    "suggestedUses": {
      "en": "Try as a starting point for a wrap sauce or a drizzle for grilled vegetables.",
      "ar": "جرّبها كنقطة انطلاق لصلصة لفائف أو إضافة للخضروات المشوية.",
      "tr": "Dürüm sosu veya ızgara sebzelere eklenecek bir sos için başlangıç olarak deneyin."
    },
    "category": "signature",
    "categories": [
      "signature"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/mexicano.webp",
      "card": "/assets/sauces/mexicano-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "wraps",
      "grilledVegetables"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5896.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "barbecue",
    "slug": "barbecue",
    "brand": "Progress",
    "catalogOrder": 1,
    "isActive": true,
    "names": {
      "en": "Original Barbecue Sauce",
      "ar": "صلصة الباربكيو الأصلية",
      "tr": "Orijinal Barbekü Sosu"
    },
    "descriptions": {
      "en": "A barbecue-style starting point for grill-inspired sauces and blends.",
      "ar": "نقطة انطلاق بأسلوب الباربكيو لابتكار صلصات ومزائج مستوحاة من الشواء.",
      "tr": "Izgara esintili soslar ve karışımlar için barbekü tarzı bir başlangıç."
    },
    "suggestedUses": {
      "en": "Explore a finishing sauce for grilled dishes or a new burger sauce combination.",
      "ar": "استكشف صلصة تُضاف إلى الأطباق المشوية أو تركيبة جديدة للبرغر.",
      "tr": "Izgara yemekler için son dokunuş sosu veya yeni bir burger sosu birleşimi keşfedin."
    },
    "category": "barbecue",
    "categories": [
      "barbecue"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/barbecue.webp",
      "card": "/assets/sauces/barbecue-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "grilledMeats",
      "burgers"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5900.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "hot-chili",
    "slug": "hot-chili",
    "brand": "Progress",
    "catalogOrder": 2,
    "isActive": true,
    "names": {
      "en": "Hot Chili Sauce",
      "ar": "صلصة تشيلي الحارة",
      "tr": "Acı Chili Sosu"
    },
    "descriptions": {
      "en": "A hot-chili direction for creative dipping sauces and table-side combinations.",
      "ar": "اتجاه التشيلي الحار لاستكشاف صلصات تغميس وتركيبات جديدة.",
      "tr": "Yaratıcı dip soslar ve yeni birleşimler için acı chili yönünde bir fikir."
    },
    "suggestedUses": {
      "en": "Explore small additions in a dipping sauce or a new sauce blend.",
      "ar": "استكشف إضافات صغيرة لصلصة تغميس أو مزيج صلصات جديد.",
      "tr": "Bir dip sosta küçük eklemeler veya yeni bir sos karışımı deneyin."
    },
    "category": "spicy",
    "categories": [
      "spicy"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/hot-chili.webp",
      "card": "/assets/sauces/hot-chili-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "chicken",
      "fries"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5901.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "hot-ketchup",
    "slug": "hot-ketchup",
    "brand": "Progress",
    "catalogOrder": 3,
    "isActive": true,
    "names": {
      "en": "Hot Ketchup",
      "ar": "كاتشب حار",
      "tr": "Acı Ketçap"
    },
    "descriptions": {
      "en": "A hot-ketchup variation for exploring a different direction from classic ketchup.",
      "ar": "نسخة الكاتشب الحار لاستكشاف اتجاه مختلف عن الكاتشب التقليدي.",
      "tr": "Klasik ketçaptan farklı bir yön keşfetmek için acı ketçap seçeneği."
    },
    "suggestedUses": {
      "en": "Try in a ketchup-led blend or a sauce for burgers and fries.",
      "ar": "جرّبها في مزيج يعتمد على الكاتشب أو كصلصة للبرغر والبطاطس.",
      "tr": "Ketçap ağırlıklı bir karışımda ya da burger ve patates sosunda deneyin."
    },
    "category": "ketchup",
    "categories": [
      "ketchup",
      "spicy"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/hot-ketchup.webp",
      "card": "/assets/sauces/hot-ketchup-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "burgers",
      "fries"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5904.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "ketchup",
    "slug": "ketchup",
    "brand": "Progress",
    "catalogOrder": 4,
    "isActive": true,
    "names": {
      "en": "Regular Ketchup",
      "ar": "كاتشب عادي",
      "tr": "Klasik Ketçap"
    },
    "descriptions": {
      "en": "A classic ketchup-style starting point for familiar sauce combinations.",
      "ar": "أسلوب الكاتشب التقليدي كنقطة انطلاق لتركيبات مألوفة.",
      "tr": "Alışıldık sos birleşimleri için klasik ketçap tarzı bir başlangıç."
    },
    "suggestedUses": {
      "en": "Explore as a dip or a starting point for sandwich sauce ideas.",
      "ar": "استكشفها كصلصة تغميس أو كنقطة انطلاق لأفكار صلصات السندويشات.",
      "tr": "Dip sos veya sandviç sosu fikirleri için başlangıç olarak keşfedin."
    },
    "category": "ketchup",
    "categories": [
      "ketchup"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/ketchup.webp",
      "card": "/assets/sauces/ketchup-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "fries",
      "sandwiches"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5908.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "amba",
    "slug": "amba",
    "brand": "Progress",
    "catalogOrder": 5,
    "isActive": true,
    "names": {
      "en": "Amba Sauce",
      "ar": "صلصة عمبة",
      "tr": "Amba Sosu"
    },
    "descriptions": {
      "en": "An amba-style sauce for exploring something different in your next mix.",
      "ar": "صلصة بأسلوب العمبة لاستكشاف اتجاه مختلف في مزيجك القادم.",
      "tr": "Bir sonraki karışımınızda farklı bir yön keşfetmek için amba tarzı bir sos."
    },
    "suggestedUses": {
      "en": "Try in a wrap sauce or explore a new accompaniment for rice dishes.",
      "ar": "جرّبها لصلصة لفائف أو استكشف إضافة جديدة لأطباق الأرز.",
      "tr": "Dürüm sosunda deneyin veya pilav çeşitleri için yeni bir eşlikçi keşfedin."
    },
    "category": "signature",
    "categories": [
      "signature"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/amba.webp",
      "card": "/assets/sauces/amba-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "wraps",
      "rice"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5911.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "mustard",
    "slug": "mustard",
    "brand": "Progress",
    "catalogOrder": 6,
    "isActive": true,
    "names": {
      "en": "Yellow Mustard",
      "ar": "خردل أصفر",
      "tr": "Sarı Hardal"
    },
    "descriptions": {
      "en": "A yellow-mustard direction for sandwich sauces and creative dressings.",
      "ar": "اتجاه الخردل الأصفر لصلصات السندويشات والتتبيلات المبتكرة.",
      "tr": "Sandviç sosları ve yaratıcı salata sosları için sarı hardal yönünde bir fikir."
    },
    "suggestedUses": {
      "en": "Experiment with sandwich sauces, dressings or vegetable accompaniments.",
      "ar": "جرّب أفكارًا لصلصات السندويشات أو التتبيلات أو إضافات الخضروات.",
      "tr": "Sandviç sosları, salata sosları veya sebze eşlikçileriyle deneyin."
    },
    "category": "mustard",
    "categories": [
      "mustard"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/mustard.webp",
      "card": "/assets/sauces/mustard-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "sandwiches",
      "grilledVegetables"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5917.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "thousand-island",
    "slug": "thousand-island",
    "brand": "Progress",
    "catalogOrder": 7,
    "isActive": true,
    "names": {
      "en": "Thousand Island Dressing",
      "ar": "صلصة ثاوزند آيلاند",
      "tr": "Thousand Island Sosu"
    },
    "descriptions": {
      "en": "A Thousand Island dressing style for exploring salad and sandwich combinations.",
      "ar": "أسلوب تتبيلة ثاوزند آيلاند لاستكشاف تركيبات السلطات والسندويشات.",
      "tr": "Salata ve sandviç birleşimlerini keşfetmek için Thousand Island tarzı bir sos."
    },
    "suggestedUses": {
      "en": "Explore as a dressing or a starting point for a burger sauce.",
      "ar": "استكشفها كتتبيلة أو كنقطة انطلاق لصلصة برغر.",
      "tr": "Salata sosu veya burger sosuna başlangıç olarak keşfedin."
    },
    "category": "creamy",
    "categories": [
      "creamy"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/thousand-island.webp",
      "card": "/assets/sauces/thousand-island-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "salads",
      "burgers"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5919.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "sweet-chili",
    "slug": "sweet-chili",
    "brand": "Progress",
    "catalogOrder": 8,
    "isActive": true,
    "names": {
      "en": "Sweet Chili Sauce",
      "ar": "صلصة تشيلي الحلوة",
      "tr": "Tatlı Chili Sosu"
    },
    "descriptions": {
      "en": "A sweet-chili direction for dipping sauces and inventive combinations.",
      "ar": "اتجاه التشيلي الحلو لابتكار صلصات تغميس وتركيبات جديدة.",
      "tr": "Dip soslar ve yaratıcı birleşimler için tatlı chili yönünde bir fikir."
    },
    "suggestedUses": {
      "en": "Try a dip for snacks or a sauce combination for a chicken dish.",
      "ar": "جرّب صلصة تغميس للوجبات الخفيفة أو تركيبة لطبق دجاج.",
      "tr": "Atıştırmalıklar için dip sos veya tavuk yemeği için bir sos birleşimi deneyin."
    },
    "category": "spicy",
    "categories": [
      "spicy"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/sweet-chili.webp",
      "card": "/assets/sauces/sweet-chili-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "chicken",
      "snacks"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5923.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  },
  {
    "id": "mayonnaise",
    "slug": "mayonnaise",
    "brand": "Progress",
    "catalogOrder": 9,
    "isActive": true,
    "names": {
      "en": "Real Mayonnaise",
      "ar": "مايونيز حقيقي",
      "tr": "Gerçek Mayonez"
    },
    "descriptions": {
      "en": "A mayonnaise-style base for exploring your own dressing and dip ideas.",
      "ar": "قاعدة بأسلوب المايونيز لاستكشاف أفكارك للتتبيل والتغميس.",
      "tr": "Kendi salata ve dip sos fikirlerinizi keşfetmek için mayonez tarzı bir başlangıç."
    },
    "suggestedUses": {
      "en": "Explore a dip, sandwich sauce or dressing as a starting point for your own recipe.",
      "ar": "استكشف صلصة تغميس أو سندويشات أو تتبيلة كبداية لوصفتك الخاصة.",
      "tr": "Kendi tarifiniz için dip sos, sandviç sosu veya salata sosu başlangıcı olarak keşfedin."
    },
    "category": "creamy",
    "categories": [
      "creamy"
    ],
    "netWeightGrams": 380,
    "images": {
      "main": "/assets/sauces/mayonnaise.webp",
      "card": "/assets/sauces/mayonnaise-320.webp",
      "width": 800,
      "height": 1400
    },
    "pairings": [
      "sandwiches",
      "salads"
    ],
    "verification": {
      "identity": "owner-provided",
      "netWeight": "packaging-verified",
      "culinaryCopy": "editorial-suggestion",
      "manufacturerMetadata": "not-provided"
    },
    "dataSources": [
      {
        "type": "packaging-photo",
        "reference": "assets-source/sauces/IMG_5927.HEIC",
        "verifiedAt": null
      },
      {
        "type": "editorial",
        "reference": "Owner-approved catalog browsing categories and culinary suggestions; Prompt 003",
        "verifiedAt": null
      }
    ],
    "ingredients": null,
    "nutrition": null,
    "allergens": null,
    "sensoryProfile": null,
    "measuredPh": null,
    "colorMeasurement": null,
    "textureObservations": null,
    "price": null
  }
]);

export const seedProducts = approvedProducts.map((product) =>
  productSchema.parse({ ...product, ...productLabelData(product.id) })
);
