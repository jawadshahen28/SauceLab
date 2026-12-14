// Existing editorial visual presets. Not measured physical properties.
export type SupportingName = 'paprika' | 'blackPepper' | 'garlicPowder' | 'chiliFlakes' | 'onionPowder' | 'oregano' | 'honey' | 'lemonJuice' | 'vinegar' | 'oliveOil' | 'freshGarlic' | 'water';
export const productSwatches: Record<string,string> = { mexicano:'#b4512d', barbecue:'#713b26', 'hot-chili':'#c6472d', 'hot-ketchup':'#a83b29', ketchup:'#bd4330', amba:'#d4a334', mustard:'#e5bb39', 'thousand-island':'#d89461', 'sweet-chili':'#ca6240', mayonnaise:'#eadfb8' };
export const proposedSupportingIngredients: readonly { id: string; nameKey: SupportingName; category: 'spice' | 'extra-ingredient'; illustrativeColor: string }[] = [
  {id:'proposed-paprika',nameKey:'paprika',category:'spice',illustrativeColor:'#c65c37'}, {id:'proposed-black-pepper',nameKey:'blackPepper',category:'spice',illustrativeColor:'#706253'}, {id:'proposed-garlic-powder',nameKey:'garlicPowder',category:'spice',illustrativeColor:'#d4c79c'}, {id:'proposed-chili-flakes',nameKey:'chiliFlakes',category:'spice',illustrativeColor:'#b54d32'}, {id:'proposed-onion-powder',nameKey:'onionPowder',category:'spice',illustrativeColor:'#dbceaa'}, {id:'proposed-oregano',nameKey:'oregano',category:'spice',illustrativeColor:'#7b8a58'},
  {id:'proposed-honey',nameKey:'honey',category:'extra-ingredient',illustrativeColor:'#d9a13b'}, {id:'proposed-lemon-juice',nameKey:'lemonJuice',category:'extra-ingredient',illustrativeColor:'#e8d58a'}, {id:'proposed-vinegar',nameKey:'vinegar',category:'extra-ingredient',illustrativeColor:'#bf9764'}, {id:'proposed-olive-oil',nameKey:'oliveOil',category:'extra-ingredient',illustrativeColor:'#b8ae50'}, {id:'proposed-fresh-garlic',nameKey:'freshGarlic',category:'extra-ingredient',illustrativeColor:'#e4dcc2'}, {id:'proposed-water',nameKey:'water',category:'extra-ingredient',illustrativeColor:'#a8c9c5'}
];
export type FlowProfile = 'thick' | 'medium' | 'light' | 'dry';
export const productFlows: Readonly<Record<string, FlowProfile>> = { mexicano:'medium', barbecue:'medium', 'hot-chili':'medium', 'hot-ketchup':'medium', ketchup:'medium', amba:'thick', mustard:'thick', 'thousand-island':'thick', 'sweet-chili':'light', mayonnaise:'thick' };
export function illustrativeFlow(id: string, sourceType: 'progress-product' | 'supporting-ingredient'): FlowProfile | null {
  if (sourceType === 'progress-product') return productFlows[id] ?? null;
  const item = proposedSupportingIngredients.find((item) => item.id === id);
  return !item ? null : item.category === 'spice' || item.nameKey === 'freshGarlic' ? 'dry' : item.nameKey === 'honey' ? 'thick' : 'light';
}
