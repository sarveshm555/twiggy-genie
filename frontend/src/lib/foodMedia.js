const CUISINE_IMAGE_MAP = {
  biryani: '/images/cuisine-biryani.jpg',
  'south indian': '/images/cuisine-south-indian.jpg',
  'north indian': '/images/cuisine-north-indian.jpg',
  chinese: '/images/cuisine-chinese.jpg',
  'street food': '/images/cuisine-street-food.jpg',
  seafood: '/images/cuisine-seafood.jpg',
  healthy: '/images/cuisine-south-indian.jpg',
  desserts: '/images/hero-feast.jpg',
};

export const CUISINE_CATEGORIES = [
  { id: '', label: 'All Cuisines', image: '/images/hero-feast.jpg' },
  { id: 'Biryani', label: 'Biryani', image: '/images/cuisine-biryani.jpg' },
  { id: 'South Indian', label: 'South Indian', image: '/images/cuisine-south-indian.jpg' },
  { id: 'North Indian', label: 'North Indian', image: '/images/cuisine-north-indian.jpg' },
  { id: 'Chinese', label: 'Chinese', image: '/images/cuisine-chinese.jpg' },
  { id: 'Street Food', label: 'Street Food', image: '/images/cuisine-street-food.jpg' },
  { id: 'Seafood', label: 'Seafood', image: '/images/cuisine-seafood.jpg' },
  { id: 'Healthy', label: 'Healthy', image: '/images/cuisine-south-indian.jpg' },
  { id: 'Desserts', label: 'Desserts', image: '/images/hero-feast.jpg' },
];

export function getRestaurantImage(restaurant) {
  if (restaurant?.imageUrl) return restaurant.imageUrl;
  const firstCuisine = String(restaurant?.cuisines?.[0] || '').trim().toLowerCase();
  if (CUISINE_IMAGE_MAP[firstCuisine]) return CUISINE_IMAGE_MAP[firstCuisine];
  const nameLower = String(restaurant?.name || '').toLowerCase();
  for (const [key, src] of Object.entries(CUISINE_IMAGE_MAP)) {
    if (nameLower.includes(key.split(' ')[0])) return src;
  }
  return '/images/cuisine-north-indian.jpg';
}

export function getDishImage(dish) {
  if (dish?.imageUrl) return dish.imageUrl;
  const name = String(dish?.name || '').toLowerCase();
  if (/biryani|pulao/.test(name)) return CUISINE_IMAGE_MAP.biryani;
  if (/dosa|idli|vada|upma|chettinad|lemon rice/.test(name)) return CUISINE_IMAGE_MAP['south indian'];
  if (/hakka|manchurian|schezwan|noodle|fried rice|chilli paneer|kung pao/.test(name))
    return CUISINE_IMAGE_MAP.chinese;
  if (/prawn|fish|crab|seafood/.test(name)) return CUISINE_IMAGE_MAP.seafood;
  if (/salad|quinoa|millet|sprouts|grilled chicken bowl/.test(name))
    return CUISINE_IMAGE_MAP.healthy;
  if (/gulab|brownie|rasmalai|custard|chikki|dessert/.test(name))
    return CUISINE_IMAGE_MAP.desserts;
  if (/pani puri|bhel|pav bhaji|vada pav|dabeli|chaat|kathi roll/.test(name))
    return CUISINE_IMAGE_MAP['street food'];
  return CUISINE_IMAGE_MAP['north indian'];
}
