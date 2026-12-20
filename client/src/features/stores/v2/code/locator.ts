export type City = 'Istanbul'|'Adana'
export type Mode = 'driving'|'walking'|'transit'
export type Shop = {
  id:string
  name:string
  city:City
  district:string
  address:string
  // Populate only from the current project's verified-coordinate selector.
  point?:readonly [number,number]
  distanceLabel?:string
}
export function hasPoint(s:Shop) {
 const p=s.point
 return !!p && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0])<=90 && Math.abs(p[1])<=180
}
const norm=(s:string)=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').trim()
export function matches(s:Shop,city:City|'all',query:string){
 const words=norm([s.name,s.address,s.district,s.city,s.city==='Istanbul'?'İstanbul إسطنبول اسطنبول':'أضنة أضنا ادانا'].join(' '))
 return (city==='all'||s.city===city)&&norm(query).split(/\s+/).every(k=>words.includes(k))
}
