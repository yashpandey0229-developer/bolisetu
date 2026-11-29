import type { TransitRoute, TransitStop } from '../../shared/types.js';

export const TRANSIT_ROUTES: TransitRoute[] = [
  {
    id: 'mumbai-central-local',
    name: 'Mumbai Central Line (CSMT → Thane)',
    shortCode: 'CR-FAST/SLOW',
    city: 'Mumbai',
    mode: 'local_train',
    stops: [
      {
        id: 'csmt',
        name: 'CSMT Station',
        localName: 'छत्रपती शिवाजी महाराज टर्मिनस',
        aliases: ['csmt', 'cst', 'vt', 'victoria terminus', 'chhatrapati shivaji terminus'],
        lat: 18.9398,
        lng: 72.8355,
        avgMinutesFromPrev: 0,
        cellTowerId: 'IN-MUM-CR-01'
      },
      {
        id: 'byculla',
        name: 'Byculla Station',
        localName: 'भायखळा',
        aliases: ['byculla', 'bhaykhala', 'bhaykalla'],
        lat: 18.9756,
        lng: 72.8333,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-MUM-CR-04'
      },
      {
        id: 'dadar-central',
        name: 'Dadar Central',
        localName: 'दादर सेंट्रल',
        aliases: ['dadar central', 'central dadar', 'dadar cr', 'dadar east', 'dadar tt'],
        ambiguityGroup: 'dadar',
        lat: 19.0178,
        lng: 72.8432,
        avgMinutesFromPrev: 7,
        cellTowerId: 'IN-MUM-CR-07'
      },
      {
        id: 'matunga',
        name: 'Matunga Station',
        localName: 'माटुंगा',
        aliases: ['matunga', 'matunga central'],
        lat: 19.0273,
        lng: 72.8502,
        avgMinutesFromPrev: 3,
        cellTowerId: 'IN-MUM-CR-08'
      },
      {
        id: 'sion',
        name: 'Sion Station',
        localName: 'शीव',
        aliases: ['sion', 'sheev', 'shiv'],
        lat: 19.0468,
        lng: 72.8632,
        avgMinutesFromPrev: 4,
        cellTowerId: 'IN-MUM-CR-09'
      },
      {
        id: 'kurla',
        name: 'Kurla Station',
        localName: 'कुर्ला',
        aliases: ['kurla', 'kurla station', 'kurla junction', 'kurla west', 'kurla east'],
        lat: 19.0658,
        lng: 72.8794,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-MUM-CR-11'
      },
      {
        id: 'ghatkopar',
        name: 'Ghatkopar Station',
        localName: 'घाटकोपर',
        aliases: ['ghatkopar', 'ghatkopar station'],
        lat: 19.0868,
        lng: 72.9082,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-MUM-CR-13'
      },
      {
        id: 'mulund',
        name: 'Mulund Station',
        localName: 'मुलुंड',
        aliases: ['mulund', 'mulund station'],
        lat: 19.1726,
        lng: 72.9565,
        avgMinutesFromPrev: 8,
        cellTowerId: 'IN-MUM-CR-18'
      },
      {
        id: 'thane',
        name: 'Thane Station',
        localName: 'ठाणे',
        aliases: ['thane', 'thane station', 'thana'],
        lat: 19.1860,
        lng: 72.9759,
        avgMinutesFromPrev: 4,
        cellTowerId: 'IN-MUM-CR-20'
      }
    ]
  },
  {
    id: 'mumbai-western-local',
    name: 'Mumbai Western Line (Churchgate → Borivali)',
    shortCode: 'WR-LOCAL',
    city: 'Mumbai',
    mode: 'local_train',
    stops: [
      {
        id: 'churchgate',
        name: 'Churchgate Station',
        localName: 'चर्चगेट',
        aliases: ['churchgate', 'church gate'],
        lat: 18.9355,
        lng: 72.8273,
        avgMinutesFromPrev: 0,
        cellTowerId: 'IN-MUM-WR-01'
      },
      {
        id: 'mumbai-central',
        name: 'Mumbai Central',
        localName: 'मुंबई सेंट्रल',
        aliases: ['mumbai central', 'bombay central'],
        lat: 18.9690,
        lng: 72.8193,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-MUM-WR-04'
      },
      {
        id: 'dadar-western',
        name: 'Dadar Western',
        localName: 'दादर वेस्टर्न',
        aliases: ['dadar western', 'western dadar', 'dadar wr', 'dadar west'],
        ambiguityGroup: 'dadar',
        lat: 19.0183,
        lng: 72.8424,
        avgMinutesFromPrev: 7,
        cellTowerId: 'IN-MUM-WR-07'
      },
      {
        id: 'bandra',
        name: 'Bandra Station',
        localName: 'वांद्रे',
        aliases: ['bandra', 'vandre', 'bandra station'],
        lat: 19.0544,
        lng: 72.8402,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-MUM-WR-10'
      },
      {
        id: 'andheri-west',
        name: 'Andheri Western',
        localName: 'अंधेरी वेस्टर्न',
        aliases: ['andheri western', 'andheri west', 'andheri station'],
        ambiguityGroup: 'andheri',
        lat: 19.1197,
        lng: 72.8464,
        avgMinutesFromPrev: 9,
        cellTowerId: 'IN-MUM-WR-14'
      },
      {
        id: 'goregaon',
        name: 'Goregaon Station',
        localName: 'गोरेगाव',
        aliases: ['goregaon', 'goreganv'],
        lat: 19.1648,
        lng: 72.8492,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-MUM-WR-16'
      },
      {
        id: 'borivali',
        name: 'Borivali Station',
        localName: 'बोरिवली',
        aliases: ['borivali', 'borivli'],
        lat: 19.2291,
        lng: 72.8573,
        avgMinutesFromPrev: 10,
        cellTowerId: 'IN-MUM-WR-20'
      }
    ]
  },
  {
    id: 'mumbai-best-37',
    name: 'BEST Bus Route 37 (Kurla Depot → Worli)',
    shortCode: 'BEST-37',
    city: 'Mumbai',
    mode: 'bus',
    stops: [
      {
        id: 'kurla-depot',
        name: 'Kurla Bus Depot',
        localName: 'कुर्ला बस डेपो',
        aliases: ['kurla depot', 'kurla bus stop', 'kurla bus depot'],
        lat: 19.0702,
        lng: 72.8812,
        avgMinutesFromPrev: 0,
        cellTowerId: 'IN-MUM-BUS-01'
      },
      {
        id: 'sion-circle',
        name: 'Sion Circle',
        localName: 'शीव सर्कल',
        aliases: ['sion circle', 'rani laxmi chowk'],
        lat: 19.0434,
        lng: 72.8615,
        avgMinutesFromPrev: 7,
        cellTowerId: 'IN-MUM-BUS-03'
      },
      {
        id: 'kings-circle',
        name: "King's Circle",
        localName: 'किंग्ज सर्कल',
        aliases: ['kings circle', "king's circle", 'maheshwari udyan'],
        lat: 19.0279,
        lng: 72.8559,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-MUM-BUS-05'
      },
      {
        id: 'dadar-tt-bus',
        name: 'Dadar TT Circle',
        localName: 'दादर टी.टी.',
        aliases: ['dadar tt', 'dadar circle', 'khodadad circle'],
        lat: 19.0176,
        lng: 72.8477,
        avgMinutesFromPrev: 4,
        cellTowerId: 'IN-MUM-BUS-07'
      },
      {
        id: 'prabhadevi',
        name: 'Siddhivinayak / Prabhadevi',
        localName: 'सिद्धिविनायक',
        aliases: ['prabhadevi', 'siddhivinayak', 'siddhivinayak temple'],
        lat: 19.0169,
        lng: 72.8304,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-MUM-BUS-09'
      },
      {
        id: 'worli-naka',
        name: 'Worli Naka',
        localName: 'वरळी नाका',
        aliases: ['worli', 'worli naka'],
        lat: 19.0028,
        lng: 72.8178,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-MUM-BUS-11'
      }
    ]
  },
  {
    id: 'bengaluru-mg-road',
    name: 'Bengaluru BMTC 335E / Metro (Whitefield → Majestic)',
    shortCode: 'BMTC-335E',
    city: 'Bengaluru',
    mode: 'bus',
    stops: [
      {
        id: 'whitefield',
        name: 'Whitefield Bus Stand',
        localName: 'व्हाइटफील्ड',
        aliases: ['whitefield', 'itpl'],
        lat: 12.9698,
        lng: 77.7499,
        avgMinutesFromPrev: 0,
        cellTowerId: 'IN-BLR-01'
      },
      {
        id: 'indiranagar',
        name: 'Indiranagar Stop',
        localName: 'इंदिरानगर',
        aliases: ['indiranagar', 'indira nagar'],
        lat: 12.9784,
        lng: 77.6408,
        avgMinutesFromPrev: 12,
        cellTowerId: 'IN-BLR-05'
      },
      {
        id: 'trinity',
        name: 'Trinity Circle',
        localName: 'ट्रिनिटी सर्कल',
        aliases: ['trinity', 'trinity circle', 'halasuru'],
        lat: 12.9730,
        lng: 77.6170,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-BLR-07'
      },
      {
        id: 'mg-road',
        name: 'MG Road Station',
        localName: 'एम.जी. रोड',
        aliases: ['mg road', 'm g road', 'mahatma gandhi road', 'mg road station'],
        lat: 12.9756,
        lng: 77.6066,
        avgMinutesFromPrev: 4,
        cellTowerId: 'IN-BLR-09'
      },
      {
        id: 'cubbon-park',
        name: 'Cubbon Park',
        localName: 'कब्बन पार्क',
        aliases: ['cubbon park', 'vidhana soudha'],
        lat: 12.9809,
        lng: 77.5975,
        avgMinutesFromPrev: 4,
        cellTowerId: 'IN-BLR-11'
      },
      {
        id: 'majestic',
        name: 'Majestic Bus Terminus',
        localName: 'मेजेस्टिक',
        aliases: ['majestic', 'kempegowda', 'majestic bus stand'],
        lat: 12.9767,
        lng: 77.5713,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-BLR-14'
      }
    ]
  },
  {
    id: 'mumbai-metro-blue',
    name: 'Mumbai Metro Line 1 (Ghatkopar → Versova)',
    shortCode: 'METRO-1',
    city: 'Mumbai',
    mode: 'metro',
    stops: [
      {
        id: 'ghatkopar-metro',
        name: 'Ghatkopar Metro',
        localName: 'घाटकोपर मेट्रो',
        aliases: ['ghatkopar metro'],
        lat: 19.0865,
        lng: 72.9081,
        avgMinutesFromPrev: 0,
        cellTowerId: 'IN-MUM-M1-01'
      },
      {
        id: 'saki-naka',
        name: 'Saki Naka',
        localName: 'साकीनाका',
        aliases: ['saki naka', 'sakinaka'],
        lat: 19.1038,
        lng: 72.8881,
        avgMinutesFromPrev: 6,
        cellTowerId: 'IN-MUM-M1-04'
      },
      {
        id: 'andheri-east-metro',
        name: 'Andheri East (WEH)',
        localName: 'अंधेरी ईस्ट',
        aliases: ['andheri east', 'weh', 'western express highway'],
        ambiguityGroup: 'andheri',
        lat: 19.1157,
        lng: 72.8562,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-MUM-M1-07'
      },
      {
        id: 'dn-nagar',
        name: 'D.N. Nagar',
        localName: 'डी.एन. नगर',
        aliases: ['dn nagar', 'd n nagar'],
        lat: 19.1243,
        lng: 72.8313,
        avgMinutesFromPrev: 5,
        cellTowerId: 'IN-MUM-M1-10'
      },
      {
        id: 'versova',
        name: 'Versova',
        localName: 'वर्सोवा',
        aliases: ['versova'],
        lat: 19.1306,
        lng: 72.8213,
        avgMinutesFromPrev: 4,
        cellTowerId: 'IN-MUM-M1-12'
      }
    ]
  }
];

export interface StopCatalogEntry {
  stop: TransitStop;
  routeId: string;
  routeName: string;
}

export function getAllStopEntries(): StopCatalogEntry[] {
  const entries: StopCatalogEntry[] = [];
  for (const route of TRANSIT_ROUTES) {
    for (const stop of route.stops) {
      entries.push({
        stop,
        routeId: route.id,
        routeName: route.name
      });
    }
  }
  return entries;
}

export function findRouteById(routeId?: string): TransitRoute {
  return TRANSIT_ROUTES.find((r) => r.id === routeId) ?? TRANSIT_ROUTES[0];
}
