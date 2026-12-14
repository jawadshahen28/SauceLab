const configured=import.meta.env.VITE_STORE_TILE_URL as string|undefined;
if(configured&&(!configured.startsWith('https://')||!['{z}','{x}','{y}'].every(part=>configured.includes(part))))throw Error('Invalid VITE_STORE_TILE_URL');
export const storeMapProvider={
 url:configured||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
 attribution:(import.meta.env.VITE_STORE_TILE_ATTRIBUTION as string|undefined)||'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
 nativeDark:import.meta.env.VITE_STORE_DARK_TILES==='true',
};
