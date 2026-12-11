import {aircraftDimensions} from './aspen-dimensions.js';
/* Metre-scale, type-based display models. Dimensions and configuration describe
 * the series, not the equipment fit or paint on an individual registration. */
const shapes=new Map();
function family(codes,name,kind,length,span,radius,options={}){
  const spec=Object.freeze({name,kind,length,span,radius,...options});
  for(const code of codes.split(' '))shapes.set(code,spec);
}
family('CRJ1 CRJ2','Bombardier CRJ100/200','regionalRear',26.8,21.2,1.35,{windows:15});
family('CRJ7','Bombardier CRJ700','regionalRear',32.3,23.2,1.35,{windows:21});
family('CRJ9','Bombardier CRJ900','regionalRear',36.2,24.9,1.35,{windows:25});
family('CRJX','Bombardier CRJ1000','regionalRear',39.1,26.2,1.35,{windows:28});
family('E135 E35L','Embraer ERJ135 / Legacy','regionalRear',26.3,20,1.14,{windows:15});
family('E145','Embraer ERJ145','regionalRear',29.9,20,1.14,{windows:17});
family('E170','Embraer 170','regionalWing',29.9,26,1.5,{windows:20});
family('E75L E75S E175','Embraer 175','regionalWing',31.7,26,1.5,{windows:22});
family('E190 E290','Embraer 190 family','regionalWing',36.2,28.7,1.51,{windows:26});
family('E195 E295','Embraer 195 family','regionalWing',38.7,28.7,1.51,{windows:28});
family('BCS1 BCS3','Airbus A220 family','regionalWing',36,35.1,1.80,{windows:26,neo:true});
family('B736 B737','Boeing 737-600/700','boeing',33.6,34.3,1.88,{windows:26});
family('B738 B38M','Boeing 737-800 / MAX 8','boeing',39.5,35.8,1.88,{windows:31});
family('B739 B39M B3XM','Boeing 737-900 / MAX 9 family','boeing',42.1,35.9,1.88,{windows:35});
family('B752','Boeing 757-200','boeing',47.3,38.1,1.88,{windows:37,tall:true});
family('B753','Boeing 757-300','boeing',54.5,38.1,1.88,{windows:43,tall:true});
family('A318 A319 A19N','Airbus A319 family','airbus',33.8,34.1,1.98,{windows:24});
family('A320 A20N','Airbus A320 family','airbus',37.6,35.8,1.98,{windows:28});
family('A321 A21N','Airbus A321 family','airbus',44.5,35.8,1.98,{windows:36});
family('B762 B763 B764','Boeing 767 family','widebody',48.5,47.6,2.54,{windows:35});
family('B772 B77L B77W B778 B779','Boeing 777 family','widebody',68.8,64.8,3.1,{windows:47});
family('B788 B789 B78X','Boeing 787 family','widebody',62.8,60.1,2.9,{windows:40,raked:true});
family('A332 A333 A338 A339','Airbus A330 family','widebody',63.7,60.3,2.82,{windows:40});
family('A359 A35K','Airbus A350 family','widebody',66.8,64.8,2.96,{windows:41,raked:true});
family('B744 B748','Boeing 747 family','jumbo',71,66,3.05,{windows:48});
family('GLF4 GLF3','Gulfstream IV family','business',26.9,23.7,1.13,{windows:6});
family('GLF5 GA5C GA6C','Gulfstream V / G500–600 family','business',29.4,28.5,1.31,{windows:7});
family('GLF6 GA7C GA8C','Gulfstream G650 / G700 family','business',30.4,30.4,1.35,{windows:8});
family('GLF2','Gulfstream II','business',24.4,21,1.05,{windows:6});
family('GALX G280','Gulfstream G200/280 family','business',20.4,19.2,1.03,{windows:7});
family('CL30 CL35','Bombardier Challenger 300/350','business',20.9,21,1.18,{windows:6});
family('CL60','Bombardier Challenger 600 family','business',20.9,19.6,1.31,{windows:6});
family('GLEX GL5T GL7T','Bombardier Global family','business',30.3,28.7,1.30,{windows:11});
family('C25A C25B C25C C525','Cessna CitationJet family','business',15.6,16.3,.87,{windows:6,straight:true});
family('C550 C551 C560','Cessna Citation II/V family','business',14.9,15.9,.86,{windows:6,straight:true});
family('C56X C680 C68A C700','Cessna Citation Excel / Latitude family','business',18.1,17.2,1.02,{windows:7});
family('C750','Cessna Citation X','business',22.4,19.4,1.13,{windows:8});
family('E50P E55P','Embraer Phenom family','business',15.9,16.2,.92,{windows:5});
family('E545 E550','Embraer Praetor / Legacy family','business',20.7,21.5,1.11,{windows:7});
family('FA50 F900 FA7X FA8X','Dassault Falcon trijet family','trijet',23.4,24.4,1.19,{windows:10});
family('F2TH','Dassault Falcon 2000 family','business',20.2,21.4,1.17,{windows:8});
family('LJ35 LJ40 LJ45 LJ60 LJ70 LJ75','Learjet family','business',16.8,14.6,.85,{windows:5});
family('H25B H25C','Hawker 800 family','business',15.6,15.7,1.04,{windows:6});
family('PC12','Pilatus PC-12','singleTurbo',14.4,16.3,.83,{windows:7});
family('TBM7 TBM8 TBM9','Daher TBM family','singleTurbo',10.7,12.8,.67,{windows:4});
family('B190','Beechcraft 1900','twinTurbo',17.6,17.7,.84,{windows:9});
family('B200 BE20 B300 B350','Beechcraft King Air family','twinTurbo',14.2,17.7,.85,{windows:7});
family('BE9L BE9T BE90','Beechcraft King Air 90','twinTurbo',10.8,15.3,.80,{windows:5});
family('DH8A DH8B DH8C','De Havilland Dash 8','highTwin',25.7,27.4,1.22,{windows:15});
family('DH8D','De Havilland Dash 8-400','highTwin',32.8,28.4,1.28,{windows:21});
family('AT43 AT45 AT46','ATR 42','highTwin',22.7,24.6,1.32,{windows:12});
family('AT72 AT73 AT75 AT76','ATR 72','highTwin',27.2,27.1,1.32,{windows:17});
family('C170 C172 C175 C180 C182 C185 C206','Cessna high-wing single','highPiston',8.4,11,.59,{windows:2});
family('C208 C56T','Cessna Caravan','highTurbo',12.7,15.9,.80,{windows:6});
family('SR20 SR22','Cirrus SR series','lowPiston',7.9,11.7,.64,{windows:2});
family('PA28 P28A P28R P28T P32R','Piper Cherokee family','lowPiston',7.4,10.8,.57,{windows:3});
family('DA40 DA42 DA62','Diamond light aircraft','lowPiston',8.1,13,.56,{windows:2});
family('BE33 BE35 BE36','Beechcraft Bonanza','lowPiston',8.2,10.2,.62,{windows:3});
family('M20P M20T','Mooney M20','lowPiston',7.7,11,.55,{windows:2});
family('BE55 BE58 PA34 PA31 C310 C402','Light piston twin','pistonTwin',9.1,12,.62,{windows:4});
family('AS50 H125','Airbus H125 / AS350','helicopter',10.9,10.7,.72,{blades:3});
family('EC30 EC35 EC45 H145','Airbus light helicopter','helicopter',10.2,10.4,.82,{blades:4,fenestron:true});
family('B06 B206 B407','Bell light helicopter','helicopter',10.2,10.7,.68,{blades:4});
family('R22 R44 R66','Robinson helicopter','helicopter',8.9,10.1,.54,{blades:2});
family('S76 B412','Medium twin helicopter','helicopter',13,13.4,.96,{blades:4});

const fallback={
 business:['Business jet class',21,19,1.1],regionalRear:['Regional jet class',29,23,1.3],regionalWing:['Airliner class',36,33,1.8],
 lowPiston:['Light aircraft class',8.4,10.7,.59],twinTurbo:['Turboprop class',15,17,.83],helicopter:['Rotorcraft class',10,11,.72],
 unknown:['Unidentified aircraft',0,0,0],
};
export function airframeSpec(reported){
  const type=String(reported||'').trim().toUpperCase();const known=shapes.get(type);
  if(known){
    const overrides={
      DA42:{kind:'pistonTwin',length:8.6,span:13.4},DA62:{kind:'pistonTwin',length:9.2,span:14.6},
      B06:{blades:2},B206:{blades:2},B38M:{neo:true},B39M:{neo:true},A19N:{neo:true},A20N:{neo:true},A21N:{neo:true}
    };
    const data=aircraftDimensions[type];
    const dimensions=data?{name:data[0],length:data[1],span:data[2],height:data[3]}:{};
    return {...known,...overrides[type],...dimensions,type,confidence:'type-based'};
  }
  const kind=/^(GLF|CL[36]|C5|C6|C7|FA|LJ|E5|H25|PRM|G[12567])/.test(type)?'business':
    /^CRJ/.test(type)?'regionalRear':/^(B[2378]|A[23]|E[179])/.test(type)?'regionalWing':
    /^(AT|DH8|BE[29]|P18|PAY)/.test(type)?'twinTurbo':
    /^(AS3|AS5|EC[123]|R[246][246]|B40|S7[06]|A109|A139)/.test(type)?'helicopter':
    /^(C1|C2|PA|SR|DA|BE|M20)/.test(type)?'lowPiston':'unknown';
  const [name,length,span,radius]=fallback[kind];return {type,name,length,span,radius,kind,confidence:kind==='unknown'?'unknown':'class-only'};
}
export function typeFromEquipment(text=''){
  const t=String(text||'').toUpperCase();
  if(shapes.has(t))return t;
  if(/CRJ[- ]?7|REGIONAL JET 700/.test(t))return 'CRJ7';if(/CRJ[- ]?9|REGIONAL JET 900/.test(t))return 'CRJ9';
  if(/EMBRAER (ERJ[- ]?)?175|EMBRAER 170-200|E[- ]?175/.test(t))return 'E75L';
  if(/737[- ]?800/.test(t))return 'B738';return '';
}
const directPaint={UAL:'UA',DAL:'DL',AAL:'AA',ASA:'AS'};
export function verifiedPaint(track,leg){
  const direct=directPaint[track.call?.slice(0,3)];
  if(direct&&(!leg||direct===leg.carrier))return direct;
  if(leg?.carrier==='DL'&&['ATL','LAX'].includes(leg.other)&&track.call?.startsWith('SKW')&&['E75L','E75S'].includes(track.type))return 'DL';
  return '';
}
