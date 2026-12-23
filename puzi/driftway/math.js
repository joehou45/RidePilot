// Driftway V6 road-frame helpers used by the car meshes.
export const {sin,cos,sqrt,abs,atan2,hypot,PI,floor,max,min}=Math;
export const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function hash(n){n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b);return ((n^n>>>16)>>>0)/4294967296}
export function noise(a,b){const x=floor(a),z=floor(b),u=smooth(0,1,a-x),v=smooth(0,1,b-z),i=x+z*2741;return mix(mix(hash(i),hash(i+1),u),mix(hash(i+2741),hash(i+2742),u),v)}
export const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],dot=([a,b,c],v)=>a*v[0]+b*v[1]+c*v[2],unit=v=>{let l=hypot(...v)||1;return v.map(x=>x/l)},sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
export const local=(f,a,b,c)=>[f.o[0]+f.x[0]*a+f.y[0]*b+f.z[0]*c,f.o[1]+f.x[1]*a+f.y[1]*b+f.z[1]*c,f.o[2]+f.x[2]*a+f.y[2]*b+f.z[2]*c];
