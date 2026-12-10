export const CAP_GB=800;
export const QUALITY={economy:{width:1280,height:720,fps:10,mbps:.75},document:{width:1920,height:1080,fps:10,mbps:1},standard:{width:1920,height:1080,fps:15,mbps:1.5}};
export function estimate(people,hours,mbps){if(!Number.isInteger(people)||people<1||people>50||!Number.isFinite(hours)||hours<0||hours>744||!Number.isFinite(mbps)||mbps<.1||mbps>3)throw Error('입력 범위를 확인하세요.');const gb=people*hours*mbps*.45*1.2;return {gb,maxHours:CAP_GB/(people*mbps*.45*1.2),within:gb<=CAP_GB,overageUSD:Math.max(0,gb-1000)*.05};}
